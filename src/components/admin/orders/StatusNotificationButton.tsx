"use client";

import {
  Banner,
  Button,
  useDocumentInfo,
  useFormModified,
  useFormProcessing,
} from "@payloadcms/ui";
import { useState } from "react";
import type { StatusNotification } from "@/lib/orders/status-notification";
import "./status-notification.css";

export const StatusNotificationButton = ({ apiRoute }: { apiRoute: string }) => {
  const { id, data } = useDocumentInfo();
  const modified = useFormModified();
  const processing = useFormProcessing();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{
    revision: unknown;
    notice?: StatusNotification;
    error?: string;
  } | null>(null);
  const revision = data?.updatedAt;
  const blocked = !id || modified || processing || pending;
  const current = !modified && !processing && result?.revision === revision ? result : null;

  const prepare = async () => {
    setPending(true);
    setResult(null);
    try {
      const response = await fetch(`${apiRoute}/orders/${id}/status-notification`, {
        credentials: "include",
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) {
        setResult({ revision, error: body.error ?? "No se pudo preparar el aviso." });
      } else if (body.updatedAt !== revision) {
        setResult({
          revision,
          error: "El pedido cambió. Recarga el panel para revisar el último estado guardado.",
        });
      } else {
        setResult({ revision, notice: body });
      }
    } catch {
      setResult({
        revision,
        error: "No se pudo conectar. Intenta de nuevo; el estado guardado se conserva.",
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="valdra-notice" aria-labelledby="valdra-notice-title">
      <header className="valdra-notice__head">
        <h3 id="valdra-notice-title">Aviso por WhatsApp</h3>
        <span className="valdra-notice__tag">Envío manual</span>
      </header>

      <p className="valdra-notice__hint">
        Guarda el cambio de estado y prepara el mensaje para revisarlo antes de enviarlo.
      </p>

      {!id || modified || processing ? (
        <p className="valdra-notice__pending-hint">
          {processing
            ? "Guardando el pedido…"
            : "Guarda los cambios del pedido para habilitar el aviso."}
        </p>
      ) : null}

      <Button buttonStyle="primary" size="small" onClick={prepare} disabled={blocked}>
        {pending ? "Preparando aviso…" : "Preparar aviso"}
      </Button>

      <div aria-live="polite" className="valdra-notice__result">
        {current?.error ? <Banner type="error">{current.error}</Banner> : null}

        {current?.notice ? (
          <div className="valdra-notice__card">
            <dl className="valdra-notice__meta">
              <dt>Teléfono</dt>
              <dd>+{current.notice.phone}</dd>
            </dl>
            <p className="valdra-notice__label">Mensaje con el estado guardado</p>
            <blockquote className="valdra-notice__message">{current.notice.message}</blockquote>
            <a
              className="btn btn--style-secondary btn--size-small"
              href={current.notice.url}
              rel="noopener noreferrer"
              target="_blank"
            >
              Abrir WhatsApp con el aviso
            </a>
          </div>
        ) : null}
      </div>

      <p className="valdra-notice__foot">
        El envío es manual: revisa el chat y pulsa Enviar en WhatsApp. Abrir el enlace no confirma
        el envío ni la entrega; si no abre, el estado guardado se conserva.
      </p>
    </section>
  );
};
