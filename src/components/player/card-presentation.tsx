"use client";

import { useRef, useState, ViewTransition, type ReactNode } from "react";
import { Maximize2, X } from "lucide-react";

export default function CardPresentation({ children, identity }: { children: ReactNode; identity?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const name = identity ? `player-card-${identity.replace(/[^a-zA-Z0-9_-]/g, "")}` : undefined;

  function openCard() {
    setExpanded(true);
    dialog.current?.showModal();
  }

  return (
    <>
      <ViewTransition name={name} share="card-morph" default="none">
        <div className="card-presentation">{children}</div>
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
        </div>
      </dialog>
    </>
  );
}
