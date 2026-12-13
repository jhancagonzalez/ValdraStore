"use client";

import { Banner, Button } from "@payloadcms/ui";
import { useEffect, useState } from "react";

type DesignFilesPanelProps = {
  /** Ruta base de los archivos del pedido: `/api/orders/:id/design-files`. */
  base: string;
  hasArtwork: boolean;
};

/**
 * Archivos para producción (pedido del cliente en el acta del Sprint 3). El
 * arte limpio se genera con IA solo cuando el administrador lo pide aquí, para
 * no cargar al cliente ni gastar cuota en cada aprobación. Mientras no existe se
 * muestra el recorte automático del mockup.
 */
export const DesignFilesPanel = ({ base, hasArtwork }: DesignFilesPanelProps) => {
  const [generating, setGenerating] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!generating) return;
    setSeconds(0);
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [generating]);

  const generate = async () => {
    // Regenerar reemplaza el arte actual; siempre se parte del diseño original aprobado.
    if (
      hasArtwork &&
      !window.confirm(
        "Se generará un arte nuevo a partir del diseño original que aprobó el cliente y reemplazará el actual. ¿Continuar?",
      )
    ) {
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const response = await fetch(`${base}/artwork`, { method: "POST", credentials: "include" });
      if (response.ok) {
        window.location.reload();
        return;
      }
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "No se pudo generar el arte limpio.");
    } catch {
      setError("No se pudo conectar. Intenta de nuevo.");
    }
    setGenerating(false);
  };

  return (
    <div className="valdra-design-files" aria-busy={generating}>
      <h4>Archivos para producción</h4>

      {hasArtwork ? (
        <p className="valdra-design-files__hint">
          Arte limpio generado con IA a partir del diseño aprobado: plano, sin tela ni pliegues.
          Compáralo con el mockup antes de imprimir.
        </p>
      ) : (
        <p className="valdra-design-files__hint">
          Este pedido todavía no tiene arte limpio. Genéralo con IA cuando vayas a producirlo;
          mientras tanto ves el recorte automático del mockup, que puede traer restos de la tela.
        </p>
      )}

      {generating ? (
        <div className="valdra-design-files__progress" role="status">
          <span className="valdra-status-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="valdra-design-files__progress-body">
            <strong>
              {hasArtwork ? "Regenerando arte limpio con IA…" : "Generando arte limpio con IA…"}
            </strong>
            <span>Suele tardar unos 10 segundos. No cierres esta página. {seconds} s</span>
          </span>
        </div>
      ) : (
        <span className="valdra-design-files__preview">
          {/* biome-ignore lint/performance/noImgElement: imagen generada por el endpoint del panel. */}
          <img alt="Diseño sin la prenda" src={`${base}/design?vista=1`} />
        </span>
      )}

      {error ? <Banner type="error">{error}</Banner> : null}

      <div className="valdra-design-files__generate">
        <Button
          buttonStyle={hasArtwork ? "secondary" : "primary"}
          size="small"
          onClick={generate}
          disabled={generating}
        >
          {generating
            ? "Generando…"
            : error
              ? "Intentar de nuevo"
              : hasArtwork
                ? "Regenerar diseño"
                : "Generar arte limpio con IA"}
        </Button>
        {hasArtwork && !generating ? (
          <span className="valdra-design-files__note">
            Si el arte no se parece al diseño aprobado, genera otro desde el original.
          </span>
        ) : null}
      </div>

      <div className="valdra-design-files__actions" data-disabled={generating || undefined}>
        <a
          className="btn btn--style-secondary btn--size-small"
          href={`${base}/design`}
          download
          aria-disabled={generating}
          tabIndex={generating ? -1 : undefined}
        >
          Descargar diseño sin fondo (PNG)
        </a>
        <a
          className="btn btn--style-secondary btn--size-small"
          href={`${base}/print`}
          download
          aria-disabled={generating}
          tabIndex={generating ? -1 : undefined}
        >
          Descargar diseño con fondo (PNG)
        </a>
        <a
          className="btn btn--style-secondary btn--size-small"
          href={`${base}/mockup`}
          download
          aria-disabled={generating}
          tabIndex={generating ? -1 : undefined}
        >
          Descargar prenda con diseño (PNG)
        </a>
      </div>
    </div>
  );
};
