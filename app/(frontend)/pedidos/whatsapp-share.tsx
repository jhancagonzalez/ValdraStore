"use client";

import { useId, useRef, useState } from "react";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

type WhatsAppShareProps = {
  defaultMessage: string;
  number: string;
  orderNumber: string;
};

const MAX_MESSAGE_LENGTH = 1000;

/** Revisión y edición del mensaje antes de abrir el chat (HU-27). */
export const WhatsAppShare = ({ defaultMessage, number, orderNumber }: WhatsAppShareProps) => {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState(defaultMessage);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="button button-primary"
        onClick={() => {
          setMessage(defaultMessage);
          dialog.current?.showModal();
        }}
      >
        Consultar por WhatsApp
      </button>
      <dialog
        ref={dialog}
        className="approval-dialog"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-hint`}
        onClose={() => trigger.current?.focus()}
      >
        <div className="approval-dialog-body">
          <h3 id={`${id}-title`}>Revisa tu mensaje</h3>
          <p className="form-hint" id={`${id}-hint`}>
            Pedido #{orderNumber}. Puedes editar el texto; nada se envía hasta que pulses «Enviar»
            en WhatsApp.
          </p>
          <div className="form-field">
            <label htmlFor={`${id}-message`}>Mensaje</label>
            <textarea
              id={`${id}-message`}
              rows={10}
              maxLength={MAX_MESSAGE_LENGTH}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
          <div className="approval-dialog-actions">
            {message.trim() ? (
              <a
                className="button button-primary"
                href={buildWhatsAppUrl(number, message)}
                rel="noreferrer"
                target="_blank"
                onClick={() => dialog.current?.close()}
              >
                Abrir WhatsApp
              </a>
            ) : (
              <button type="button" className="button button-primary" disabled>
                Abrir WhatsApp
              </button>
            )}
            <button
              type="button"
              className="button button-secondary"
              onClick={() => dialog.current?.close()}
            >
              Cancelar
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
};
