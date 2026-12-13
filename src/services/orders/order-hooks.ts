import { type PostgresAdapter, sql } from "@payloadcms/db-postgres";
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionBeforeValidateHook,
  PayloadRequest,
} from "payload";
import { APIError } from "payload";
import { hasAdminRole } from "@/access/roles";
import { revalidateCatalog } from "@/hooks/revalidate-catalog";
import { getMockupBase, getMockupBaseName, isMockupSize } from "@/lib/mockup-bases";
import { MAX_ACTIVE_ORDERS } from "@/lib/orders/limits";
import {
  calculateOrderTotal,
  getDesignPricing,
  isOrderQuantity,
  MAX_CATALOG_ORDER_QUANTITY,
  MAX_ORDER_QUANTITY,
} from "@/lib/orders/pricing";
import {
  canCustomerCancelOrder,
  canTransitionOrderStatus,
  isOrderStatus,
} from "@/lib/orders/status";
import { getStockKey, hasEnoughStock, shouldRestoreStockOnDelete } from "@/lib/orders/stock";
import { enforceCustomerOrderRateLimit } from "@/lib/rate-limit";
import { catalogOrderTransaction, reserveCatalogOrder } from "@/services/orders/catalog-order";
import { countActiveOrdersForCustomer } from "@/services/orders/customer-account";
import { generateOrderNumber } from "@/services/orders/order-number";

type Row = Record<string, unknown>;

const relationID = (value: unknown): number | null => {
  if (typeof value === "number") {
    return value;
  }

  if (value && typeof value === "object" && "id" in value) {
    const id = (value as { id?: unknown }).id;
    return typeof id === "number" ? id : null;
  }

  return null;
};

const IMMUTABLE_FIELDS = [
  "orderNumber",
  "customer",
  "design",
  "catalogProductId",
  "quantity",
  "garmentBase",
  "garmentLabel",
  "category",
  "colorLabel",
  "size",
  "unitPrice",
  "total",
  "source",
  "createdBy",
] as const;

const RELATION_FIELDS = new Set(["customer", "design", "createdBy"]);

const changedValue = (key: string, next: unknown, previous: unknown): boolean => {
  if (next === undefined) {
    return false;
  }

  if (RELATION_FIELDS.has(key)) {
    return relationID(next) !== relationID(previous);
  }

  if (typeof next === "number" || typeof previous === "number") {
    return Number(next) !== Number(previous);
  }

  return next !== previous;
};

const stockKeyFromDoc = (doc: Row): string => {
  const garmentBase = doc.garmentBase;
  const size = typeof doc.size === "string" ? doc.size : null;

  if (typeof garmentBase !== "string" || !isMockupSize(size)) {
    throw new APIError("El pedido no tiene una prenda o talla válida.", 500);
  }

  return getStockKey(garmentBase, size);
};

const findStock = async (req: PayloadRequest, key: string) => {
  const result = await req.payload.find({
    collection: "garment-stock",
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    req,
    where: { key: { equals: key } },
  });

  return result.docs[0] ?? null;
};

/**
 * Genera un número de seis cifras libre. `ponytail:` la comprobación y la
 * inserción no son atómicas; el índice único es la garantía final y, si dos
 * pedidos simultáneos chocan, el cliente puede reintentar.
 */
const generateUniqueOrderNumber = async (req: PayloadRequest): Promise<string> => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generateOrderNumber();
    const { totalDocs } = await req.payload.count({
      collection: "orders",
      overrideAccess: true,
      req,
      where: { orderNumber: { equals: candidate } },
    });

    if (totalDocs === 0) {
      return candidate;
    }
  }

  throw new APIError("No pudimos asignar un número de pedido. Inténtalo de nuevo.", 500);
};

const adjustStock = async (req: PayloadRequest, key: string, delta: number): Promise<void> => {
  const stock = await findStock(req, key);

  if (!stock) {
    throw new APIError(`No existe inventario para ${key}.`, 409);
  }

  const current = Number(stock.quantity ?? 0);
  const next = current + delta;

  if (!Number.isFinite(next) || next < 0) {
    throw new APIError("No hay stock suficiente para completar el pedido.", 409);
  }

  await req.payload.update({
    collection: "garment-stock",
    id: stock.id,
    data: { quantity: next },
    overrideAccess: true,
    req,
  });
};

type ClaimResult = { claimed: number; stocked: number };

/**
 * Reclama la devolución de stock de una cancelación y la aplica en una sola
 * sentencia dentro de la transacción de Payload. `ponytail:` la creación sigue
 * usando el ajuste no atómico; esta transición evita la doble devolución
 * concurrente, que sí podía inflar el inventario.
 */
const claimCancellationStock = async (
  req: PayloadRequest,
  orderId: number,
  stockKey: string,
): Promise<boolean> => {
  const adapter = req.payload.db as unknown as PostgresAdapter;
  const transactionID = req.transactionID != null ? await req.transactionID : undefined;
  const transaction =
    transactionID !== undefined ? adapter.sessions[String(transactionID)]?.db : undefined;
  const db = transaction ?? adapter.drizzle;

  const result = (await db.execute(sql`
    WITH claimed AS (
      UPDATE "orders"
      SET "stock_restored" = true
      WHERE "id" = ${orderId}
        AND "status" = 'cancelada'
        AND "stock_restored" = false
      RETURNING "quantity"
    ),
    stocked AS (
      UPDATE "garment_stock"
      SET "quantity" = "quantity" + (SELECT "quantity" FROM claimed)
      WHERE "key" = ${stockKey}
        AND EXISTS (SELECT 1 FROM claimed)
      RETURNING "id"
    )
    SELECT
      (SELECT count(*) FROM claimed)::int AS claimed,
      (SELECT count(*) FROM stocked)::int AS stocked
  `)) as unknown as { rows?: ClaimResult[] };

  const row = result.rows?.[0];

  if (!row || Number(row.claimed) === 0) {
    return false;
  }

  if (Number(row.stocked) === 0) {
    throw new APIError(`No existe inventario para ${stockKey}.`, 409);
  }

  return true;
};

/**
 * Completa el pedido en servidor: cliente, diseño, instantáneas, precio y
 * estado inicial. Un cliente no puede fijar el cliente ni el precio; un
 * administrador sí elige el cliente, pero el diseño debe ser suyo.
 */
export const setOrderData: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== "create" || !data) {
    return data;
  }

  const input = data as Row;
  const isAdminUser = hasAdminRole(req.user);
  const isCustomerUser = req.user?.collection === "customers";

  if (!isAdminUser && !isCustomerUser) {
    throw new APIError("Inicia sesión para crear un pedido.", 401);
  }

  const customerId = isAdminUser ? relationID(input.customer) : relationID(req.user);

  if (!customerId) {
    throw new APIError("Selecciona el cliente del pedido.", 400);
  }

  const quantity = Number(input.quantity ?? 1);

  const maxQuantity =
    input.catalogProductId != null ? MAX_CATALOG_ORDER_QUANTITY : MAX_ORDER_QUANTITY;
  if (!isOrderQuantity(quantity, maxQuantity)) {
    throw new APIError(`La cantidad debe ser un entero entre 1 y ${maxQuantity}.`, 400);
  }

  const activeOrders = await countActiveOrdersForCustomer(req.payload, customerId, req);

  if (activeOrders >= MAX_ACTIVE_ORDERS) {
    throw new APIError(
      `Ya tienes ${MAX_ACTIVE_ORDERS} pedidos en curso. Cancela o espera a que terminen antes de crear otro.`,
      409,
    );
  }

  if (!isAdminUser) {
    await enforceCustomerOrderRateLimit(req, customerId);
  }

  const common = {
    createdBy: isAdminUser ? relationID(req.user) : null,
    customer: customerId,
    orderNumber: await generateUniqueOrderNumber(req),
    quantity,
    source: isAdminUser ? "admin" : "customer",
    status: "pendiente",
    statusHistory: [],
    stockRestored: false,
  };

  if (input.catalogProductId != null) {
    const productId = input.catalogProductId;
    if (
      typeof productId !== "number" ||
      !Number.isSafeInteger(productId) ||
      productId < 1 ||
      input.design != null
    ) {
      throw new APIError("Selecciona una prenda válida del catálogo.", 400);
    }
    const catalog = await reserveCatalogOrder(req, productId, quantity);
    return {
      ...common,
      ...catalog,
      design: null,
      total: calculateOrderTotal(catalog.unitPrice, quantity),
    };
  }

  const designId = relationID(input.design);
  if (!designId) throw new APIError("Selecciona un diseño aprobado.", 400);
  const design = await req.payload.findByID({
    collection: "approved-designs",
    depth: 0,
    disableErrors: true,
    id: designId,
    overrideAccess: true,
    req,
  });
  if (!design || relationID(design.customer) !== customerId) {
    throw new APIError("Selecciona un diseño aprobado que pertenezca al cliente.", 400);
  }
  const size = design.size;
  if (!isMockupSize(size)) throw new APIError("El diseño no tiene una talla válida.", 400);
  const pricing = getDesignPricing(design.garment);
  if (!pricing) throw new APIError("La prenda del diseño no tiene un precio configurado.", 400);

  const stockKey = getStockKey(pricing.base.id, size);
  const stock = await findStock(req, stockKey);

  if (stock?.active !== true || !hasEnoughStock(stock?.quantity, quantity)) {
    throw new APIError("No hay stock suficiente para esa prenda y talla.", 409);
  }

  return {
    ...input,
    ...common,
    category: pricing.base.categoryLabel,
    colorLabel: pricing.base.colorLabel,
    design: designId,
    garmentBase: pricing.base.id,
    garmentLabel: getMockupBaseName(pricing.base),
    size,
    total: calculateOrderTotal(pricing.unitPrice, quantity),
    unitPrice: pricing.unitPrice,
  };
};

/**
 * Un pedido creado solo puede cambiar de estado. Cada transición se valida y
 * se agrega al historial con el administrador que la hizo.
 */
export const updateOrderStatus: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (operation !== "update" || !originalDoc || !data) {
    return data;
  }

  const input = data as Row;
  const previous = originalDoc as Row;
  const isCustomerCancellation = req.context?.customerCancellation === true;
  const safeInput = { ...input };
  // El stock_restored lo fija la transición atómica de cancelación, no el
  // formulario ni el hook; si se reescribiera aquí, una segunda petición
  // concurrente podría volver a habilitar la devolución de stock.
  delete safeInput.stockRestored;
  delete safeInput.cancellationReason;

  for (const key of IMMUTABLE_FIELDS) {
    if (changedValue(key, input[key], previous[key])) {
      throw new APIError("Solo se puede cambiar el estado del pedido.", 400);
    }
  }

  const db = await catalogOrderTransaction(req);
  const current = await db.execute(
    sql`SELECT status FROM orders WHERE id = ${originalDoc.id} FOR UPDATE`,
  );
  if (current.rows[0]?.status !== previous.status) {
    throw new APIError("El estado del pedido cambió. Actualiza la página para verlo.", 409);
  }

  if (safeInput.status === undefined || safeInput.status === previous.status) {
    return {
      ...safeInput,
      statusHistory: Array.isArray(previous.statusHistory) ? previous.statusHistory : [],
    };
  }

  if (isCustomerCancellation && safeInput.status !== "cancelada") {
    throw new APIError("El cliente solo puede cancelar su pedido.", 403);
  }

  if (isCustomerCancellation && !canCustomerCancelOrder(previous.status)) {
    throw new APIError(
      "Este pedido ya está en elaboración y no se puede cancelar desde la cuenta.",
      409,
    );
  }

  if (!isOrderStatus(safeInput.status) || !isOrderStatus(previous.status)) {
    throw new APIError("El estado del pedido no es válido.", 400);
  }

  if (!canTransitionOrderStatus(previous.status, safeInput.status)) {
    if (previous.status === "cancelada") {
      throw new APIError("Un pedido cancelado no puede cambiar de estado.", 409);
    }
    throw new APIError(`No se puede pasar de ${previous.status} a ${safeInput.status}.`, 400);
  }

  const reasonInput = isCustomerCancellation
    ? req.context?.cancellationJustification
    : input.cancellationReason;
  const justification = typeof reasonInput === "string" ? reasonInput.trim() : "";
  if (safeInput.status === "cancelada" && (!justification || justification.length > 500)) {
    throw new APIError("Escribe un motivo de cancelación de hasta 500 caracteres.", 400);
  }
  const history = Array.isArray(previous.statusHistory) ? previous.statusHistory : [];

  return {
    ...safeInput,
    statusHistory: [
      ...history,
      {
        changedAt: new Date().toISOString(),
        changedBy: isCustomerCancellation ? null : relationID(req.user),
        fromStatus: previous.status,
        note:
          safeInput.status === "cancelada"
            ? isCustomerCancellation
              ? `Cancelado por el cliente: ${justification}`
              : justification
            : undefined,
        toStatus: safeInput.status,
      },
    ],
  };
};

/**
 * Descuenta stock al crear y lo devuelve al cancelar. `ponytail:` la
 * comprobación y el descuento no son atómicos; en el prototipo dos pedidos
 * simultáneos podrían competir por la última unidad. Se resuelve con una
 * transacción/row lock cuando el volumen lo justifique.
 */
export const applyStockChange: CollectionAfterChangeHook = async ({
  doc,
  operation,
  previousDoc,
  req,
}) => {
  const order = doc as Row;

  if (typeof order.catalogProductId === "number") {
    if (
      operation === "update" &&
      order.status === "cancelada" &&
      (previousDoc as Row | undefined)?.status !== "cancelada"
    ) {
      const db = await catalogOrderTransaction(req);
      await db.execute(sql`
        WITH claimed AS (
          UPDATE orders SET stock_restored = true
          WHERE id = ${Number(order.id)} AND status = 'cancelada' AND stock_restored = false
          RETURNING quantity
        )
        UPDATE products SET catalog_stock = catalog_stock + (SELECT quantity FROM claimed)
        WHERE id = ${order.catalogProductId} AND catalog_stock IS NOT NULL AND EXISTS (SELECT 1 FROM claimed)
      `);
      revalidateCatalog();
    }
    return doc;
  }

  if (operation === "create") {
    await adjustStock(req, stockKeyFromDoc(order), -Number(order.quantity ?? 0));
    return doc;
  }

  const previousStatus = (previousDoc as Row | undefined)?.status;

  if (operation === "update" && previousStatus !== "cancelada" && order.status === "cancelada") {
    const restored = await claimCancellationStock(req, Number(order.id), stockKeyFromDoc(order));

    if (restored) {
      order.stockRestored = true;
    }
  }

  return doc;
};

/** Si se elimina un pedido no cancelado, devuelve sus unidades al stock. */
export const restoreStockOnDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  const order = doc as Row;

  if (shouldRestoreStockOnDelete(order.status, order.stockRestored)) {
    if (typeof order.catalogProductId === "number") {
      const db = await catalogOrderTransaction(req);
      await db.execute(sql`
        UPDATE products SET catalog_stock = catalog_stock + ${Number(order.quantity)}
        WHERE id = ${order.catalogProductId} AND catalog_stock IS NOT NULL
      `);
      revalidateCatalog();
    } else {
      await adjustStock(req, stockKeyFromDoc(order), Number(order.quantity ?? 0));
    }
  }

  return doc;
};

/** Normaliza la fila de inventario: clave, etiqueta, prenda y talla válidas. */
export const prepareStockRow: CollectionBeforeValidateHook = ({ data, originalDoc }) => {
  const merged = { ...(originalDoc ?? {}), ...(data ?? {}) } as Row;
  const baseId = typeof merged.baseId === "string" ? merged.baseId.trim() : "";
  const base = getMockupBase(baseId);

  if (!base) {
    throw new APIError("La prenda base no existe.", 400);
  }

  const size = typeof merged.size === "string" ? merged.size : null;

  if (!isMockupSize(size)) {
    throw new APIError("La talla debe ser S, M, L o XL.", 400);
  }

  return {
    ...merged,
    baseId: base.id,
    key: getStockKey(base.id, size),
    label: getMockupBaseName(base),
    size,
  };
};
