import { describe, expect, it } from "vitest";
import { formatDisplayPrice, getDisplayPrice, orderablePrices } from "./catalog-price";

const priced = (priceInCOP: number | null, priceInCOPEnabled = true) => ({
  priceInCOP,
  priceInCOPEnabled,
});

describe("precio del catálogo", () => {
  it("usa el precio de las variantes y no el base cuando todas tienen precio", () => {
    // Caso real de la prenda 56: base $80.000, variantes M y L a $60.000.
    expect(getDisplayPrice(priced(80000), [priced(60000), priced(60000)])).toEqual({
      amount: 60000,
      from: false,
    });
  });

  it("muestra «Desde» con el mínimo cuando las variantes cuestan distinto", () => {
    expect(getDisplayPrice(priced(80000), [priced(70000), priced(65000), priced(90000)])).toEqual({
      amount: 65000,
      from: true,
    });
  });

  it("toma el precio base para las variantes sin precio propio", () => {
    expect(
      orderablePrices(priced(80000), [priced(null), priced(60000, false), priced(90000)]),
    ).toEqual([80000, 80000, 90000]);
    expect(getDisplayPrice(priced(80000), [priced(null), priced(90000)])).toEqual({
      amount: 80000,
      from: true,
    });
  });

  it("usa el precio base si la prenda no tiene variantes", () => {
    expect(getDisplayPrice(priced(79900), [])).toEqual({ amount: 79900, from: false });
  });

  it("no muestra precio si no hay ninguno habilitado", () => {
    expect(getDisplayPrice(priced(80000, false), [])).toBeNull();
    expect(getDisplayPrice(priced(null), [priced(null)])).toBeNull();
  });

  it("antepone «Desde» solo cuando hay precios distintos", () => {
    expect(formatDisplayPrice({ amount: 65000, from: true })).toMatch(/^Desde \$\s?65\.000$/);
    expect(formatDisplayPrice({ amount: 60000, from: false })).toMatch(/^\$\s?60\.000$/);
    expect(formatDisplayPrice(null)).toBeNull();
  });
});
