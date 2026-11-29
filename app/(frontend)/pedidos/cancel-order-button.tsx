"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { CONTACT_EMAIL, CONTACT_EMAIL_HREF } from "@/lib/contact";
import { cancelOrder } from "./actions";

type CancelOrderButtonProps = {
  orderNumber: string;
};

/** Cancelación del pedido por el cliente, con confirmación y foco controlado. */
export const CancelOrderButton = ({ orderNumber }: CancelOrderButtonProps) => {
  const router = useRouter();
  const warningId = useId();
  const reasonId = useId();
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<{
    message: string;
    reason?: "not_cancellable";
  } | null>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);

  const cancel = async () => {
    if (submitting.current || !reason.trim()) {
      return;
    }

    submitting.current = true;
    setPending(true);
    setError(null);

    try {
      const result = await cancelOrder(orderNumber, reason);

      if (result.status === "success") {
        dialog.current?.close();
        setDone(result.message ?? "Pedido cancelado.");
        router.refresh();
        return;
      }

      setError({
        message: result.message ?? "No pudimos cancelar el pedido. Inténtalo de nuevo.",
        reason: result.reason,
      });
    } catch {
      setError({
        message: "No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.",
      });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };

  if (done) {
    return (
      <p className="form-success" role="status">
        {done}
      </p>
    );
  }

  return (
    <div className="order-cancel">
      <button
        ref={startButtonRef}
        type="button"
        className="button button-secondary"
        onClick={() => {
          setError(null);
          dialog.current?.showModal();
        }}
      >
        Cancelar pedido
      </button>
      <dialog
        ref={dialog}
        className="approval-dialog"
        aria-labelledby={`${warningId}-title`}
        aria-describedby={warningId}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        onClose={() => startButtonRef.current?.focus()}
      >
        <div className="approval-dialog-body">
          <form
            className="order-request-form"
            onSubmit={(event) => {
              event.preventDefault();
              void cancel();
            }}
          >
            <h3 id={`${warningId}-title`}>Cancelar pedido #{orderNumber}</h3>
            <p className="form-hint" id={warningId}>
              Se devolverá el stock y el pedido no se podrá reabrir.
            </p>
            <div className="form-field">
              <label htmlFor={reasonId}>Motivo de cancelación</label>
              <textarea
                id={reasonId}
                rows={4}
                maxLength={500}
                required
                disabled={pending}
                placeholder="Cuéntanos por qué quieres cancelar"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
            {error ? (
              <>
                <p className="form-error" role="alert">
                  {error.message}
                </p>
                {error.reason === "not_cancellable" ? (
                  <p className="form-hint">
                    Escríbenos a <a href={CONTACT_EMAIL_HREF}>{CONTACT_EMAIL}</a> para revisar el
                    caso.
                  </p>
                ) : null}
              </>
            ) : null}
            <div className="approval-dialog-actions">
              <button
                type="submit"
                className="button button-danger"
                disabled={pending || !reason.trim()}
                aria-busy={pending}
                aria-describedby={warningId}
              >
                {pending ? "Cancelando pedido…" : "Sí, cancelar pedido"}
              </button>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => dialog.current?.close()}
                disabled={pending}
              >
                No, conservar
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
};
