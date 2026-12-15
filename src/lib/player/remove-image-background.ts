const MAX_OUTPUT_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_EDGE = 1440;
const RETRY_IMAGE_EDGE = 1080;

// Serve MediaPipe's runtime from this app. Mobile browsers and privacy filters
// can block third-party WASM/CDN requests even when the page itself loads.
const MEDIAPIPE_WASM_URL = "/mediapipe/wasm";
const SELFIE_SEGMENTER_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";

type VisionModule = typeof import("@mediapipe/tasks-vision");
type ImageSegmenterInstance = Awaited<
  ReturnType<VisionModule["ImageSegmenter"]["createFromOptions"]>
>;

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
};

let visionModulePromise: Promise<VisionModule> | null = null;

function filterTensorflowInfoLog() {
  if (process.env.NODE_ENV !== "development") return () => {};

  const originalConsoleError = console.error;
  const filteredConsoleError = (...args: unknown[]) => {
    const message = args
      .filter((arg): arg is string => typeof arg === "string")
      .join(" ");

    // MediaPipe reports this native INFO line through stderr. Next dev treats
    // it as an error overlay even though it is not a processing failure.
    if (message.includes("Created TensorFlow Lite XNNPACK delegate for CPU.")) {
      return;
    }

    originalConsoleError.apply(console, args);
  };

  console.error = filteredConsoleError;
  return () => {
    if (console.error === filteredConsoleError) {
      console.error = originalConsoleError;
    }
  };
}

function loadVisionModule() {
  visionModulePromise ??= import("@mediapipe/tasks-vision");
  return visionModulePromise;
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      // Fall back to the browser's image decoder for formats unsupported by createImageBitmap.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("El navegador no pudo abrir esta foto."));
      element.src = objectUrl;
    });

    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      close: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function getOutputDimensions(width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function findPersonLabel(labels: string[]) {
  const personIndex = labels.findIndex((label) =>
    /person|human|persona|foreground|subject/i.test(label)
  );
  if (personIndex >= 0) return personIndex;

  const backgroundIndex = labels.findIndex((label) =>
    /background|fondo/i.test(label)
  );
  return backgroundIndex >= 0 && labels.length > 1
    ? labels.findIndex((_, index) => index !== backgroundIndex)
    : -1;
}

function getCenterVsBorderScore(values: ArrayLike<number>, width: number, height: number) {
  let centerTotal = 0;
  let centerCount = 0;
  let borderTotal = 0;
  let borderCount = 0;
  const centerLeft = Math.floor(width * 0.25);
  const centerRight = Math.ceil(width * 0.75);
  const centerTop = Math.floor(height * 0.12);
  const centerBottom = Math.ceil(height * 0.88);
  const borderX = Math.max(1, Math.floor(width * 0.12));
  const borderY = Math.max(1, Math.floor(height * 0.12));

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = values[y * width + x] ?? 0;
      if (x >= centerLeft && x < centerRight && y >= centerTop && y < centerBottom) {
        centerTotal += value;
        centerCount += 1;
      }
      if (x < borderX || x >= width - borderX || y < borderY || y >= height - borderY) {
        borderTotal += value;
        borderCount += 1;
      }
    }
  }

  return centerTotal / Math.max(1, centerCount) - borderTotal / Math.max(1, borderCount);
}

function choosePersonCategory(categories: Uint8Array, width: number, height: number, labels: string[]) {
  const labeledIndex = findPersonLabel(labels);
  if (labeledIndex >= 0) return labeledIndex;

  let maxCategory = 0;
  for (const category of categories) maxCategory = Math.max(maxCategory, category);

  let bestCategory = -1;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let category = 0; category <= maxCategory; category += 1) {
    const binaryMask = new Uint8Array(categories.length);
    for (let pixel = 0; pixel < categories.length; pixel += 1) {
      binaryMask[pixel] = categories[pixel] === category ? 1 : 0;
    }
    const score = getCenterVsBorderScore(binaryMask, width, height);
    if (score > bestScore) {
      bestScore = score;
      bestCategory = category;
    }
  }

  return bestCategory;
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("El navegador no pudo preparar la imagen PNG."));
    }, "image/png");
  });
}

async function renderTransparentPng(
  source: HTMLCanvasElement,
  confidenceMask: Float32Array,
  maskWidth: number,
  maskHeight: number,
  maxEdge: number
) {
  const dimensions = getOutputDimensions(source.width, source.height, maxEdge);
  const output = document.createElement("canvas");
  output.width = dimensions.width;
  output.height = dimensions.height;

  const outputContext = output.getContext("2d");
  if (!outputContext) throw new Error("No se pudo preparar el lienzo de la imagen.");
  outputContext.drawImage(source, 0, 0, dimensions.width, dimensions.height);

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = maskWidth;
  maskCanvas.height = maskHeight;
  const maskContext = maskCanvas.getContext("2d");
  if (!maskContext) throw new Error("No se pudo preparar la máscara del jugador.");

  const maskPixels = new Uint8ClampedArray(maskWidth * maskHeight * 4);
  for (let pixel = 0; pixel < confidenceMask.length; pixel += 1) {
    const alpha = Math.round(Math.max(0, Math.min(1, confidenceMask[pixel])) * 255);
    const offset = pixel * 4;
    maskPixels[offset] = 255;
    maskPixels[offset + 1] = 255;
    maskPixels[offset + 2] = 255;
    maskPixels[offset + 3] = alpha;
  }
  maskContext.putImageData(new ImageData(maskPixels, maskWidth, maskHeight), 0, 0);

  outputContext.globalCompositeOperation = "destination-in";
  outputContext.imageSmoothingEnabled = true;
  outputContext.drawImage(maskCanvas, 0, 0, dimensions.width, dimensions.height);
  outputContext.globalCompositeOperation = "source-over";

  return canvasToPng(output);
}

export async function removeImageBackground(file: File): Promise<File> {
  if (typeof window === "undefined") {
    throw new Error("Tu navegador no admite el procesamiento de fotografías.");
  }

  const restoreConsoleError = filterTensorflowInfoLog();
  let decodedImage: DecodedImage | null = null;
  let segmenter: ImageSegmenterInstance | null = null;
  let phase = "abrir la fotografía";

  try {
    decodedImage = await decodeImage(file);
    // Keep inference memory and CPU usage reasonable on phones. The final PNG
    // uses this canvas, so the result remains sharp enough for the player card.
    const isMobile = window.matchMedia("(max-width: 768px)").matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const dimensions = getOutputDimensions(
      decodedImage.width,
      decodedImage.height,
      isMobile ? 960 : MAX_IMAGE_EDGE
    );
    const source = document.createElement("canvas");
    source.width = dimensions.width;
    source.height = dimensions.height;
    const sourceContext = source.getContext("2d");
    if (!sourceContext) throw new Error("No se pudo leer la fotografía.");
    sourceContext.drawImage(decodedImage.source, 0, 0, dimensions.width, dimensions.height);

    phase = "cargar los recursos de MediaPipe";
    const { FilesetResolver, ImageSegmenter } = await loadVisionModule();
    const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
    phase = "iniciar el modelo de recorte";
    segmenter = await ImageSegmenter.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: SELFIE_SEGMENTER_MODEL_URL,
        delegate: "CPU",
      },
      runningMode: "IMAGE",
      outputConfidenceMasks: false,
      outputCategoryMask: true,
    });

    phase = "analizar la fotografía";
    const result = segmenter.segment(source);
    try {
      const labels = segmenter.getLabels();
      let maskValues: Float32Array;
      let maskWidth: number;
      let maskHeight: number;

      if (result.categoryMask) {
        const categoryMask = result.categoryMask;
        const categories = categoryMask.getAsUint8Array();
        const personCategoryIndex = choosePersonCategory(
          categories,
          categoryMask.width,
          categoryMask.height,
          labels
        );
        maskValues = Float32Array.from(
          categories,
          (category) => (category === personCategoryIndex ? 1 : 0)
        );
        maskWidth = categoryMask.width;
        maskHeight = categoryMask.height;
      } else {
        throw new Error(
          "El modelo no devolvió una máscara de persona. Vuelve a cargar la página e inténtalo de nuevo."
        );
      }

      const foregroundPixels = maskValues.reduce(
        (total, value) => total + (value > 0.05 ? 1 : 0),
        0
      );
      if (foregroundPixels === 0) {
        throw new Error(
          "No se detectó a la persona en esta foto. Conservé la imagen original; prueba con una foto más iluminada y con el cuerpo visible."
        );
      }

      phase = "crear la imagen transparente";
      let png = await renderTransparentPng(
        source,
        maskValues,
        maskWidth,
        maskHeight,
        MAX_IMAGE_EDGE
      );

      if (png.size > MAX_OUTPUT_SIZE) {
        png = await renderTransparentPng(
          source,
          maskValues,
          maskWidth,
          maskHeight,
          RETRY_IMAGE_EDGE
        );
      }

      if (png.size > MAX_OUTPUT_SIZE) {
        throw new Error("La imagen procesada supera los 5 MB. Prueba con otra fotografía.");
      }

      const filename = file.name.replace(/\.[^.]+$/, "") || "jugador";
      return new File([png], `${filename}.png`, {
        type: "image/png",
        lastModified: Date.now(),
      });
    } finally {
      result.confidenceMasks?.forEach((mask) => mask.close());
      result.categoryMask?.close();
    }
  } catch (error) {
    if (error instanceof TypeError) {
      const details = error.message ? ` (${error.message})` : "";
      throw new Error(`El navegador falló al ${phase}${details}.`);
    }
    throw error;
  } finally {
    segmenter?.close();
    decodedImage?.close();
    restoreConsoleError();
  }
}
