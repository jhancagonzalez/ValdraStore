import { formatCop } from "./format";

/**
 * Precio que se muestra en el catálogo (HU-07, HU-25). El pedido cobra el precio
 * de la variante elegida y, si la variante no tiene precio, el precio base. El
 * catálogo muestra ese mismo valor: el mínimo de lo que se puede pedir, con
 * «Desde» cuando las opciones tienen precios distintos.
 */
export type PricedItem = {
  priceInCOP?: number | null;
  priceInCOPEnabled?: boolean | null;
};

export type DisplayPrice = {
  amount: number;
  /** `true` si hay opciones con precios distintos: se muestra «Desde». */
  from: boolean;
};

const enabledPrice = (item: PricedItem): number | null =>
  item.priceInCOPEnabled && typeof item.priceInCOP === "number" && item.priceInCOP > 0
    ? item.priceInCOP
    : null;

/** Precios que el cliente puede pedir: uno por variante, o el base sin variantes. */
export const orderablePrices = (product: PricedItem, variants: readonly PricedItem[]): number[] => {
  const basePrice = enabledPrice(product);

  if (variants.length === 0) {
    return basePrice === null ? [] : [basePrice];
  }

  return variants
    .map((variant) => enabledPrice(variant) ?? basePrice)
    .filter((price): price is number => price !== null);
};

export const getDisplayPrice = (
  product: PricedItem,
  variants: readonly PricedItem[],
): DisplayPrice | null => {
  const prices = orderablePrices(product, variants);

  if (prices.length === 0) {
    return null;
  }

  return { amount: Math.min(...prices), from: new Set(prices).size > 1 };
};

/** Texto del precio: «Desde $ 65.000» si hay precios distintos, si no «$ 60.000». */
export const formatDisplayPrice = (price: DisplayPrice | null | undefined): string | null => {
  const text = price ? formatCop(price.amount) : null;
  return text && price?.from ? `Desde ${text}` : text;
};
