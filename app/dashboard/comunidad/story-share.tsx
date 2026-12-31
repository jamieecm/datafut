import { useEffect, useState } from "react";
import { Camera, Download, Share2 } from "lucide-react";

// Keep the entire photograph inside the safe area. Only the backing layer bleeds.
export async function storyFile(photo: Blob, index: number) {
  const source = URL.createObjectURL(photo);
  try {
    const img = new Image();
    img.src = source;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("canvas");
    const { naturalWidth: w, naturalHeight: h } = img;
    const backdrop = ctx.createLinearGradient(0, 0, 0, 1920);
    backdrop.addColorStop(0, "#092519");
    backdrop.addColorStop(0.5, "#16452d");
    backdrop.addColorStop(1, "#05100b");
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, 1080, 1920);
    if ("filter" in ctx) {
      ctx.save();
      ctx.filter = "blur(60px)";
      ctx.globalAlpha = 0.38;
      const scale = Math.max(1280 / w, 2120 / h);
      ctx.drawImage(
        img,
        540 - (w * scale) / 2,
        960 - (h * scale) / 2,
        w * scale,
        h * scale,
      );
      ctx.restore();
    }
    const scale = Math.min(1016 / w, 1420 / h);
    const width = Math.round(w * scale);
    const height = Math.round(h * scale);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      Math.round((1080 - width) / 2),
      Math.round((1920 - height) / 2),
      width,
      height,
    );
    const jpeg = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error("jpeg"))),
        "image/jpeg",
        0.95,
      ),
    );
    return new File([jpeg], "DataFut-Historia-" + (index + 1) + ".jpg", {
      type: "image/jpeg",
    });
  } finally {
    URL.revokeObjectURL(source);
  }
}

export default function StoryShare({
  count,
  load,
  disabled,
}: {
  count: number;
  load: (index: number) => Promise<Blob>;
  disabled: boolean;
}) {
  const [open, toggle] = useState(false);
  const [index, choose] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, notify] = useState("");

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  async function prepare(index: number) {
    toggle(true);
    choose(index);
    setBusy(true);
    setFile(null);
    notify("");
    try {
      const next = await storyFile(await load(index), index);
      setPreview(URL.createObjectURL(next));
      setFile(next);
    } catch {
      notify(
        "No se pudo preparar la historia. Actualiza el mural y vuelve a intentarlo.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!file) return;
    const data = { files: [file] };
    setBusy(true);
    try {
      if (!navigator.share || !navigator.canShare?.(data)) {
        notify("Descarga la imagen y elígela en Instagram → Historia.");
        return;
      }
      await navigator.share(data);
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError"))
        notify("Descarga la historia y súbela desde Instagram.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/20 font-bold"
        aria-expanded={open}
        disabled={disabled || busy}
        onClick={() => {
          if (open) {
            toggle(false);
            setFile(null);
            setPreview("");
          } else void prepare(index);
        }}
      >
        <Camera size={18} />
        {open ? "Cerrar vista previa" : "Historia de Instagram"}
      </button>
      {open && (
        <div className="grid gap-3 rounded-xl border border-white/10 bg-black/20 p-3 text-center">
          {count > 1 && (
            <label>
              Foto para la historia{" "}
              <select
                className="rounded-lg bg-[#142019] p-2"
                disabled={busy}
                value={index}
                onChange={(e) => prepare(Number(e.target.value))}
              >
                {Array.from({ length: count }, (_, i) => (
                  <option key={i} value={i}>
                    {i + 1} de {count}
                  </option>
                ))}
              </select>
            </label>
          )}
          {busy && !file && <p role="status">Preparando historia…</p>}
          {file && preview && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt="Vista previa de la historia completa"
                className="mx-auto w-full max-w-56 rounded-xl"
              />
              <p className="text-xs text-gray-300">
                1080 × 1920 · Elige Instagram y luego Historias. Si no aparece,
                guarda la imagen y súbela desde Instagram.
              </p>
              <button
                className="vestuario-primary"
                type="button"
                onClick={share}
                disabled={busy}
              >
                <Share2 size={17} />
                Compartir historia
              </button>
              <a
                className="flex min-h-10 items-center justify-center gap-2 text-lime-300"
                download={file.name}
                href={preview}
              >
                <Download size={17} />
                Descargar historia
              </a>
            </>
          )}
          {notice && <p role="status">{notice}</p>}
        </div>
      )}
    </>
  );
}
