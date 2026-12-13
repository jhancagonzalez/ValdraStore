import { type PostgresAdapter, sql } from "@payloadcms/db-postgres";
import { APIError, type CollectionConfig } from "payload";
import {
  canAccessAdminPanel,
  hasAdminRole,
  isAdmin,
  isAdminField,
  isAdminOrSelf,
} from "@/access/roles";
import { enforcePasswordPolicy } from "@/hooks/enforce-password-policy";
import { requireCustomerLastName } from "@/hooks/require-customer-last-name";
import { validateResetPassword } from "@/hooks/validate-reset-password";
import { CONTACT_EMAIL } from "@/lib/contact";
import { COLOMBIAN_PHONE_ERROR, formatColombianPhone, isColombianPhone } from "@/lib/phone";
import { enforceOperationRateLimit } from "@/lib/rate-limit";
import { isEmailChange } from "@/services/customers/profile";
import { passwordResetEmailHtml } from "@/services/email/templates";
import { countActiveOrdersForCustomer } from "@/services/orders/customer-account";

const RESET_TOKEN_LIFETIME_MS = 60 * 60 * 1000;

/**
 * Customer accounts; public self-registration with server-assigned role (HU-01).
 * A customer reads and updates only their own document (HU-04).
 */
export const Customers: CollectionConfig = {
  slug: "customers",
  auth: {
    cookies: {
      sameSite: "Lax",
      secure: process.env.NODE_ENV === "production",
    },
    forgotPassword: {
      expiration: RESET_TOKEN_LIFETIME_MS,
      minRequestInterval: 60_000,
      generateEmailHTML: (args) =>
        passwordResetEmailHtml({
          name: args?.user?.name,
          token: args?.token ?? "",
        }),
      generateEmailSubject: () => "Restablece tu contraseña — Valdra Store",
    },
  },
  admin: {
    defaultColumns: ["name", "lastName", "email", "phone", "createdAt"],
    description:
      "Cuentas de cliente. Busca por nombre, apellido, correo o teléfono y abre una cuenta para ver sus pedidos.",
    group: "Cuentas",
    listSearchableFields: ["name", "lastName", "email", "phone"],
    useAsTitle: "email",
  },
  access: {
    admin: canAccessAdminPanel,
    create: () => true,
    delete: isAdmin,
    read: isAdminOrSelf,
    update: isAdminOrSelf,
  },
  fields: [
    {
      name: "name",
      type: "text",
      label: "Nombres",
      required: true,
      minLength: 2,
      maxLength: 80,
    },
    {
      name: "lastName",
      type: "text",
      label: "Apellidos",
      minLength: 2,
      maxLength: 80,
    },
    {
      name: "phone",
      type: "text",
      label: "Teléfono",
      admin: {
        description:
          "Opcional. Número de Colombia de 10 dígitos; el +57 se agrega automáticamente.",
      },
      hooks: {
        // Guarda siempre el formato +57 XXX XXX XXXX, también desde el panel.
        beforeChange: [
          ({ value }) =>
            typeof value === "string" && value.trim()
              ? (formatColombianPhone(value) ?? value)
              : (value ?? null),
        ],
      },
      validate: (value: string | null | undefined) => {
        if (!value?.trim()) {
          return true;
        }

        return isColombianPhone(value) || COLOMBIAN_PHONE_ERROR;
      },
    },
    {
      name: "role",
      type: "select",
      defaultValue: "customer",
      options: [{ label: "Cliente", value: "customer" }],
      access: {
        create: isAdminField,
        update: isAdminField,
      },
      admin: {
        readOnly: true,
      },
    },
    // El detalle del cliente en el panel muestra sus pedidos (HU-24). Es un
    // campo virtual: no crea columna ni migración. Solo el administrador lo lee,
    // así el cliente sigue sin recibir pedidos ajenos por la API de su cuenta.
    {
      name: "orders",
      type: "join",
      access: {
        read: ({ req }) => hasAdminRole(req.user),
      },
      admin: {
        defaultColumns: ["orderNumber", "status", "quantity", "total", "createdAt"],
        description: "Pedidos creados por este cliente, del más reciente al más antiguo.",
      },
      collection: "orders",
      label: "Pedidos del cliente",
      on: "customer",
    },
  ],
  hooks: {
    beforeOperation: [validateResetPassword, enforceOperationRateLimit],
    beforeValidate: [enforcePasswordPolicy, requireCustomerLastName],
    beforeDelete: [
      async ({ id, req }) => {
        // Un cliente con un pedido en curso no puede eliminar su cuenta: debe
        // cancelarlo primero. Un administrador puede resolver el caso manual.
        if (!hasAdminRole(req.user)) {
          // Bloquea la fila del cliente dentro de la transacción para que un
          // pedido no pueda crearse entre el conteo y el borrado.
          const adapter = req.payload.db as unknown as PostgresAdapter;
          const transactionID = req.transactionID != null ? await req.transactionID : undefined;
          const transaction =
            transactionID !== undefined ? adapter.sessions[String(transactionID)]?.db : undefined;
          const db = transaction ?? adapter.drizzle;

          await db.execute(sql`
            SELECT "id" FROM "customers" WHERE "id" = ${Number(id)} FOR UPDATE
          `);

          const activeOrders = await countActiveOrdersForCustomer(req.payload, Number(id), req);

          if (activeOrders > 0) {
            throw new APIError(
              `La cuenta tiene un pedido en curso. Cancélalo antes de eliminarla o escribe a ${CONTACT_EMAIL} explicando la situación.`,
              409,
            );
          }
        }

        // HU-17/HU-18: los pedidos y los diseños aprobados son datos personales
        // del cliente. Se eliminan los pedidos primero (sus hooks devuelven el
        // stock) y después los diseños, porque la relación del pedido los exige.
        await req.payload.delete({
          collection: "orders",
          overrideAccess: true,
          req,
          where: { customer: { equals: id } },
        });

        await req.payload.delete({
          collection: "approved-designs",
          overrideAccess: true,
          req,
          where: { customer: { equals: id } },
        });
      },
    ],
    beforeChange: [
      ({ data, operation, originalDoc, req }) => {
        // A stolen session must not be able to replace the password through a
        // direct REST PATCH (security audit M-03). The reset flow bypasses this
        // hook, so password recovery keeps working.
        if (
          operation === "update" &&
          typeof data.password === "string" &&
          !hasAdminRole(req.user) &&
          req.context?.passwordChangeVerified !== true
        ) {
          throw new APIError("Para cambiar la contraseña usa la recuperación de contraseña.", 400);
        }

        const nextEmail = typeof data.email === "string" ? data.email : undefined;
        const previousEmail =
          originalDoc && typeof originalDoc === "object" && "email" in originalDoc
            ? (originalDoc as { email?: unknown }).email
            : undefined;

        // The email is the login identifier: changing it requires the current
        // password, which only the profile server action verifies. The flag
        // travels in the server-side request context, so a direct REST call
        // cannot set it. Administrators keep editing freely from the panel.
        if (
          nextEmail &&
          typeof previousEmail === "string" &&
          isEmailChange(previousEmail, nextEmail) &&
          !hasAdminRole(req.user) &&
          req.context?.emailChangeVerified !== true
        ) {
          throw new APIError(
            "Para cambiar el correo electrónico confirma tu contraseña actual desde Mi cuenta.",
            400,
          );
        }

        return {
          ...data,
          role: "customer",
        };
      },
    ],
  },
  labels: {
    plural: "Clientes",
    singular: "Cliente",
  },
};
