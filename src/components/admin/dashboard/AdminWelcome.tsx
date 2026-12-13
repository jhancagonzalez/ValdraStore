import Link from "next/link";
import type { ServerProps } from "payload";
import { hasAdminRole } from "@/access/roles";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/orders/status";
import "../admin-guide.css";

const ADMIN = "/admin/collections";
const ordersWith = (status: OrderStatus) =>
  `${ADMIN}/orders?where[status][equals]=${status}&sort=createdAt`;

const PENDING_STATUSES: { status: OrderStatus; hint: string }[] = [
  { status: "pendiente", hint: "Revisa el diseño y pásalos a producción." },
  { status: "en_produccion", hint: "Cuando estén terminados, márcalos como listos." },
  { status: "lista", hint: "Al entregarlos, márcalos como entregados." },
];

const SHORTCUTS = [
  { href: `${ADMIN}/orders`, title: "Pedidos", text: "Todos los pedidos, con búsqueda y filtros." },
  {
    href: `${ADMIN}/products`,
    title: "Prendas",
    text: "Catálogo: fotos, precios, tallas y stock.",
  },
  {
    href: `${ADMIN}/products/create`,
    title: "Nueva prenda",
    text: "Agrega una prenda al catálogo.",
  },
  {
    href: `${ADMIN}/designs`,
    title: "Diseños",
    text: "Estampados que se muestran en las prendas.",
  },
  {
    href: `${ADMIN}/categories`,
    title: "Categorías",
    text: "Grupos del catálogo: camisetas, hoodies…",
  },
  {
    href: `${ADMIN}/customers`,
    title: "Clientes",
    text: "Cuentas, teléfonos y pedidos de cada cliente.",
  },
];

/**
 * Portada del panel: qué pedidos esperan una acción, accesos a las tareas
 * frecuentes y la guía corta para atender un pedido.
 */
export const AdminWelcome = async ({ payload, user }: ServerProps) => {
  if (!hasAdminRole(user)) return null;

  const counts = await Promise.all(
    PENDING_STATUSES.map(({ status }) =>
      payload
        .count({
          collection: "orders",
          overrideAccess: true,
          where: { status: { equals: status } },
        })
        .then((result) => result.totalDocs)
        .catch(() => null),
    ),
  );

  return (
    <section className="valdra-guide valdra-welcome" aria-labelledby="valdra-welcome-title">
      <header className="valdra-welcome__head">
        <h2 id="valdra-welcome-title">Hola, ¿qué necesitas hacer hoy?</h2>
        <p>Empieza por los pedidos que esperan una acción. Cada tarjeta abre la lista filtrada.</p>
      </header>

      <ul className="valdra-welcome__stats">
        {PENDING_STATUSES.map(({ status, hint }, index) => (
          <li key={status}>
            <Link className="valdra-card valdra-card--stat" href={ordersWith(status)}>
              <span className="valdra-card__value">{counts[index] ?? "—"}</span>
              <span className="valdra-card__title">{ORDER_STATUS_LABELS[status]}</span>
              <span className="valdra-card__text">{hint}</span>
            </Link>
          </li>
        ))}
      </ul>

      <h3 className="valdra-guide__subtitle">Accesos rápidos</h3>
      <ul className="valdra-welcome__shortcuts">
        {SHORTCUTS.map((shortcut) => (
          <li key={shortcut.href}>
            <Link className="valdra-card" href={shortcut.href}>
              <span className="valdra-card__title">
                {shortcut.title} <span aria-hidden="true">→</span>
              </span>
              <span className="valdra-card__text">{shortcut.text}</span>
            </Link>
          </li>
        ))}
      </ul>

      <h3 className="valdra-guide__subtitle">Cómo atender un pedido</h3>
      <ol className="valdra-steps">
        <li>
          <strong>Revisa el pedido.</strong> Prenda, talla, color, cantidad y el diseño que aprobó
          el cliente.
        </li>
        <li>
          <strong>Prepara la producción.</strong> En «Archivos para producción» genera el arte
          limpio con IA y descarga el PNG.
        </li>
        <li>
          <strong>Actualiza el estado y guarda.</strong> Pendiente → En producción → Lista →
          Entregada.
        </li>
        <li>
          <strong>Avisa al cliente.</strong> Con el cambio guardado, prepara el aviso por WhatsApp,
          revísalo y envíalo desde el chat.
        </li>
      </ol>
    </section>
  );
};
