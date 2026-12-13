import { formatCop } from "./format";
import { ORDER_STATUS_LABELS, type OrderStatus } from "./orders/status";

export type WhatsAppOrderSummary = {
  colorLabel?: null | string;
  /** Texto de la idea aprobada; se omite en pedidos de catálogo. */
  designDescription?: null | string;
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

/** Tope del diseño dentro del mensaje para que el enlace no crezca de más. */
export const MAX_DESIGN_DESCRIPTION = 300;

const summarizeDesign = (value: null | string | undefined): string | null => {
  const text = value?.replace(/\s+/g, " ").trim();

  if (!text) {
    return null;
  }

  return text.length > MAX_DESIGN_DESCRIPTION
    ? `${text.slice(0, MAX_DESIGN_DESCRIPTION - 1).trimEnd()}…`
    : text;
};

export const buildWhatsAppOrderMessage = (order: WhatsAppOrderSummary): string => {
  const design = summarizeDesign(order.designDescription);
  const lines = [
    "Hola, Valdra Store. Tengo una consulta sobre mi pedido:",
    "",
    `Número: #${order.orderNumber ?? "No disponible"}`,
    `Prenda: ${order.garmentLabel ?? "Prenda personalizada"}`,
    ...(design ? [`Diseño: ${design}`] : []),
    `Talla: ${order.size ?? "No especificada"}`,
    `Color: ${order.colorLabel ?? "No especificado"}`,
    `Cantidad: ${order.quantity ?? "No especificada"}`,
    `Estado: ${ORDER_STATUS_LABELS[order.status]}`,
    `Total: ${formatCop(order.total) ?? "No disponible"}`,
  ];

  return lines.join("\n");
};

/** Número oficial ya normalizado, o `null` si falta o no es válido. */
export const getWhatsAppNumber = (): string | null => {
  const configuredNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim();
  return configuredNumber ? normalizeWhatsAppNumber(configuredNumber) : null;
};

export const buildWhatsAppUrl = (number: string, message: string): string =>
  `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

/** Builds a wa.me link; the customer must still press Send in WhatsApp. */
export const buildWhatsAppOrderUrl = (order: WhatsAppOrderSummary): string | null => {
  const number = getWhatsAppNumber();
  return number ? buildWhatsAppUrl(number, buildWhatsAppOrderMessage(order)) : null;
};

/** Mensaje inicial del contacto general (pie de página y términos). */
export const WHATSAPP_CONTACT_MESSAGE = "Hola, Valdra Store. Tengo una consulta.";

/** Enlace de contacto general por WhatsApp, o `null` si el número no está configurado. */
export const getWhatsAppContact = (): { href: string } | null => {
  const number = getWhatsAppNumber();
  return number ? { href: buildWhatsAppUrl(number, WHATSAPP_CONTACT_MESSAGE) } : null;
};
