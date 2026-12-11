import type { PayloadHandler } from "payload";
import { hasAdminRole } from "@/access/roles";
import {
  buildStatusNotification,
  normalizeNotificationPhone,
} from "@/lib/orders/status-notification";

const respond = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/** Solo consulta datos persistidos. Preparar el aviso nunca modifica el pedido. */
export const prepareStatusNotification: PayloadHandler = async (req) => {
  if (!hasAdminRole(req.user))
    return respond({ error: "Acceso exclusivo para administradores." }, 403);
  const id = Number(req.routeParams?.id);
  if (!Number.isSafeInteger(id) || id <= 0) return respond({ error: "Pedido no válido." }, 400);

  try {
    const order = await req.payload.findByID({
      collection: "orders",
      id,
      depth: 0,
      disableErrors: true,
      overrideAccess: false,
      req,
      select: {
        customer: true,
        orderNumber: true,
        status: true,
        statusHistory: true,
        updatedAt: true,
      },
    });
    if (!order) return respond({ error: "Pedido no encontrado." }, 404);
    if (!order.statusHistory?.length) {
      return respond({ error: "Primero guarda un cambio de estado del pedido." }, 409);
    }
    const message = buildStatusNotification(order.orderNumber, order.status);
    if (!message) return respond({ error: "El pedido no tiene un número o estado válido." }, 409);
    const customerId = typeof order.customer === "object" ? order.customer.id : order.customer;
    const customer = await req.payload.findByID({
      collection: "customers",
      id: customerId,
      depth: 0,
      disableErrors: true,
      overrideAccess: false,
      req,
      select: { phone: true },
    });
    const phone = normalizeNotificationPhone(customer?.phone);
    if (!phone) {
      return respond(
        {
          error:
            "El cliente no tiene un teléfono internacional válido. Actualiza su teléfono con + e indicativo de país. El estado guardado se conserva.",
        },
        422,
      );
    }
    return respond({
      message,
      phone,
      updatedAt: order.updatedAt,
      url: `https://wa.me/${phone}?text=${encodeURIComponent(message)}`,
    });
  } catch {
    return respond(
      {
        error:
          "No se pudo preparar el aviso. Intenta de nuevo; esta acción no modifica el estado guardado.",
      },
      500,
    );
  }
};
