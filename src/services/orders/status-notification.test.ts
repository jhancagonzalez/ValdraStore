import type { PayloadRequest } from "payload";
import { describe, expect, it, vi } from "vitest";
import { ORDER_STATUS_LABELS, ORDER_STATUSES } from "@/lib/orders/status";
import { normalizeNotificationPhone } from "@/lib/orders/status-notification";
import { prepareStatusNotification } from "./status-notification";

const admin = { collection: "admins", id: 1, role: "admin" };
const savedOrder = {
  id: 12,
  customer: 70,
  orderNumber: "246007",
  status: "en_produccion",
  statusHistory: [{ fromStatus: "pendiente", toStatus: "en_produccion" }],
  updatedAt: "2026-12-08T12:00:00.000Z",
};

const request = (user: unknown = admin, phone: unknown = "+57 (300) 123-4567") => {
  const findByID = vi
    .fn()
    .mockResolvedValueOnce({ ...savedOrder })
    .mockResolvedValueOnce({ phone });
  const update = vi.fn();
  const req = {
    user,
    routeParams: { id: "12" },
    payload: { findByID, update },
  } as unknown as PayloadRequest;
  return { req, findByID, update };
};

describe("HU-28: aviso manual con el estado persistido", () => {
  it.each([null, { collection: "customers", id: 70, role: "customer" }])(
    "bloquea sesiones no administrativas",
    async (user) => {
      const { req, findByID } = request(user);
      expect((await prepareStatusNotification(req)).status).toBe(403);
      expect(findByID).not.toHaveBeenCalled();
    },
  );

  it("prepara solo número y estado, con acceso de servidor y sin escribir", async () => {
    const { req, findByID, update } = request();
    const response = await prepareStatusNotification(req);
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(body.message).toBe("Valdra Store: tu pedido #246007 cambió de estado a En producción.");
    const url = new URL(body.url);
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe("/573001234567");
    expect(url.searchParams.get("text")).toBe(body.message);
    expect(Object.keys(body).sort()).toEqual(["message", "phone", "updatedAt", "url"]);
    expect(findByID).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ collection: "orders", id: 12, overrideAccess: false, req }),
    );
    expect(findByID).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ collection: "customers", id: 70, overrideAccess: false, req }),
    );
    expect(update).not.toHaveBeenCalled();
  });

  it.each(ORDER_STATUSES)(
    "usa el estado guardado %s aunque el solicitante envíe otro",
    async (status) => {
      const { req, findByID } = request();
      req.data = { status: "estado inventado", phone: "+19999999999" };
      findByID
        .mockReset()
        .mockResolvedValueOnce({ ...savedOrder, status })
        .mockResolvedValueOnce({ phone: "+573001234567" });
      const body = await (await prepareStatusNotification(req)).json();
      expect(body.message).toContain(ORDER_STATUS_LABELS[status]);
      expect(body.phone).toBe("573001234567");
    },
  );

  it.each([null, "", "300123456", "abc", "+0001234567", "+1 555 123 4567", "+573001234567 ext 9"])(
    "conserva el estado si el teléfono no sirve: %s",
    async (phone) => {
      const { req, update } = request(admin, phone);
      const response = await prepareStatusNotification(req);
      expect(response.status).toBe(422);
      expect(await response.json()).not.toHaveProperty("url");
      expect(update).not.toHaveBeenCalled();
    },
  );

  it("exige un cambio de estado guardado antes de preparar el aviso", async () => {
    const { req, findByID } = request();
    findByID.mockReset().mockResolvedValueOnce({ ...savedOrder, statusHistory: [] });
    expect((await prepareStatusNotification(req)).status).toBe(409);
    expect(findByID).toHaveBeenCalledTimes(1);
  });

  it("maneja un pedido eliminado", async () => {
    const { req, findByID } = request();
    findByID.mockReset().mockResolvedValueOnce(null);
    expect((await prepareStatusNotification(req)).status).toBe(404);
  });

  it("maneja fallos sin exponer errores internos ni alterar el pedido", async () => {
    const { req, findByID, update } = request();
    findByID.mockReset().mockRejectedValueOnce(new Error("detalle privado"));
    const response = await prepareStatusNotification(req);
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("detalle privado");
    expect(update).not.toHaveBeenCalled();
  });

  it("rechaza ids inválidos antes de consultar", async () => {
    const { req, findByID } = request();
    req.routeParams = { id: "abc" };
    expect((await prepareStatusNotification(req)).status).toBe(400);
    expect(findByID).not.toHaveBeenCalled();
  });

  it("no adivina indicativos y limita el formato internacional", () => {
    expect(normalizeNotificationPhone(" +57 (300) 123-4567 ")).toBe("573001234567");
    // Números guardados antes de normalizar: se completa el +57.
    expect(normalizeNotificationPhone("300 123 4567")).toBe("573001234567");
    expect(normalizeNotificationPhone("573001234567")).toBe("573001234567");
    expect(normalizeNotificationPhone("+1234567890123456")).toBeNull();
    expect(normalizeNotificationPhone("+1")).toBeNull();
  });
});
