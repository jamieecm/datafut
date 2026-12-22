function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No se pudo leer una imagen de la tarjeta."));
    image.src = source;
  });
}

async function imageData(source: string): Promise<string> {
  const response = await fetch(source);
  if (!response.ok) throw new Error("No se pudo cargar una imagen de la tarjeta.");
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se pudo preparar la imagen."));
    reader.readAsDataURL(blob);
  });
}

export async function downloadPlayerCard(card: HTMLElement, filename: string) {
  const art = card.querySelector<SVGSVGElement>("[data-card-art]");
  if (!art) throw new Error("La tarjeta no está disponible.");

  const bounds = card.getBoundingClientRect();
  if (!bounds.width || !bounds.height) throw new Error("La tarjeta no está visible.");

  const canvas = document.createElement("canvas");
  canvas.width = 1050;
  canvas.height = 1680;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Tu navegador no pudo preparar la descarga.");
  const scale = canvas.width / bounds.width;
  ctx.scale(scale, scale);

  const artwork = art.cloneNode(true) as SVGSVGElement;
  artwork.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  artwork.setAttribute("width", "350");
  artwork.setAttribute("height", "560");
  artwork.removeAttribute("style");
  for (const image of artwork.querySelectorAll("image")) {
    const source = image.getAttribute("href");
    if (source) image.setAttribute("href", await imageData(new URL(source, location.href).href));
  }
  const svg = new XMLSerializer().serializeToString(artwork);
  const svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const background = await loadImage(svgUrl);
    ctx.drawImage(background, 0, 0, bounds.width, bounds.height);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }

  for (const element of card.querySelectorAll<HTMLImageElement>("img")) {
    const rect = element.getBoundingClientRect();
    const css = getComputedStyle(element);
    const source = await imageData(element.currentSrc || element.src);
    const image = await loadImage(source);
    const left = parseFloat(css.paddingLeft) || 0;
    const right = parseFloat(css.paddingRight) || 0;
    const top = parseFloat(css.paddingTop) || 0;
    const bottom = parseFloat(css.paddingBottom) || 0;
    const x = rect.left - bounds.left + left;
    const y = rect.top - bounds.top + top;
    const width = rect.width - left - right;
    const height = rect.height - top - bottom;
    if (css.objectFit === "contain") {
      const ratio = Math.min(width / image.width, height / image.height);
      const w = image.width * ratio;
      const h = image.height * ratio;
      ctx.drawImage(image, x + (width - w) / 2, y + (css.objectPosition.includes("bottom") ? height - h : (height - h) / 2), w, h);
    } else {
      ctx.save();
      if (css.borderRadius === "50%" || css.borderRadius === "9999px") {
        ctx.beginPath();
        ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
        ctx.clip();
      }
      ctx.drawImage(image, x, y, width, height);
      ctx.restore();
    }
  }

  for (const element of card.querySelectorAll<HTMLElement>("[data-card-text]")) {
    const rect = element.getBoundingClientRect();
    const css = getComputedStyle(element);
    const text = css.textTransform === "uppercase" ? (element.textContent ?? "").toUpperCase() : element.textContent ?? "";
    ctx.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    ctx.fillStyle = css.color;
    ctx.textBaseline = "middle";
    ctx.textAlign = css.textAlign === "center" ? "center" : "left";
    ctx.shadowColor = "rgba(0,0,0,.9)";
    ctx.shadowBlur = 4;
    const x = rect.left - bounds.left + (ctx.textAlign === "center" ? rect.width / 2 : 0);
    ctx.fillText(text, x, rect.top - bounds.top + rect.height / 2);
  }

  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error("No se pudo generar el PNG.")), "image/png"
  ));
  const url = URL.createObjectURL(png);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename.replace(/[^a-zA-Z0-9_-]/g, "_") || "jugador"}-tarjeta.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
