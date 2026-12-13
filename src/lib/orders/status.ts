/** Estados posibles de un pedido (D-05). */
export const ORDER_STATUSES = [
  "pendiente",
  "en_produccion",
  "lista",
  "entregada",
  "cancelada",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Pedidos que todavía no terminaron: pendientes, en producción o listos. */
export const ORDER_ACTIVE_STATUSES = ["pendiente", "en_produccion", "lista"] as const;

export const isOrderInProgress = (status: unknown): boolean =>
  typeof status === "string" && (ORDER_ACTIVE_STATUSES as readonly string[]).includes(status);

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pendiente: "Pendiente",
  en_produccion: "En producción",
  lista: "Lista",
  entregada: "Entregada",
  cancelada: "Cancelada",
};

/** Transiciones permitidas; el administrador solo puede avanzar o cancelar. */
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pendiente: ["en_produccion", "cancelada"],
  en_produccion: ["lista", "cancelada"],
  lista: ["entregada"],
  entregada: [],
  cancelada: [],
};

export const isOrderStatus = (value: unknown): value is OrderStatus =>
  typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);

export const canTransitionOrderStatus = (from: OrderStatus, to: OrderStatus): boolean =>
  ORDER_STATUS_TRANSITIONS[from].includes(to);

/**
 * El cliente solo cancela pedidos pendientes: una vez en producción la prenda ya
 * se está elaborando (decisión del usuario del 2026-12-11, ajusta D-05). El
 * administrador conserva la cancelación desde producción.
 */
export const canCustomerCancelOrder = (status: unknown): boolean => status === "pendiente";

/**
 * Estado guardado de un pedido según su historial: la última transición
 * registrada, o «pendiente» si aún no tiene ninguna (estado inicial).
 */
export const savedOrderStatus = (history: unknown): OrderStatus => {
  const entries = Array.isArray(history) ? history : [];
  const last = entries.at(-1) as { toStatus?: unknown } | undefined;
  return isOrderStatus(last?.toStatus) ? last.toStatus : "pendiente";
};

/**
 * Estados que el panel ofrece para un pedido: el guardado y los siguientes
 * permitidos. Así no se puede volver de «En producción» a «Pendiente».
 */
export const selectableOrderStatuses = (saved: OrderStatus): OrderStatus[] => [
  saved,
  ...ORDER_STATUS_TRANSITIONS[saved],
];
