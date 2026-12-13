"use client";

import {
  Banner,
  Button,
  useDocumentInfo,
  useFormModified,
  useFormProcessing,
} from "@payloadcms/ui";
import { useId, useState } from "react";
import {
  buildNoticeUrl,
  MAX_NOTICE_MESSAGE_LENGTH,
  type StatusNotification,
} from "@/lib/orders/status-notification";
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
          // La clave reinicia el mensaje editado cuando llega un aviso nuevo.
          <NoticeMessage key={`${current.notice.updatedAt}`} notice={current.notice} />
        ) : null}
      </div>

      <p className="valdra-notice__foot">
        El envío es manual: revisa el chat y pulsa Enviar en WhatsApp. Abrir el enlace no confirma
        el envío ni la entrega; si no abre, el estado guardado se conserva.
      </p>
    </section>
  );
};

/**
 * Mensaje preparado con el estado guardado. El administrador puede editarlo o
 * agregar texto antes de abrir WhatsApp; el estado del pedido no cambia.
 */
export const NoticeMessage = ({ notice }: { notice: StatusNotification }) => {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState(notice.message);
  const url = buildNoticeUrl(notice.phone, message);
  const edited = message !== notice.message;

  return (
    <div className="valdra-notice__card">
      <dl className="valdra-notice__meta">
        <dt>Teléfono</dt>
        <dd>+{notice.phone}</dd>
      </dl>

      <div className="valdra-notice__label-row">
        <label className="valdra-notice__label" htmlFor={`${id}-message`}>
          {edited ? "Mensaje editado" : "Mensaje con el estado guardado"}
        </label>
        {editing ? null : (
          <button
            type="button"
            className="btn btn--style-secondary btn--size-small valdra-notice__action"
            onClick={() => setEditing(true)}
          >
            Editar mensaje
          </button>
        )}
      </div>

      {editing ? (
        <>
          <textarea
            id={`${id}-message`}
            className="valdra-notice__textarea"
            rows={5}
            maxLength={MAX_NOTICE_MESSAGE_LENGTH}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <div className="valdra-notice__edit-actions">
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small valdra-notice__action"
              onClick={() => setEditing(false)}
            >
              Listo
            </button>
            {edited ? (
              <button
                type="button"
                className="btn btn--style-secondary btn--size-small valdra-notice__action"
                onClick={() => setMessage(notice.message)}
              >
                Restaurar mensaje
              </button>
            ) : null}
          </div>
        </>
      ) : (
        <blockquote className="valdra-notice__message">{message}</blockquote>
      )}

      {url ? (
        <a
          className="btn btn--style-secondary btn--size-small"
          href={url}
          rel="noopener noreferrer"
          target="_blank"
        >
          Abrir WhatsApp con el aviso
        </a>
      ) : (
        <Banner type="error">Escribe un mensaje para abrir WhatsApp.</Banner>
      )}
    </div>
  );
};
