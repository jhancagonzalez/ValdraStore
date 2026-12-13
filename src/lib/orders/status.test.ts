import { describe, expect, it } from "vitest";
import {
  canCustomerCancelOrder,
  canTransitionOrderStatus,
  isOrderInProgress,
  isOrderStatus,
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  savedOrderStatus,
  selectableOrderStatuses,
} from "./status";

describe("order status", () => {
  it("reconoce los cinco estados", () => {
    expect(ORDER_STATUSES).toHaveLength(5);

    for (const status of ORDER_STATUSES) {
      expect(isOrderStatus(status)).toBe(true);
    }

    expect(isOrderStatus("entregado")).toBe(false);
    expect(isOrderStatus(null)).toBe(false);
  });

  it("permite avanzar en la producción", () => {
    expect(canTransitionOrderStatus("pendiente", "en_produccion")).toBe(true);
    expect(canTransitionOrderStatus("en_produccion", "lista")).toBe(true);
    expect(canTransitionOrderStatus("lista", "entregada")).toBe(true);
  });

  it("no permite retroceder ni reabrir un pedido", () => {
    expect(canTransitionOrderStatus("lista", "en_produccion")).toBe(false);
    expect(canTransitionOrderStatus("entregada", "lista")).toBe(false);
    expect(canTransitionOrderStatus("cancelada", "pendiente")).toBe(false);
  });

  it("permite cancelar antes de entregar", () => {
    expect(canTransitionOrderStatus("pendiente", "cancelada")).toBe(true);
    expect(canTransitionOrderStatus("en_produccion", "cancelada")).toBe(true);
    expect(canTransitionOrderStatus("lista", "cancelada")).toBe(false);
  });

  it("el cliente solo cancela pedidos pendientes", () => {
    expect(canCustomerCancelOrder("pendiente")).toBe(true);
    for (const status of ["en_produccion", "lista", "entregada", "cancelada", "otro", null]) {
      expect(canCustomerCancelOrder(status)).toBe(false);
    }
  });

  it("tiene etiquetas para la interfaz", () => {
    for (const status of ORDER_STATUSES) {
      expect(ORDER_STATUS_LABELS[status].length).toBeGreaterThan(0);
    }
  });

  it("considera en curso los pedidos no entregados ni cancelados", () => {
    expect(isOrderInProgress("pendiente")).toBe(true);
    expect(isOrderInProgress("en_produccion")).toBe(true);
    expect(isOrderInProgress("lista")).toBe(true);
    expect(isOrderInProgress("entregada")).toBe(false);
    expect(isOrderInProgress("cancelada")).toBe(false);
    expect(isOrderInProgress("desconocido")).toBe(false);
  });

  it("toma el estado guardado de la última transición del historial", () => {
    expect(savedOrderStatus(undefined)).toBe("pendiente");
    expect(savedOrderStatus([])).toBe("pendiente");
    expect(savedOrderStatus([{ toStatus: "en_produccion" }, { toStatus: "lista" }])).toBe("lista");
  });

  it("el panel ofrece el estado guardado y los siguientes, nunca uno anterior", () => {
    expect(selectableOrderStatuses("pendiente")).toEqual([
      "pendiente",
      "en_produccion",
      "cancelada",
    ]);
    expect(selectableOrderStatuses("en_produccion")).toEqual([
      "en_produccion",
      "lista",
      "cancelada",
    ]);
    expect(selectableOrderStatuses("lista")).toEqual(["lista", "entregada"]);
    expect(selectableOrderStatuses("entregada")).toEqual(["entregada"]);
  });
});
