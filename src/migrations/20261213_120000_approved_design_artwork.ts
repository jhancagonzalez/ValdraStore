import { type MigrateDownArgs, type MigrateUpArgs, sql } from "@payloadcms/db-postgres";

/**
 * Arte limpio para producción del diseño aprobado (opción «IA al aprobar»,
 * 2026-12-13). Solo agrega una columna opcional a una tabla existente: no crea
 * tablas, así que los privilegios revocados de la Data API y RLS se conservan.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE approved_designs ADD COLUMN artwork varchar;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE approved_designs DROP COLUMN artwork;
  `);
}
