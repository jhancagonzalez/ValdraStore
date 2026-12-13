import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DesignFilesPanel } from "./DesignFilesPanel";

vi.mock("@payloadcms/ui", () => ({
  Banner: ({ children }: { children?: unknown }) => createElement("div", null, children as never),
  Button: ({ children, disabled }: { children?: unknown; disabled?: boolean }) =>
    createElement("button", { disabled, type: "button" }, children as never),
}));

const render = (hasArtwork: boolean) =>
  renderToStaticMarkup(
    createElement(DesignFilesPanel, { base: "/api/orders/52/design-files", hasArtwork }),
  );

describe("archivos para producción en el panel", () => {
  it("ofrece generar el arte limpio cuando el pedido no lo tiene", () => {
    const html = render(false);
    expect(html).toContain("Generar arte limpio con IA");
    expect(html).toContain("todavía no tiene arte limpio");
    expect(html).toContain('href="/api/orders/52/design-files/design"');
  });

  it("ofrece regenerar cuando el arte ya existe", () => {
    const html = render(true);
    expect(html).not.toContain("Generar arte limpio con IA");
    expect(html).toContain("Regenerar diseño");
    expect(html).toContain("Arte limpio generado con IA");
  });

  it("no genera nada al mostrarse: la IA solo corre cuando el administrador lo pide", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
