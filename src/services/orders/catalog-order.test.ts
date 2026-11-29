import type { PayloadRequest } from "payload";
import { expect, it, vi } from "vitest";
import { reserveCatalogOrder } from "./catalog-order";

it("reserva solo inventario de catálogo y no acepta un precio cambiado", async () => {
  const execute = vi.fn().mockResolvedValue({ rows: [{ id: 7 }] });
  const req = {
    context: { catalogQuotedPrice: 60_000 },
    transactionID: 1,
    payload: {
      db: { sessions: { "1": { db: { execute } } } },
      find: vi.fn().mockResolvedValue({ docs: [] }),
      findByID: vi.fn().mockResolvedValue({
        _status: "published",
        title: "Camiseta",
        category: { name: "Camisetas", active: true },
        priceInCOP: 60_000,
        catalogStock: 2,
      }),
    },
  } as unknown as PayloadRequest;

  await expect(reserveCatalogOrder(req, 7, 2)).resolves.toMatchObject({
    catalogProductId: 7,
    colorLabel: "No especificado",
    size: "Única",
    stockRestored: false,
    unitPrice: 60_000,
  });
  expect(execute).toHaveBeenCalledTimes(2);

  req.context.catalogQuotedPrice = 50_000;
  execute.mockClear();
  await expect(reserveCatalogOrder(req, 7, 1)).rejects.toMatchObject({ status: 409 });
  expect(execute).toHaveBeenCalledTimes(1);
});
