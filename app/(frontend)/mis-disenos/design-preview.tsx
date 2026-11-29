"use client";

import Image from "next/image";
import { useRef } from "react";

export function DesignPreview({ image, title }: { image: string; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        className="button button-secondary"
        onClick={() => dialog.current?.showModal()}
      >
        Ver diseño
      </button>
      <dialog
        ref={dialog}
        className="mockup-viewer-dialog"
        aria-label={`Diseño aprobado de ${title}`}
      >
        <div className="mockup-viewer-dialog-body">
          <Image
            className="mockup-viewer-dialog-image"
            src={image}
            alt={`Diseño aprobado de ${title}`}
            width={1024}
            height={1024}
            unoptimized
          />
          <form method="dialog">
            <button type="submit" className="button button-secondary">
              Cerrar
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
