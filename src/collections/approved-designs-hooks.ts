import { type PostgresAdapter, sql } from "@payloadcms/db-postgres";
import { APIError, type CollectionBeforeValidateHook } from "payload";

/** Tope por cuenta para que un cliente no pueda llenar el almacenamiento. */
export const MAX_APPROVED_DESIGNS_PER_CUSTOMER = 20;
export const MAX_UNORDERED_APPROVED_DESIGNS = 2;

/**
 * Fija la propiedad en el servidor y aplica el tope por cliente. Se ejecuta en
 * la colección, así que cubre tanto la ruta de aprobación como el REST de Payload.
 *
 */
export const enforceApprovedDesignLimit: CollectionBeforeValidateHook = async ({
  data,
  operation,
  req,
}) => {
  if (operation !== "create" || !data) {
    return data;
  }

  // La propiedad se fija en el servidor: el cliente no puede aprobar en nombre
  // de otra cuenta enviando otro id.
  if (req.user?.collection !== "customers") {
    return data;
  }

  const customerId = req.user.id;
  const adapter = req.payload.db as unknown as PostgresAdapter;
  const transactionId = await req.transactionID;
  const transaction =
    transactionId == null ? undefined : adapter.sessions[String(transactionId)]?.db;
  if (!transaction)
    throw new APIError("No pudimos registrar la aprobación. Inténtalo de nuevo.", 503);
  await transaction.execute(sql`SELECT id FROM customers WHERE id = ${customerId} FOR UPDATE`);

  const { totalDocs } = await req.payload.count({
    collection: "approved-designs",
    overrideAccess: true,
    req,
    where: { customer: { equals: req.user.id } },
  });

  if (totalDocs >= MAX_APPROVED_DESIGNS_PER_CUSTOMER) {
    throw new APIError(
      "Alcanzaste el límite de diseños aprobados guardados. Descarga los que quieras conservar o contacta al administrador.",
      429,
    );
  }

  if (totalDocs >= MAX_UNORDERED_APPROVED_DESIGNS) {
    const { docs } = await req.payload.find({
      collection: "orders",
      depth: 0,
      limit: 0,
      pagination: false,
      overrideAccess: true,
      req,
      select: { design: true },
      where: { customer: { equals: customerId } },
    });
    const ordered = docs.flatMap(({ design }) => (typeof design === "number" ? [design] : []));
    const { totalDocs: unordered } = await req.payload.count({
      collection: "approved-designs",
      overrideAccess: true,
      req,
      where: {
        customer: { equals: customerId },
        ...(ordered.length ? { id: { not_in: ordered } } : {}),
      },
    });
    if (unordered >= MAX_UNORDERED_APPROVED_DESIGNS) {
      throw new APIError(
        "Ya tienes 2 diseños aprobados sin pedido. Solicita prendas desde Mis diseños aprobados antes de aprobar otro.",
        429,
      );
    }
  }

  return { ...data, customer: req.user.id };
};
