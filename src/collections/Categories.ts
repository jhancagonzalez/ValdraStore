import type { Access, CollectionBeforeValidateHook, CollectionConfig } from "payload";
import { APIError } from "payload";
import { hasAdminRole, isAdmin } from "../access/roles";
import { revalidateCatalog } from "../hooks/revalidate-catalog";
import { slugifyCategory } from "../lib/categories";

/** Administrators read every category; everyone else only the active ones. */
export const readActiveCategories: Access = ({ req }) =>
  hasAdminRole(req.user) ? true : { active: { equals: true } };

/** Fills the URL identifier from the name the first time, and keeps it normalized. */
export const fillCategorySlug: CollectionBeforeValidateHook = ({ data }) => {
  if (!data) {
    return data;
  }
  const source =
    typeof data.slug === "string" && data.slug.trim()
      ? data.slug
      : typeof data.name === "string"
        ? data.name
        : "";
  return source ? { ...data, slug: slugifyCategory(source) } : data;
};

/**
 * Categorías del catálogo (HU-22, decisión D-09).
 *
 * El administrador puede eliminar categorías sin prendas asociadas.
 */
export const Categories: CollectionConfig = {
  slug: "categories",
  access: {
    create: isAdmin,
    delete: isAdmin,
    read: readActiveCategories,
    update: isAdmin,
  },
  admin: {
    defaultColumns: ["name", "slug", "active", "updatedAt"],
    description:
      "Categorías de las prendas. Una categoría deshabilitada deja de mostrarse en el catálogo, junto con sus prendas.",
    group: "Catálogo",
    useAsTitle: "name",
  },
  defaultSort: "name",
  fields: [
    {
      name: "name",
      type: "text",
      label: "Nombre",
      maxLength: 60,
      required: true,
      unique: true,
    },
    {
      name: "slug",
      type: "text",
      label: "Identificador en la URL",
      index: true,
      maxLength: 60,
      required: true,
      unique: true,
      admin: {
        description:
          "Se usa en el enlace del catálogo (`/catalogo?category=…`). Si lo dejas vacío se genera a partir del nombre.",
      },
    },
    {
      name: "active",
      type: "checkbox",
      label: "Visible para clientes",
      defaultValue: true,
      index: true,
      admin: {
        description:
          "Desmárcalo para deshabilitar la categoría sin borrarla. Sus prendas dejan de mostrarse en el catálogo.",
        position: "sidebar",
      },
    },
  ],
  hooks: {
    afterChange: [() => revalidateCatalog()],
    afterDelete: [() => revalidateCatalog()],
    beforeDelete: [
      async ({ id, req }) => {
        const where = { category: { equals: id } };
        const { totalDocs } = await req.payload.count({
          collection: "products",
          where,
          overrideAccess: true,
          req,
        });
        const draft =
          totalDocs === 0
            ? await req.payload.find({
                collection: "products",
                depth: 0,
                draft: true,
                limit: 1,
                overrideAccess: true,
                req,
                select: { title: true },
                where,
              })
            : null;
        if (totalDocs || draft?.docs.length) {
          throw new APIError("Reasigna las prendas de esta categoría antes de eliminarla.", 409);
        }
      },
    ],
    beforeValidate: [fillCategorySlug],
  },
  labels: {
    plural: "Categorías",
    singular: "Categoría",
  },
};
