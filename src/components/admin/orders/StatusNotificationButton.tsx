"use client";

import { useDocumentInfo, useFormModified, useFormProcessing } from "@payloadcms/ui";
import { useState } from "react";
import type { StatusNotification } from "@/lib/orders/status-notification";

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
    <section className="field-type" style={{ marginBlock: "20px", overflowWrap: "anywhere" }}>
      <h3>Aviso de estado por WhatsApp</h3>
      <p>Guarda el cambio de estado y prepara el aviso para revisarlo antes de enviarlo.</p>
      {(!id || modified || processing) && (
        <p>Guarda los cambios del pedido para habilitar el aviso.</p>
      )}
      <button
        type="button"
        className="btn btn--style-secondary btn--size-small"
        disabled={blocked}
        onClick={prepare}
      >
        {pending ? "Preparando aviso…" : "Preparar aviso de estado"}
      </button>
      {current?.error && <p role="alert">{current.error}</p>}
      {current?.notice && (
        <div aria-live="polite">
          <p>Teléfono del cliente: +{current.notice.phone}</p>
          <p>
            <strong>Mensaje con el estado guardado:</strong>
          </p>
          <p>{current.notice.message}</p>
          <a href={current.notice.url} target="_blank" rel="noopener noreferrer">
            Abrir WhatsApp con el aviso
          </a>
        </div>
      )}
      <p>
        El envío es manual: revisa el chat y pulsa Enviar en WhatsApp. Abrir el enlace no confirma
        el envío ni la entrega. Si no abre, el estado guardado se conserva.
      </p>
    </section>
  );
};
