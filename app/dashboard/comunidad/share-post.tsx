"use client";

import { useState } from "react";
import { Copy, Download, Share2 } from "lucide-react";
import type { Entry } from "./model";

import StoryShare from "./story-share";

async function verifiedPost(post: Entry) {
  const response = await fetch("/dashboard/comunidad/mural", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-datafut": "vestuario" },
    body: JSON.stringify({ op: "share", key: post.id }),
    cache: "no-store",
  });
  if (!response.ok)
    throw Error("No se pudo preparar la publicación. Actualiza el mural.");
  const { text, photos } = (await response.json()) as {
    text: string;
    photos: string[];
  };
  if (photos.join() !== post.photos.join() || text !== message(post))
    throw Error(
      "La publicación cambió. Actualiza el mural antes de compartir.",
    );
  return { text, photos };
}

async function photoBlob(url: string) {
  const image = await fetch(url, { cache: "no-store" });
  if (!image.ok || !image.headers.get("content-type")?.startsWith("image/jpeg"))
    throw Error("No se pudo preparar la foto. Inténtalo de nuevo.");
  return image.blob();
}

async function prepare(post: Entry): Promise<ShareData> {
  const { text, photos } = await verifiedPost(post);
  if (!photos.length || !navigator.share || !navigator.canShare)
    return { text };
  const files = await Promise.all(
    photos.map(async (url, i) => {
      return new File([await photoBlob(url)], fileName(i), {
        type: "image/jpeg",
      });
    }),
  );
  return { text, files };
}

function message(post: Entry) {
  return [post.title, post.body].filter(Boolean).join("\n\n");
}

function fileName(index: number) {
  return "Vestuario-" + String(index + 1).padStart(2, "0") + ".jpg";
}

export default function SharePost({ post }: { post: Entry }) {
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState(false);
  const [selectText, setSelectText] = useState(false);
  const [ready, setReady] = useState<ShareData | null>(null);
  const text = message(post);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setSelectText(false);
      setNotice("Mensaje copiado.");
    } catch {
      setSelectText(true);
      setNotice("Selecciona y copia el mensaje.");
    }
  }

  async function send() {
    setPending(true);
    setNotice("");
    setReady(null);
    try {
      const data = ready ?? (await prepare(post));
      if (
        !navigator.share ||
        (post.photos.length && (!data.files || !navigator.canShare(data)))
      ) {
        setManual(true);
        return;
      }
      // A slow photo download can expire the browser's user gesture.
      if (!ready && navigator.userActivation?.isActive === false) {
        setReady(data);
        return;
      }
      try {
        await navigator.share(data);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        if (
          !ready &&
          error instanceof Error &&
          error.name === "NotAllowedError"
        ) {
          setReady(data);
          return;
        }
        setManual(true);
      }
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "No se pudo compartir.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4 grid min-w-0 gap-2 text-sm">
      <button
        type="button"
        className="vestuario-primary w-full"
        disabled={pending}
        onClick={send}
      >
        <Share2 size={18} />
        {pending
          ? "Preparando…"
          : ready
            ? "Abrir menú para compartir"
            : "Compartir por WhatsApp"}
      </button>
      {post.photos.length > 0 && (
        <StoryShare
          count={post.photos.length}
          disabled={pending}
          load={async (index) =>
            photoBlob((await verifiedPost(post)).photos[index])
          }
        />
      )}
      <button
        type="button"
        className="flex min-h-10 items-center justify-center gap-2 font-semibold"
        onClick={copy}
      >
        <Copy size={16} />
        Copiar mensaje
      </button>
      {notice && (
        <span role="status" className="text-center text-xs text-gray-300">
          {notice}
        </span>
      )}
      {selectText && (
        <textarea
          aria-label="Mensaje para copiar"
          className="rounded-lg bg-black/30 p-2"
          readOnly
          rows={4}
          value={text}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      {manual && (
        <div className="grid gap-3 rounded-xl border border-white/10 p-3">
          {post.photos.length > 0 && (
            <>
              <span>
                Descarga las fotos y adjúntalas en WhatsApp. El enlace solo
                lleva el mensaje.
              </span>
              {post.photos.map((url, i) => (
                <a
                  key={url}
                  href={url}
                  download={fileName(i)}
                  className="flex items-center gap-2 text-[#8af276]"
                >
                  <Download size={16} />
                  Descargar foto {i + 1}
                </a>
              ))}
            </>
          )}
          <a
            href={"https://wa.me/?text=" + encodeURIComponent(text)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#8af276]"
          >
            Abrir WhatsApp con el texto
          </a>
          <button onClick={() => setManual(false)}>Cerrar</button>
        </div>
      )}
    </div>
  );
}
