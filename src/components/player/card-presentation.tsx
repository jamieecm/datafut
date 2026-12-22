"use client";

import { useRef, useState, ViewTransition, type ReactNode } from "react";
import { Download, Maximize2, X } from "lucide-react";

import { downloadPlayerCard } from "./download-player-card";

export default function CardPresentation({ children, filename }: { children: ReactNode; filename: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const presentation = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  async function saveCard() {
    const card = presentation.current?.querySelector("article");
    if (!card || downloading) return;
    setDownloading(true);
    setDownloadError("");
    try {
      await downloadPlayerCard(card, filename);
    } catch {
      setDownloadError("No se pudo descargar la tarjeta. Comprueba que la foto sea accesible e inténtalo de nuevo.");
    } finally {
      setDownloading(false);
    }
  }

  function openCard() {
    setDownloadError("");
    setExpanded(true);
    dialog.current?.showModal();
  }

  return (
    <>
      <ViewTransition default="none">
        <div ref={presentation} className="card-presentation" role="button" tabIndex={0}
          aria-label={`Ampliar tarjeta de ${filename}`} aria-haspopup="dialog"
          onClick={openCard}
          onKeyDown={event => {
            if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
              event.preventDefault();
              openCard();
            }
          }}>
          {children}
        </div>
      </ViewTransition>
      <button type="button" onClick={openCard} aria-haspopup="dialog" className="card-expand-button">
        <Maximize2 size={15}/> Ampliar tarjeta
      </button>
      <dialog ref={dialog} onClose={() => setExpanded(false)}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        aria-label="Tarjeta ampliada" className="card-zoom-dialog">
        <div className="card-zoom-content">
          <button type="button" className="card-zoom-close" onClick={() => dialog.current?.close()} aria-label="Cerrar tarjeta"><X size={20}/></button>
          {expanded && children}
          <button type="button" onClick={saveCard} disabled={downloading}
            className="card-expand-button" aria-label="Descargar tarjeta en PNG">
            <Download size={16}/> {downloading ? "Preparando..." : "Descargar tarjeta"}
          </button>
          {downloadError && <p role="alert" className="mt-2 text-center text-xs text-rose-300">{downloadError}</p>}
        </div>
      </dialog>
    </>
  );
}
