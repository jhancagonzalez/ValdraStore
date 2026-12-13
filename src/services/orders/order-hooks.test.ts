import type { PayloadRequest } from "payload";
import { describe, expect, it } from "vitest";
import { updateOrderStatus } from "./order-hooks";

type HookArgs = Parameters<typeof updateOrderStatus>[0];

const run = (from: string, by: "customer" | "admin") =>
  updateOrderStatus({
    data:
      by === "admin"
        ? { status: "cancelada", cancellationReason: "Sin material" }
        : { status: "cancelada" },
    operation: "update",
    originalDoc: { id: 1, status: from, statusHistory: [] },
    req: {
      // Transacción simulada: el bloqueo FOR UPDATE devuelve el estado guardado.
      payload: {
        db: { sessions: { tx: { db: { execute: async () => ({ rows: [{ status: from }] }) } } } },
      },
      transactionID: "tx",
      context:
        by === "customer"
          ? { customerCancellation: true, cancellationJustification: "Ya no la necesito" }
          : {},
      user:
        by === "admin"
          ? { id: 7, collection: "admins", role: "admin" }
          : { id: 3, collection: "customers" },
    } as unknown as PayloadRequest,
  } as unknown as HookArgs);

describe("cancelación de pedidos", () => {
  it("el cliente puede cancelar un pedido pendiente", async () => {
    await expect(run("pendiente", "customer")).resolves.toMatchObject({ status: "cancelada" });
  });

  it("el cliente no puede cancelar un pedido en producción", async () => {
    await expect(run("en_produccion", "customer")).rejects.toMatchObject({ status: 409 });
  });

  it("el administrador sí puede cancelar un pedido en producción", async () => {
    await expect(run("en_produccion", "admin")).resolves.toMatchObject({ status: "cancelada" });
  });
});
