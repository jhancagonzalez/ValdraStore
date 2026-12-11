"use client";

import Link from "next/link";

/** Fallo inesperado con el diseño de la tienda, en vez de la pantalla genérica. */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="page not-found-page">
      <p className="not-found-code" aria-hidden="true">
        :(
      </p>
      <div className="not-found-copy" role="alert">
        <p className="eyebrow">Algo salió mal</p>
        <h1>No pudimos cargar esta página.</h1>
        <p className="section-subtitle">Inténtalo de nuevo. Si sigue fallando, vuelve al inicio.</p>
        <div className="hero-actions">
          <button type="button" className="button button-primary" onClick={() => retry()}>
            Reintentar
          </button>
          <Link href="/" className="button button-secondary">
            Ir al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
