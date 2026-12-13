import { describe, expect, it } from "vitest";
import { mixByCategory } from "./catalog-mix";

const item = (id: string, category: string) => ({ category, id });
const ids = (items: { id: string }[]) => items.map((entry) => entry.id).join(" ");

describe("orden mezclado del catálogo", () => {
  it("reparte las categorías en vez de agruparlas", () => {
    const items = [
      item("c1", "camisetas"),
      item("c2", "camisetas"),
      item("c3", "camisetas"),
      item("c4", "camisetas"),
      item("h1", "hoodies"),
      item("h2", "hoodies"),
      item("g1", "gorras"),
      item("g2", "gorras"),
    ];
    const mixed = mixByCategory(items, (entry) => entry.category);
    expect(ids(mixed)).toBe("c1 h1 g1 c2 c3 h2 g2 c4");
  });

  it("conserva el orden interno de cada categoría y no pierde prendas", () => {
    const items = Array.from({ length: 12 }, (_, index) =>
      item(`p${index}`, index % 4 === 0 ? "hoodies" : "camisetas"),
    );
    const mixed = mixByCategory(items, (entry) => entry.category);
    expect(mixed).toHaveLength(12);
    expect(new Set(mixed)).toEqual(new Set(items));
    const camisetas = mixed.filter((entry) => entry.category === "camisetas").map((e) => e.id);
    expect(camisetas).toEqual(items.filter((e) => e.category === "camisetas").map((e) => e.id));
  });

  it("es determinista", () => {
    const items = [item("a", "x"), item("b", "y"), item("c", "x")];
    expect(mixByCategory(items, (e) => e.category)).toEqual(
      mixByCategory(items, (e) => e.category),
    );
  });
});
