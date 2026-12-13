import type { Access, CollectionConfig } from "payload";
import { hasAdminRole, isAdmin } from "@/access/roles";
import { MAX_ORDER_QUANTITY, MIN_ORDER_QUANTITY } from "@/lib/orders/pricing";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  savedOrderStatus,
  selectableOrderStatuses,
} from "@/lib/orders/status";
import { downloadOrderDesignFile, generateOrderArtwork } from "@/services/orders/design-files";
import {
  applyStockChange,
  restoreStockOnDelete,
  setOrderData,
  updateOrderStatus,
} from "@/services/orders/order-hooks";
import { prepareStatusNotification } from "@/services/orders/status-notification";

/** Un cliente con sesión o un administrador pueden crear pedidos (D-03). */
const canCreateOrder: Access = ({ req }) => {
  if (!req.user) {
    return false;
  }

  return hasAdminRole(req.user) || (req.user as { collection?: string }).collection === "customers";
};

/** El cliente ve solo sus pedidos; el administrador ve todos. */
const isAdminOrOwner: Access = ({ req }) => {
  if (hasAdminRole(req.user)) {
    return true;
  }

  const userId = req.user?.id;

  if (userId === undefined || userId === null) {
    return false;
  }

  return { customer: { equals: userId } };
};

const statusOptions = ORDER_STATUSES.map((value) => ({
  label: ORDER_STATUS_LABELS[value],
  value,
}));

/**
 * Pedido de una prenda personalizada (HU-18 a HU-25). No usa el checkout ni
 * los pagos del plugin: guarda la prenda, talla, color, diseño, cantidad,
 * precio y estado, con historial de estados y control de stock.
 */
export const Orders: CollectionConfig = {
  slug: "orders",
  access: {
    create: canCreateOrder,
    delete: isAdmin,
    read: isAdminOrOwner,
    update: isAdmin,
  },
  admin: {
    defaultColumns: ["orderNumber", "customer", "status", "quantity", "total", "createdAt"],
    description:
      "Pedidos de catálogo y prendas personalizadas. Busca por número, prenda, talla o color y filtra por estado desde «Filtros».",
    group: "Pedidos",
    listSearchableFields: ["orderNumber", "garmentLabel", "garmentBase", "colorLabel", "size"],
    useAsTitle: "orderNumber",
  },
  defaultSort: "-createdAt",
  endpoints: [
    { path: "/:id/status-notification", method: "get", handler: prepareStatusNotification },
    { path: "/:id/design-files/:kind", method: "get", handler: downloadOrderDesignFile },
    { path: "/:id/design-files/artwork", method: "post", handler: generateOrderArtwork },
  ],
  fields: [
    {
      // Guía al inicio del pedido: estado actual y qué hacer después.
      name: "orderGuide",
      type: "ui",
      admin: {
        components: { Field: "@/components/admin/orders/OrderGuide#OrderGuide" },
      },
    },
    {
      name: "orderNumber",
      type: "text",
      admin: {
        description:
          "Se genera al crear el pedido. El cliente lo usa para consultar el estado en Mi cuenta.",
        position: "sidebar",
        readOnly: true,
      },
      label: "Número de pedido",
      unique: true,
    },
    {
      name: "customer",
      type: "relationship",
      admin: {
        description:
          "El cliente se toma de la sesión. Un administrador puede seleccionarlo al crear el pedido.",
        position: "sidebar",
      },
      index: true,
      label: "Cliente",
      relationTo: "customers",
      required: true,
    },
    {
      name: "design",
      type: "relationship",
      admin: {
        description: "Diseño aprobado que se va a producir. Debe pertenecer al cliente.",
      },
      index: true,
      label: "Diseño aprobado",
      relationTo: "approved-designs",
    },
    {
      name: "catalogProductId",
      type: "number",
      label: "ID de prenda del catálogo",
      admin: { readOnly: true, condition: (data) => Boolean(data.catalogProductId) },
    },
    {
      name: "approvedDesignPreview",
      type: "ui",
      admin: {
        components: {
          Field: "@/components/admin/designs/ApprovedDesignPreview#ApprovedDesignPreview",
        },
      },
    },
    {
      name: "quantity",
      type: "number",
      admin: {
        description: `Cantidad de unidades entre ${MIN_ORDER_QUANTITY} y ${MAX_ORDER_QUANTITY}. Descuenta stock.`,
      },
      defaultValue: 1,
      label: "Cantidad",
      max: MAX_ORDER_QUANTITY,
      min: MIN_ORDER_QUANTITY,
      required: true,
    },
    // Los campos calculados se completan en `setOrderData`. No se marcan
    // `required` porque la validación del panel los bloquearía vacíos antes
    // de enviar; el hook y las columnas NOT NULL siguen garantizando el dato.
    {
      name: "garmentBase",
      type: "text",
      admin: { readOnly: true },
      label: "Prenda base",
    },
    {
      name: "garmentLabel",
      type: "text",
      admin: { readOnly: true },
      label: "Prenda",
    },
    {
      name: "category",
      type: "text",
      admin: { readOnly: true },
      label: "Categoría",
    },
    {
      name: "colorLabel",
      type: "text",
      admin: { readOnly: true },
      label: "Color",
    },
    {
      name: "size",
      type: "text",
      admin: { readOnly: true },
      label: "Talla",
    },
    {
      name: "unitPrice",
      type: "number",
      admin: { readOnly: true },
      label: "Precio unitario",
      min: 0,
    },
    {
      name: "total",
      type: "number",
      admin: { readOnly: true },
      label: "Total",
      min: 0,
    },
    {
      name: "status",
      type: "select",
      admin: {
        description: "Solo el administrador puede cambiarlo.",
        position: "sidebar",
      },
      defaultValue: "pendiente",
      // Solo el estado guardado y los siguientes válidos; el hook del servidor
      // vuelve a validar la transición al guardar.
      filterOptions: ({ data, options }) => {
        const allowed: string[] = data?.id
          ? selectableOrderStatuses(savedOrderStatus(data.statusHistory))
          : ["pendiente"];
        return options.filter((option) =>
          allowed.includes(typeof option === "string" ? option : option.value),
        );
      },
      index: true,
      label: "Estado",
      options: statusOptions,
      required: true,
    },
    {
      name: "statusNotification",
      type: "ui",
      admin: {
        position: "sidebar",
        components: {
          Field: "@/components/admin/orders/StatusNotificationField#StatusNotificationField",
        },
      },
    },
    {
      name: "cancellationReason",
      type: "textarea",
      virtual: true,
      maxLength: 500,
      label: "Motivo de cancelación",
      access: {
        create: () => false,
        read: ({ req }) => hasAdminRole(req.user),
        update: ({ req }) => hasAdminRole(req.user),
      },
      admin: {
        condition: (data) => data.status === "cancelada",
        description: "Obligatorio al cancelar. El cliente verá este mensaje en Mis pedidos.",
        position: "sidebar",
      },
    },
    {
      name: "source",
      type: "select",
      admin: {
        position: "sidebar",
        readOnly: true,
      },
      label: "Origen",
      options: [
        { label: "Cliente", value: "customer" },
        { label: "Administrador", value: "admin" },
      ],
    },
    {
      name: "createdBy",
      type: "relationship",
      admin: {
        position: "sidebar",
        readOnly: true,
      },
      label: "Creado por",
      relationTo: "admins",
    },
    {
      name: "stockRestored",
      type: "checkbox",
      admin: { hidden: true },
      defaultValue: false,
      label: "Stock devuelto",
    },
    {
      name: "statusHistory",
      type: "array",
      access: {
        read: ({ req }) => hasAdminRole(req.user),
      },
      admin: {
        initCollapsed: true,
        readOnly: true,
      },
      fields: [
        {
          name: "fromStatus",
          type: "select",
          label: "Estado anterior",
          options: statusOptions,
          required: true,
        },
        {
          name: "toStatus",
          type: "select",
          label: "Estado nuevo",
          options: statusOptions,
          required: true,
        },
        {
          name: "changedAt",
          type: "date",
          admin: {
            date: { pickerAppearance: "dayAndTime" },
            readOnly: true,
          },
          label: "Fecha del cambio",
          required: true,
        },
        {
          name: "changedBy",
          type: "relationship",
          admin: { readOnly: true },
          label: "Cambiado por",
          relationTo: "admins",
        },
        {
          name: "note",
          type: "textarea",
          admin: { readOnly: true },
          label: "Nota",
        },
      ],
      labels: {
        plural: "Cambios de estado",
        singular: "Cambio de estado",
      },
    },
  ],
  hooks: {
    afterChange: [applyStockChange],
    afterDelete: [restoreStockOnDelete],
    beforeChange: [updateOrderStatus],
    beforeValidate: [setOrderData],
  },
  labels: {
    plural: "Pedidos",
    singular: "Pedido",
  },
};
