"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatCop } from "@/lib/format";
import { isOrderNumber } from "@/lib/orders/order-number";
import {
  calculateOrderTotal,
  getDesignPricing,
  isOrderQuantity,
  MAX_CATALOG_ORDER_QUANTITY,
  MAX_ORDER_QUANTITY,
} from "@/lib/orders/pricing";
import { isOrderStatus, ORDER_STATUS_LABELS } from "@/lib/orders/status";

type OrderPanelProps = {
  autoOpen?: boolean;
} & (
  | { approvedDesignId: number; baseId: string }
  | {
      catalog: {
        productId: number;
        variantId?: number;
        title: string;
        selection: string;
        unitPrice: number;
      };
    }
);

type Confirmation = {
  orderNumber: string;
  quantity: number;
  status: string;
  total: number;
};

/** Crea el pedido a partir del diseño aprobado (HU-18). */
export const OrderPanel = (props: OrderPanelProps) => {
  const catalog = "catalog" in props ? props.catalog : null;
  const autoOpen = props.autoOpen ?? !catalog;
  const quantityId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const successLink = useRef<HTMLAnchorElement>(null);
  const unitPrice =
    "catalog" in props ? props.catalog.unitPrice : getDesignPricing(props.baseId)?.unitPrice;
  const [quantity, setQuantity] = useState(1);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [deferred, setDeferred] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (autoOpen && !element?.open) element?.showModal();
  }, [autoOpen]);

  useEffect(() => {
    if (confirmation) successLink.current?.focus();
  }, [confirmation]);

  if (!unitPrice) {
    return (
      <p className="form-error" role="alert">
        No pudimos calcular el precio de esta prenda.
      </p>
    );
  }

  const total = calculateOrderTotal(unitPrice, Number.isFinite(quantity) ? quantity : 0);
  const maxQuantity = catalog ? MAX_CATALOG_ORDER_QUANTITY : MAX_ORDER_QUANTITY;
  const canSubmit = !pending && isOrderQuantity(quantity, maxQuantity) && !confirmation;

  const submit = async () => {
    if (!canSubmit) return;
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          "catalog" in props
            ? {
                productId: props.catalog.productId,
                variantId: props.catalog.variantId,
                unitPrice: props.catalog.unitPrice,
                quantity,
              }
            : { designId: props.approvedDesignId, quantity },
        ),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: unknown;
        orderNumber?: unknown;
        quantity?: unknown;
        status?: unknown;
        total?: unknown;
      } | null;

      if (!response.ok || !isOrderNumber(data?.orderNumber)) {
        throw new Error(
          typeof data?.error === "string"
            ? data.error
            : "No pudimos crear el pedido. Inténtalo de nuevo.",
        );
      }

      setConfirmation({
        orderNumber: data.orderNumber,
        quantity: typeof data.quantity === "number" ? data.quantity : quantity,
        status: typeof data.status === "string" ? data.status : "pendiente",
        total: typeof data.total === "number" ? data.total : total,
      });
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No pudimos crear el pedido. Inténtalo de nuevo.",
      );
    } finally {
      setPending(false);
    }
  };

  const statusLabel =
    confirmation &&
    (isOrderStatus(confirmation.status)
      ? ORDER_STATUS_LABELS[confirmation.status]
      : confirmation.status);

  return (
    <>
      <button
        ref={opener}
        type="button"
        className="button button-primary"
        onClick={() => dialog.current?.showModal()}
      >
        {confirmation
          ? `Ver confirmación #${confirmation.orderNumber}`
          : catalog
            ? "Pedir prenda"
            : "Solicitar prendas"}
      </button>
      {deferred && !confirmation && !catalog ? (
        <p className="design-approval-note" role="status">
          Tu diseño quedó aprobado. Puedes solicitar la prenda más tarde desde{" "}
          <a href="/mis-disenos">Mis diseños aprobados</a>.
        </p>
      ) : null}
      <dialog
        ref={dialog}
        className="approval-dialog"
        aria-labelledby={`${quantityId}-title`}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        onClose={() => opener.current?.focus()}
      >
        <div className="approval-dialog-body">
          {confirmation ? (
            <>
              <h3 id={`${quantityId}-title`}>Pedido #{confirmation.orderNumber} creado</h3>
              <p role="status">
                Tu solicitud fue creada y está pendiente de elaboración. Estado: {statusLabel}.
                Cantidad: {confirmation.quantity}. Total: {formatCop(confirmation.total)}.
              </p>
              <div className="approval-dialog-actions">
                <a
                  ref={successLink}
                  className="button button-primary"
                  href={`/pedidos?pedido=${confirmation.orderNumber}#pedido`}
                >
                  Ver pedido
                </a>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => dialog.current?.close()}
                >
                  Cerrar
                </button>
              </div>
            </>
          ) : (
            <form
              className="order-request-form"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <h3 id={`${quantityId}-title`}>¿Cuántas prendas quieres solicitar?</h3>
              {catalog ? (
                <p>
                  <strong>{catalog.title}</strong> · {catalog.selection}
                </p>
              ) : null}
              <p>
                Precio de la prenda: {formatCop(unitPrice)}. Elige la cantidad; el stock se
                descuenta al crear el pedido.
              </p>
              <div className="order-panel-row">
                <div className="order-panel-field">
                  <label htmlFor={quantityId}>Cantidad</label>
                  <input
                    id={quantityId}
                    type="number"
                    min={1}
                    max={maxQuantity}
                    step={1}
                    required
                    value={quantity || ""}
                    disabled={pending}
                    onChange={(event) => setQuantity(Number(event.target.value))}
                  />
                </div>
                <p className="order-panel-total">Total: {formatCop(total)}</p>
              </div>
              {catalog ? (
                <p className="form-hint">Máximo {maxQuantity} unidades por pedido.</p>
              ) : null}
              {error ? (
                <p className="form-error" role="alert">
                  {error}
                </p>
              ) : null}
              <div className="approval-dialog-actions">
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={!canSubmit}
                  aria-busy={pending}
                >
                  {pending ? "Creando pedido…" : catalog ? "Solicitar" : "Crear pedido"}
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={pending}
                  onClick={() => {
                    setDeferred(true);
                    dialog.current?.close();
                  }}
                >
                  {catalog ? "Volver" : "Pedir más tarde"}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
};
