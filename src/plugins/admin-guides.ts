import type { Config, Plugin } from "payload";
import { ADMIN_GUIDES } from "@/lib/admin-guides";

/**
 * Agrega «Leer instrucciones» al inicio de cada sección del panel que tenga
 * guía, incluidas las del plugin de ecommerce. Es un campo `ui`: no crea
 * columnas ni migraciones. Va al final de `plugins` para ver todas las
 * colecciones.
 */
export const adminGuidesPlugin: Plugin = (config: Config): Config => ({
  ...config,
  collections: (config.collections ?? []).map((collection) =>
    ADMIN_GUIDES[collection.slug]
      ? {
          ...collection,
          fields: [
            {
              name: "adminGuide",
              type: "ui",
              admin: {
                components: {
                  Field: "@/components/admin/guide/CollectionGuide#CollectionGuide",
                },
              },
            },
            ...collection.fields,
          ],
        }
      : collection,
  ),
});
