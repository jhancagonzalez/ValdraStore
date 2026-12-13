import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
  buildWhatsAppUrl,
  MAX_DESIGN_DESCRIPTION,
} from "./whatsapp";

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

describe("WhatsApp order summary (HU-27)", () => {
  it("incluye el diseño en texto en una sola línea", () => {
    const message = buildWhatsAppOrderMessage({
      ...order,
      designDescription: "Un tigre\n  en blanco y negro",
    });

    expect(message).toContain("Diseño: Un tigre en blanco y negro");
  });

  it("omite el diseño en pedidos de catálogo", () => {
    expect(buildWhatsAppOrderMessage(order)).not.toContain("Diseño:");
    expect(buildWhatsAppOrderMessage({ ...order, designDescription: "   " })).not.toContain(
      "Diseño:",
    );
  });

  it("recorta los diseños muy largos", () => {
    const message = buildWhatsAppOrderMessage({ ...order, designDescription: "a".repeat(900) });
    const line = message.split("\n").find((entry) => entry.startsWith("Diseño: "));

    expect(line).toHaveLength("Diseño: ".length + MAX_DESIGN_DESCRIPTION);
    expect(line?.endsWith("…")).toBe(true);
  });

  it("codifica el mensaje editado por el cliente", () => {
    expect(buildWhatsAppUrl("573001234567", "Hola & adiós")).toBe(
      "https://wa.me/573001234567?text=Hola%20%26%20adi%C3%B3s",
    );
  });
});

describe("contacto general por WhatsApp", () => {
  it("arma el enlace al número configurado", async () => {
    const { getWhatsAppContact, WHATSAPP_CONTACT_MESSAGE } = await import("./whatsapp");
    const previous = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER = "+57 320 637 7891";
    const contact = getWhatsAppContact();
    const url = new URL(contact?.href ?? "");
    expect(url.host + url.pathname).toBe("wa.me/573206377891");
    expect(url.searchParams.get("text")).toBe(WHATSAPP_CONTACT_MESSAGE);
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER = "";
    expect(getWhatsAppContact()).toBeNull();
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER = previous;
  });
});
