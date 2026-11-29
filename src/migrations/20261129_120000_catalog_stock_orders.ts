import { type MigrateDownArgs, type MigrateUpArgs, sql } from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE products ADD COLUMN catalog_stock numeric
      CHECK (catalog_stock >= 0 AND catalog_stock = trunc(catalog_stock));
    ALTER TABLE _products_v ADD COLUMN version_catalog_stock numeric;
    ALTER TABLE orders ADD COLUMN catalog_product_id numeric;
    ALTER TABLE orders ALTER COLUMN design_id DROP NOT NULL;
    ALTER TABLE orders ADD CONSTRAINT orders_design_or_catalog_check
      CHECK ((design_id IS NOT NULL) <> (catalog_product_id IS NOT NULL));
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE orders DROP CONSTRAINT orders_design_or_catalog_check;
    ALTER TABLE orders ALTER COLUMN design_id SET NOT NULL;
    ALTER TABLE orders DROP COLUMN catalog_product_id;
    ALTER TABLE _products_v DROP COLUMN version_catalog_stock;
    ALTER TABLE products DROP COLUMN catalog_stock;
  `);
}
