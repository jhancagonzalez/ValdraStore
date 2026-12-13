import type { UIFieldServerComponent } from "payload";
import { hasAdminRole } from "@/access/roles";
import { isOrderStatus, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/orders/status";
import "../admin-guide.css";

const NEXT_STEP: Record<OrderStatus, string> = {
  pendiente:
    "Revisa el diseño y los datos, prepara los archivos de producción y cambia el estado a «En producción».",
  en_produccion:
    "Cuando la prenda esté terminada, cambia el estado a «Lista», guarda y avisa al cliente.",
  lista: "Cuando el cliente reciba la prenda, cambia el estado a «Entregada» y guarda.",
  entregada: "Pedido entregado. No requiere más acciones.",
  cancelada: "Pedido cancelado. No requiere más acciones.",
};

/**
 * Guía al inicio del pedido: en qué estado está, qué sigue y dónde hacerlo.
 * Solo orienta; los cambios se hacen en los campos de siempre y se guardan.
 */
export const OrderGuide: UIFieldServerComponent = ({ req, siblingData, id }) => {
  if (!hasAdminRole(req.user) || id === undefined) return null;

  const status: OrderStatus = isOrderStatus(siblingData?.status) ? siblingData.status : "pendiente";
  const custom = siblingData?.design != null && !siblingData?.catalogProductId;
  const closed = status === "entregada" || status === "cancelada";

  return (
    <details className="valdra-guide valdra-order-guide">
      <summary className="valdra-order-guide__summary">
        <span className="valdra-order-guide__toggle">
          <span className="valdra-order-guide__icon" aria-hidden="true">
            i
          </span>
          Leer instrucciones
        </span>
        <span className="valdra-order-guide__badge" data-status={status}>
          {ORDER_STATUS_LABELS[status]}
        </span>
      </summary>
      <div className="valdra-order-guide__body">
        <p className="valdra-order-guide__next">
          <strong>Siguiente paso:</strong> {NEXT_STEP[status]}
        </p>
        {closed ? null : (
          <ol className="valdra-steps valdra-steps--compact">
            <li>
              Revisa prenda, talla, color y cantidad
              {custom ? ", y el diseño aprobado más abajo." : " (pedido de catálogo, sin diseño)."}
            </li>
            {custom ? (
              <li>En «Archivos para producción» genera el arte limpio y descarga el PNG.</li>
            ) : null}
            <li>Cambia el campo «Estado» y pulsa «Guardar».</li>
            <li>En «Aviso por WhatsApp» prepara el mensaje, revísalo y envíalo desde el chat.</li>
          </ol>
        )}
      </div>
    </details>
  );
};
