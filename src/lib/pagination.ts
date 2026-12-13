export type PageItem = number | "gap";

/**
 * Páginas que muestra el paginador: siempre la primera y la última, la actual y
 * sus vecinas, y un «…» donde se saltan páginas. Ejemplo para 5 de 10:
 * 1 … 4 5 6 … 10. Con pocas páginas se muestran todas.
 */
export const getPageItems = (page: number, totalPages: number): PageItem[] => {
  const total = Math.max(1, Math.floor(totalPages));
  const current = Math.min(Math.max(1, Math.floor(page)), total);

  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const pages = new Set([1, total, current - 1, current, current + 1]);
  // Cerca de los extremos se muestran más páginas seguidas en vez de un «…» corto.
  const nearEdge = [
    ...(current <= 3 ? [2, 3, 4] : []),
    ...(current >= total - 2 ? [total - 3, total - 2, total - 1] : []),
  ];
  for (const value of nearEdge) pages.add(value);

  const sorted = [...pages].filter((value) => value >= 1 && value <= total).sort((a, b) => a - b);
  const items: PageItem[] = [];

  for (const value of sorted) {
    const previous = items.at(-1);
    if (typeof previous === "number" && value - previous > 1) items.push("gap");
    items.push(value);
  }

  return items;
};
