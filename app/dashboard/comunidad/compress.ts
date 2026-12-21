// Strip comments. Preserve a smaller JPEG only when it has no EXIF, custom
// application segments, embedded thumbnail or trailing payload.
function cleanJpeg(bytes: Uint8Array) {
  const chunks: BlobPart[] = [];
  let start = 0;
  if (bytes[0] !== 255 || bytes[1] !== 216) return null;
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i++] !== 255) return null;
    const marker = bytes[i++];
    if (marker === 217)
      return i === bytes.length
        ? new Blob([...chunks, bytes.slice(start)], { type: "image/jpeg" })
        : null;
    if (marker === 254) {
      const len = bytes[i] * 256 + bytes[i + 1];
      if (!(len >= 2)) return null;
      chunks.push(bytes.slice(start, i - 2));
      i += len;
      start = i;
      continue;
    }
    if (marker === 224) {
      if (
        bytes[i] !== 0 ||
        bytes[i + 1] !== 16 ||
        String.fromCharCode(...bytes.subarray(i + 2, i + 7)) !== "JFIF\0" ||
        bytes[i + 14] !== 0 ||
        bytes[i + 15] !== 0
      )
        return null;
    } else if (![192, 194, 196, 218, 219, 221].includes(marker)) return null;
    const length = bytes[i] * 256 + bytes[i + 1];
    if (!(length >= 2)) return null;
    i += length;
    if (marker === 218) {
      // Skip compressed scan data, escaped bytes and restart markers.
      while (i < bytes.length) {
        if (bytes[i] !== 255) {
          i++;
          continue;
        }
        const next = bytes[i + 1];
        if (next !== 0 && !(next >= 208 && next <= 215)) break;
        i += 2;
      }
    }
  }
  return null;
}

function encode(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error("JPEG"))),
      "image/jpeg",
      quality,
    );
  });
}

export async function compress(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 24 * 1024 * 1024)
    throw Error("Usa fotos de hasta 24 MB.");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  try {
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw Error("Canvas");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
  let best = await encode(canvas, 0.82);
  if (ratio === 1 && file.type === "image/jpeg" && file.size <= 4000000) {
    const clean = cleanJpeg(new Uint8Array(await file.arrayBuffer()));
    if (clean && clean.size <= best.size) best = clean;
  }
  if (best.size > 4000000) best = await encode(canvas, 0.68);
  if (best.size > 4000000) throw Error("JPEG demasiado grande");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(best);
  });
}
