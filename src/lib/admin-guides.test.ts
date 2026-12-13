import { describe, expect, it } from "vitest";
import { collections } from "@/collections";
import { ADMIN_GUIDES } from "./admin-guides";

describe("instrucciones del panel", () => {
  it("cubren las secciones propias del panel, salvo pedidos (que tiene la suya) y la prueba técnica", () => {
    const sinGuia = collections
      .map(({ slug }) => slug)
      .filter((slug) => !ADMIN_GUIDES[slug] && !["orders", "private-spike-media"].includes(slug));
    expect(sinGuia).toEqual([]);
  });

  it("cubren las secciones del catálogo que agrega el plugin", () => {
    for (const slug of ["products", "variants", "variantTypes", "variantOptions"]) {
      expect(ADMIN_GUIDES[slug]?.steps.length).toBeGreaterThan(0);
    }
  });
});
