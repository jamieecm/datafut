const MAX_SOURCE_SIZE = 20 * 1024 * 1024;
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_EDGE = 1600;

const supportedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const supportedExtensions = new Set([
  "jpg", "jpeg", "png", "webp", "heic", "heif", "avif",
]);

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("El navegador no pudo abrir esta imagen."));
    image.src = url;
  });
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("El navegador no pudo preparar la fotografía."));
    }, "image/jpeg", quality);
  });
}

export async function prepareAvatarImage(file: File): Promise<File> {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = file.type.toLowerCase();
  const supportedImage = supportedMimeTypes.has(mimeType) ||
    supportedExtensions.has(extension);

  if (!supportedImage || mimeType === "image/svg+xml") {
    throw new Error("Elige una foto JPG, PNG, WEBP o HEIC.");
  }

  if (file.size > MAX_SOURCE_SIZE) {
    throw new Error("La foto original no puede superar los 20 MB.");
  }

  if (supportedMimeTypes.has(mimeType) && file.size <= MAX_UPLOAD_SIZE) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  let canvas: HTMLCanvasElement | null = null;

  try {
    const image = await loadImage(objectUrl);
    const scale = Math.min(
      1,
      MAX_IMAGE_EDGE / Math.max(image.naturalWidth, image.naturalHeight)
    );
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar el lienzo de la fotografía.");

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);

    let smallestBlob: Blob | null = null;
    for (const quality of [0.9, 0.82, 0.74, 0.66, 0.58]) {
      const blob = await canvasToJpeg(canvas, quality);
      if (!smallestBlob || blob.size < smallestBlob.size) smallestBlob = blob;
      if (blob.size <= MAX_UPLOAD_SIZE) {
        const filename = file.name.replace(/\.[^.]+$/, "") || "jugador";
        return new File([blob], `${filename}.jpg`, {
          type: "image/jpeg",
          lastModified: Date.now(),
        });
      }
    }

    if (!smallestBlob || smallestBlob.size > MAX_UPLOAD_SIZE) {
      throw new Error("No se pudo reducir la foto a menos de 5 MB. Prueba con otra imagen.");
    }

    const filename = file.name.replace(/\.[^.]+$/, "") || "jugador";
    return new File([smallestBlob], `${filename}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
