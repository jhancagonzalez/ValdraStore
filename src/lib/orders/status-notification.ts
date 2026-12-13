import { toWhatsAppPhone } from "../phone";
import { isOrderStatus, ORDER_STATUS_LABELS } from "./status";

/**
 * Dígitos para wa.me con el indicativo +57. Acepta números guardados antes de
 * normalizar el teléfono (sin «+57»), siempre que sean colombianos válidos.
 */
export const normalizeNotificationPhone = (value: unknown): string | null => toWhatsAppPhone(value);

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

/** Tope del mensaje editable del aviso; el enlace wa.me no debe crecer de más. */
export const MAX_NOTICE_MESSAGE_LENGTH = 1000;

/** Enlace wa.me con el mensaje que el administrador revisó o editó, o `null` si está vacío. */
export const buildNoticeUrl = (phone: string, message: string): string | null => {
  const text = message.trim().slice(0, MAX_NOTICE_MESSAGE_LENGTH);
  return text ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : null;
};
