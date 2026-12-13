import { describe, expect, it } from "vitest";
import { getPageItems } from "./pagination";

describe("paginador", () => {
  it("muestra todas las páginas cuando son pocas", () => {
    expect(getPageItems(1, 1)).toEqual([1]);
    expect(getPageItems(2, 3)).toEqual([1, 2, 3]);
    expect(getPageItems(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("resume con «…» alrededor de la página actual", () => {
    expect(getPageItems(5, 10)).toEqual([1, "gap", 4, 5, 6, "gap", 10]);
  });

  it("muestra seguidas las páginas cercanas a los extremos", () => {
    expect(getPageItems(1, 10)).toEqual([1, 2, 3, 4, "gap", 10]);
    expect(getPageItems(3, 10)).toEqual([1, 2, 3, 4, "gap", 10]);
    expect(getPageItems(10, 10)).toEqual([1, "gap", 7, 8, 9, 10]);
  });

  it("corrige páginas fuera de rango", () => {
    expect(getPageItems(0, 3)).toEqual([1, 2, 3]);
    expect(getPageItems(99, 10)).toEqual([1, "gap", 7, 8, 9, 10]);
    expect(getPageItems(1, 0)).toEqual([1]);
  });
});
