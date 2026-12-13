import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildNoticeUrl } from "@/lib/orders/status-notification";
import { NoticeMessage, StatusNotificationButton } from "./StatusNotificationButton";

const state = vi.hoisted(() => ({
  id: 12 as number | undefined,
  modified: false,
  processing: false,
}));
vi.mock("@payloadcms/ui", () => ({
  Banner: ({ children }: { children?: unknown }) => createElement("div", null, children as never),
  Button: ({ children, disabled }: { children?: unknown; disabled?: boolean }) =>
    createElement("button", { disabled, type: "button" }, children as never),
  useDocumentInfo: () => ({ id: state.id, data: { updatedAt: "2026-12-08T12:00:00.000Z" } }),
  useFormModified: () => state.modified,
  useFormProcessing: () => state.processing,
}));

const render = () =>
  renderToStaticMarkup(createElement(StatusNotificationButton, { apiRoute: "/api" }));

describe("HU-28: preparación desde el formulario", () => {
  beforeEach(() => Object.assign(state, { id: 12, modified: false, processing: false }));

  it("permite preparar con el documento guardado y no abre WhatsApp automáticamente", () => {
    const html = render();
    expect(html).toContain("Preparar aviso");
    expect(html).not.toContain("disabled");
    expect(html).not.toContain("https://wa.me");
    expect(html).toContain("El envío es manual");
  });

  it.each(["modified", "processing"] as const)("bloquea cuando %s", (key) => {
    state[key] = true;
    const html = render();
    expect(html).toContain("disabled");
    expect(html).toContain(state.processing ? "Guardando el pedido" : "Guarda los cambios");
    expect(html).not.toContain("https://wa.me");
  });

  it("bloquea pedidos que todavía no existen", () => {
    state.id = undefined;
    expect(render()).toContain("disabled");
  });
});

describe("HU-28: mensaje editable del aviso", () => {
  const notice = {
    message: "Valdra Store: tu pedido #246007 cambió de estado a En producción.",
    phone: "573001234567",
    updatedAt: "2026-12-08T12:00:00.000Z",
    url: "",
  };

  it("muestra el mensaje preparado, el botón para editarlo y el enlace con ese texto", () => {
    const html = renderToStaticMarkup(createElement(NoticeMessage, { notice }));
    expect(html).toContain("Editar mensaje");
    expect(html).toContain(notice.message);
    expect(html).toContain(
      (buildNoticeUrl(notice.phone, notice.message) ?? "").replaceAll("&", "&amp;"),
    );
  });

  it("arma el enlace con el texto editado y no permite un mensaje vacío", () => {
    const url = new URL(buildNoticeUrl("573001234567", "  Hola, ya casi está tu pedido.  ") ?? "");
    expect(url.host + url.pathname).toBe("wa.me/573001234567");
    expect(url.searchParams.get("text")).toBe("Hola, ya casi está tu pedido.");
    expect(buildNoticeUrl("573001234567", "   ")).toBeNull();
    expect(
      new URL(buildNoticeUrl("573001234567", "a".repeat(1500)) ?? "").searchParams.get("text"),
    ).toHaveLength(1000);
  });
});
