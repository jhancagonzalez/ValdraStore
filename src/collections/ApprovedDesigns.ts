import type { Access, CollectionConfig } from "payload";
import { APIError } from "payload";
import { hasAdminRole } from "@/access/roles";
import { enforceApprovedDesignLimit } from "./approved-designs-hooks";

/** Solo un cliente con sesión puede registrar una aprobación (HU-17). */
const isCustomerSession: Access = ({ req }) => req.user?.collection === "customers";

const ownerOnly: Access = ({ req }) =>
  req.user?.collection === "customers" ? { customer: { equals: req.user.id } } : false;

const orderedDesignsForAdmin: Access = async ({ req, id }) => {
  if (!hasAdminRole(req.user)) return false;
  const { docs } = await req.payload.find({
    collection: "orders",
    depth: 0,
    limit: id != null ? 1 : 0,
    pagination: false,
    overrideAccess: false,
    req,
    select: { design: true },
    where: { design: id != null ? { equals: id } : { exists: true } },
  });
  const ids = [
    ...new Set(docs.flatMap(({ design }) => (typeof design === "number" ? [design] : []))),
  ];
  return ids.length > 0 ? { id: { in: ids } } : { id: { equals: 0 } };
};

/** Diseño final aprobado por el cliente (HU-17). */
export const ApprovedDesigns: CollectionConfig = {
  slug: "approved-designs",
  access: {
    create: isCustomerSession,
    delete: ownerOnly,
    read: (args) => (hasAdminRole(args.req.user) ? orderedDesignsForAdmin(args) : ownerOnly(args)),
    update: orderedDesignsForAdmin,
  },
  admin: {
    defaultColumns: ["garmentLabel", "colorLabel", "size", "customer", "approvedAt"],
    group: "Personalización",
    useAsTitle: "garmentLabel",
  },
  fields: [
    {
      name: "customer",
      type: "relationship",
      index: true,
      label: "Cliente",
      relationTo: "customers",
      required: true,
    },
    {
      name: "garment",
      type: "text",
      index: true,
      label: "Prenda base",
      required: true,
    },
    {
      name: "garmentLabel",
      type: "text",
      label: "Prenda",
      required: true,
    },
    {
      name: "colorLabel",
      type: "text",
      label: "Color",
      required: true,
    },
    {
      name: "size",
      type: "text",
      label: "Talla",
      required: true,
    },
    {
      name: "idea",
      type: "textarea",
      label: "Idea aprobada",
      required: true,
    },
    {
      name: "image",
      type: "textarea",
      admin: {
        components: {
          Field: "@/components/admin/designs/ApprovedDesignPreview#ApprovedDesignPreview",
        },
      },
      label: "Diseño aprobado",
      maxLength: 3_000_000,
      required: true,
    },
    {
      // Arte limpio para producción, generado con IA después de aprobar (acta del
      // Sprint 3). Vacío mientras se genera o si falló; el panel ofrece generarlo.
      name: "artwork",
      type: "textarea",
      access: {
        create: () => false,
        read: ({ req }) => hasAdminRole(req.user),
        update: () => false,
      },
      admin: { hidden: true },
      label: "Arte limpio para producción",
      maxLength: 4_000_000,
    },
    {
      name: "approvedAt",
      type: "date",
      label: "Fecha de aprobación",
      required: true,
    },
    {
      name: "orderReference",
      type: "text",
      admin: {
        description:
          "Punto de extensión para el pedido del Sprint 3. Sin historias de pedidos no se completa.",
      },
      label: "Referencia de pedido",
    },
  ],
  hooks: {
    beforeValidate: [enforceApprovedDesignLimit],
    beforeDelete: [
      async ({ id, req }) => {
        if (req.user?.collection !== "customers") return;
        const { totalDocs } = await req.payload.count({
          collection: "orders",
          overrideAccess: true,
          req,
          where: { design: { equals: id } },
        });
        if (totalDocs)
          throw new APIError("Este diseño ya tiene un pedido y no se puede eliminar.", 409);
      },
    ],
  },
  labels: {
    plural: "Diseños aprobados",
    singular: "Diseño aprobado",
  },
};
