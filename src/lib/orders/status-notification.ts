import { isOrderStatus, ORDER_STATUS_LABELS } from "./status";

/** Exige el indicativo explícito; no adivina el país de un número local. */
export const normalizeNotificationPhone = (value: unknown): string | null => {
  if (typeof value !== "string" || !/^\+[\d\s()-]+$/.test(value.trim())) return null;
  const digits = value
    .trim()
    .slice(1)
    .replace(/[\s()-]/g, "");
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
};

export const buildStatusNotification = (orderNumber: unknown, status: unknown) => {
  if (typeof orderNumber !== "string" || !/^\d{6}$/.test(orderNumber) || !isOrderStatus(status)) {
    return null;
  }
  return `Valdra Store: tu pedido #${orderNumber} cambió de estado a ${ORDER_STATUS_LABELS[status]}.`;
};

export type StatusNotification = {
  message: string;
  phone: string;
  updatedAt: string;
  url: string;
};
