import { type PostgresAdapter, sql } from "@payloadcms/db-postgres";
import { APIError, type PayloadRequest } from "payload";
import { visibleCategoryOf } from "@/lib/categories";
import { hasVisibleDesigns } from "@/lib/design-visibility";

export async function catalogOrderTransaction(req: PayloadRequest) {
  const adapter = req.payload.db as unknown as PostgresAdapter;
  const id = await req.transactionID;
  const db = id == null ? undefined : adapter.sessions[String(id)]?.db;
  if (!db) throw new APIError("No pudimos actualizar el inventario del catálogo.", 503);
  return db;
}

export async function reserveCatalogOrder(req: PayloadRequest, id: number, quantity: number) {
  const db = await catalogOrderTransaction(req);
  const locked = await db.execute(sql`SELECT id FROM products WHERE id = ${id} FOR UPDATE`);
  if (!locked.rows.length) throw new APIError("La prenda ya no está disponible.", 404);
  const product = await req.payload.findByID({
    collection: "products",
    id,
    depth: 2,
    overrideAccess: false,
    disableErrors: true,
    req,
  });
  const category = product && visibleCategoryOf(product);
  if (product?._status !== "published" || !category || !hasVisibleDesigns(product)) {
    throw new APIError("La prenda ya no está disponible.", 404);
  }
  const variantId = req.context.catalogVariantId;
  const variants = await req.payload.find({
    collection: "variants",
    depth: 2,
    limit: 1,
    overrideAccess: false,
    req,
    where: {
      product: { equals: id },
      _status: { equals: "published" },
      ...(typeof variantId === "number" ? { id: { equals: variantId } } : {}),
    },
  });
  const variant = variants.docs[0];
  if ((variant && variantId == null) || (!variant && variantId != null)) {
    throw new APIError("Selecciona una variante disponible.", 400);
  }
  const labels = new Map(
    (variant?.options ?? []).flatMap((option) =>
      typeof option === "object" &&
      option &&
      typeof option.variantType === "object" &&
      option.variantType
        ? [[option.variantType.label.toLowerCase(), option.label] as const]
        : [],
    ),
  );
  const unitPrice = variant?.priceInCOPEnabled ? variant.priceInCOP : product.priceInCOP;
  if (typeof unitPrice !== "number" || !Number.isSafeInteger(unitPrice) || unitPrice <= 0) {
    throw new APIError("La prenda no tiene un precio disponible.", 409);
  }
  if (
    req.context.catalogQuotedPrice !== undefined &&
    req.context.catalogQuotedPrice !== unitPrice
  ) {
    throw new APIError("El precio cambió. Actualiza la página antes de solicitar la prenda.", 409);
  }
  const limited = product.catalogStock != null;
  if (limited) {
    const reservation = await db.execute(sql`
      UPDATE products SET catalog_stock = catalog_stock - ${quantity}
      WHERE id = ${id} AND catalog_stock >= ${quantity}
      RETURNING id
    `);
    if (!reservation.rows.length)
      throw new APIError("No hay stock suficiente para esta prenda.", 409);
  }
  return {
    catalogProductId: id,
    category: category.name,
    colorLabel: labels.get("color") ?? "No especificado",
    garmentBase: `catalog:${id}`,
    garmentLabel: product.title,
    size: labels.get("talla") ?? labels.get("size") ?? "Única",
    stockRestored: !limited,
    unitPrice,
  };
}
