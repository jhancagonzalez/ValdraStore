import { afterEach, describe, expect, it, vi } from "vitest";
import { buildWhatsAppOrderMessage, buildWhatsAppOrderUrl } from "./whatsapp";

const order = {
  colorLabel: "Negro",
  garmentLabel: "Hoodie negro",
  orderNumber: "123456",
  quantity: 2,
  size: "M",
  status: "en_produccion" as const,
  total: 240_000,
};

describe("WhatsApp order contact", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("construye un resumen legible del pedido", () => {
    expect(buildWhatsAppOrderMessage(order)).toContain("Número: #123456");
    expect(buildWhatsAppOrderMessage(order)).toContain("Estado: En producción");
    expect(buildWhatsAppOrderMessage(order)).toContain("Total:");
    expect(buildWhatsAppOrderMessage(order)).toContain("240.000");
  });

  it("construye un enlace wa.me con el mensaje codificado", () => {
    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "+57 300 123 4567");

    const url = buildWhatsAppOrderUrl(order);

    expect(url).toMatch(/^https:\/\/wa\.me\/573001234567\?text=/);
    expect(url).toContain(encodeURIComponent("Número: #123456"));
  });

  it("no crea un enlace si el número no está configurado o es inválido", () => {
    expect(buildWhatsAppOrderUrl(order)).toBeNull();

    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "sin número");
    expect(buildWhatsAppOrderUrl(order)).toBeNull();
  });
});
