/**
 * Orden «Destacados» del catálogo: mezcla las categorías para que la vitrina no
 * muestre todas las camisetas seguidas y luego todos los hoodies.
 *
 * Cada categoría conserva su orden interno (las más recientes primero) y sus
 * prendas se reparten de forma pareja a lo largo de la lista: la prenda `i` de
 * una categoría con `n` prendas ocupa la posición relativa `(i + 0.5) / n`. Es
 * determinista, así que la paginación es estable entre recargas.
 */
export const mixByCategory = <T>(items: readonly T[], categoryOf: (item: T) => string): T[] => {
  const groups = new Map<string, T[]>();

  for (const item of items) {
    const key = categoryOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }

  const groupOrder = [...groups.keys()];
  const placed = groupOrder.flatMap((key, groupIndex) => {
    const group = groups.get(key) ?? [];
    return group.map((item, index) => ({
      groupIndex,
      item,
      position: (index + 0.5) / group.length,
    }));
  });

  placed.sort((a, b) => a.position - b.position || a.groupIndex - b.groupIndex);

  return placed.map(({ item }) => item);
};
