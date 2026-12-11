import { formatCop } from "./format";
import { ORDER_STATUS_LABELS, type OrderStatus } from "./orders/status";

export type WhatsAppOrderSummary = {
  colorLabel?: null | string;
  garmentLabel?: null | string;
  orderNumber?: null | string;
  quantity?: null | number;
  size?: null | string;
  status: OrderStatus;
  total?: null | number;
};

const normalizeWhatsAppNumber = (value: string): string | null => {
  if (!/^\+?[\d\s()-]+$/.test(value)) {
    return null;
  }

  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
};

export const buildWhatsAppOrderMessage = (order: WhatsAppOrderSummary): string => {
  const lines = [
    "Hola, Valdra Store. Tengo una consulta sobre mi pedido:",
    "",
    `Número: #${order.orderNumber ?? "No disponible"}`,
    `Prenda: ${order.garmentLabel ?? "Prenda personalizada"}`,
    `Talla: ${order.size ?? "No especificada"}`,
    `Color: ${order.colorLabel ?? "No especificado"}`,
    `Cantidad: ${order.quantity ?? "No especificada"}`,
    `Estado: ${ORDER_STATUS_LABELS[order.status]}`,
    `Total: ${formatCop(order.total) ?? "No disponible"}`,
  ];

  return lines.join("\n");
};

/** Builds a wa.me link; the customer must still press Send in WhatsApp. */
export const buildWhatsAppOrderUrl = (order: WhatsAppOrderSummary): string | null => {
  const configuredNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim();
  const number = configuredNumber ? normalizeWhatsAppNumber(configuredNumber) : null;

  if (!number) {
    return null;
  }

  return `https://wa.me/${number}?text=${encodeURIComponent(buildWhatsAppOrderMessage(order))}`;
};
