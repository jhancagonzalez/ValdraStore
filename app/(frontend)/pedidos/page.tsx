import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionCustomer } from "@/lib/auth";
import { CONTACT_EMAIL, CONTACT_EMAIL_HREF } from "@/lib/contact";
import { formatCop } from "@/lib/format";
import { isOrderNumber } from "@/lib/orders/order-number";
import { canTransitionOrderStatus, isOrderStatus, type OrderStatus } from "@/lib/orders/status";
import { getPayloadClient } from "@/lib/payload";
import { buildWhatsAppOrderMessage, getWhatsAppNumber } from "@/lib/whatsapp";
import type { Order } from "../../../payload-types";
import { CancelOrderButton } from "./cancel-order-button";
import { OrderProgress, OrderStatusBadge } from "./order-status";
import { WhatsAppShare } from "./whatsapp-share";

export const metadata: Metadata = { title: "Pedidos" };

const dateFormatter = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" });

const formatOrderDate = (value: string): string => dateFormatter.format(new Date(value));

const formatQuantity = (quantity: number): string =>
  `${quantity} ${quantity === 1 ? "unidad" : "unidades"}`;

const formatTotal = (total: Order["total"]): string => formatCop(total) ?? "—";

const garmentSummary = (order: Order): string => {
  const parts = [order.garmentLabel ?? "Prenda personalizada"];

  if (order.size) {
    parts.push(`Talla ${order.size}`);
  }

  if (order.colorLabel) {
    parts.push(order.colorLabel);
  }

  return parts.join(" · ");
};

/** Cierre del pedido cuando ya no admite cancelación desde la cuenta. */
const closedOrderMessage = (status: OrderStatus) => {
  if (status === "lista") {
    return (
      <>
        Este pedido ya está listo y no se puede cancelar desde la cuenta. Escríbenos a{" "}
        <a href={CONTACT_EMAIL_HREF}>{CONTACT_EMAIL}</a>.
      </>
    );
  }

  if (status === "cancelada") {
    return (
      <>
        Este pedido está cancelado. Si necesitas ayuda, escríbenos a{" "}
        <a href={CONTACT_EMAIL_HREF}>{CONTACT_EMAIL}</a>.
      </>
    );
  }

  return (
    <>
      Este pedido ya fue entregado. Si necesitas ayuda, escríbenos a{" "}
      <a href={CONTACT_EMAIL_HREF}>{CONTACT_EMAIL}</a>.
    </>
  );
};

type OrdersPageProps = {
  searchParams: Promise<{ pedido?: string; q?: string; sort?: string; page?: string }>;
};

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const params = await searchParams;
  const requestedOrderNumber = typeof params.pedido === "string" ? params.pedido.trim() : "";
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const oldestFirst = params.sort === "oldest";
  const page =
    typeof params.page === "string" && /^\d{1,7}$/.test(params.page)
      ? Math.max(1, Number(params.page))
      : 1;
  const listHref = (pageNumber: number) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (oldestFirst) search.set("sort", "oldest");
    if (pageNumber > 1) search.set("page", String(pageNumber));
    return search.size ? `/pedidos?${search}` : "/pedidos";
  };
  const customer = await getSessionCustomer();

  if (!customer) {
    const nextPath = requestedOrderNumber
      ? `/pedidos?pedido=${encodeURIComponent(requestedOrderNumber)}`
      : listHref(page);
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const payload = await getPayloadClient();
  let lookupError: string | null = null;
  let lookedUpOrder: Order | null = null;

  if (requestedOrderNumber) {
    if (!isOrderNumber(requestedOrderNumber)) {
      lookupError = "El número de pedido no es válido.";
    } else {
      const result = await payload.find({
        collection: "orders",
        depth: 0,
        limit: 1,
        overrideAccess: false,
        pagination: false,
        user: customer,
        where: {
          customer: { equals: customer.id },
          orderNumber: { equals: requestedOrderNumber },
        },
      });

      lookedUpOrder = result.docs[0] ?? null;

      if (!lookedUpOrder) {
        lookupError =
          "No encontramos ese número en tu cuenta. Revisa el número de tu confirmación o consulta la lista de abajo.";
      }
    }
  }

  const orders = lookedUpOrder
    ? null
    : await payload.find({
        collection: "orders",
        depth: 0,
        limit: 20,
        page,
        overrideAccess: false,
        sort: oldestFirst ? ["createdAt", "id"] : ["-createdAt", "-id"],
        user: customer,
        where: {
          customer: { equals: customer.id },
          ...(query
            ? {
                or: [
                  { orderNumber: { contains: query.replace(/^#/, "") || query } },
                  { garmentLabel: { like: query } },
                ],
              }
            : {}),
        },
      });
  const listedOrders = orders?.docs.filter((order) => isOrderNumber(order.orderNumber)) ?? [];
  const lookedUpNumber = lookedUpOrder?.orderNumber ?? requestedOrderNumber;
  const cancellationReason =
    lookedUpOrder?.status === "cancelada"
      ? (
          await payload.find({
            collection: "orders",
            depth: 0,
            limit: 1,
            pagination: false,
            overrideAccess: true,
            select: { statusHistory: true },
            where: {
              id: { equals: lookedUpOrder.id },
              customer: { equals: customer.id },
            },
          })
        ).docs[0]?.statusHistory?.findLast(
          (entry) => entry.toStatus === "cancelada" && entry.changedBy != null,
        )?.note
      : null;
  const canCancel =
    lookedUpOrder !== null &&
    isOrderStatus(lookedUpOrder.status) &&
    canTransitionOrderStatus(lookedUpOrder.status, "cancelada");
  const whatsappNumber = lookedUpOrder ? getWhatsAppNumber() : null;
  // Solo el texto de la idea: la imagen del diseño es privada y no se comparte (HU-27).
  const designDescription =
    whatsappNumber && typeof lookedUpOrder?.design === "number"
      ? (
          await payload.find({
            collection: "approved-designs",
            depth: 0,
            limit: 1,
            pagination: false,
            overrideAccess: false,
            select: { idea: true },
            user: customer,
            where: {
              id: { equals: lookedUpOrder.design },
              customer: { equals: customer.id },
            },
          })
        ).docs[0]?.idea
      : null;

  return (
    <main className="page orders-page">
      <div className="page-intro">
        <p className="eyebrow">Pedidos</p>
        <h1>Mis pedidos</h1>
        <p className="section-subtitle">
          Consulta el estado de tus pedidos y revisa los detalles de cada uno.
        </p>
      </div>

      {lookupError ? (
        <p className="form-error" role="alert">
          {lookupError}
        </p>
      ) : null}

      {lookedUpOrder ? (
        <section
          className="orders-card order-detail"
          id="pedido"
          aria-labelledby="order-detail-title"
        >
          <div className="order-detail-head">
            <div className="order-detail-id">
              <p className="eyebrow">Pedido</p>
              <h2 className="order-detail-number" id="order-detail-title">
                <span className="sr-only">Pedido </span>#{lookedUpNumber}
              </h2>
              <p className="order-detail-date">
                Creado el {formatOrderDate(lookedUpOrder.createdAt)}
              </p>
            </div>
            <OrderStatusBadge status={lookedUpOrder.status} />
          </div>

          <OrderProgress status={lookedUpOrder.status} />

          {cancellationReason ? (
            <div className="order-callout" role="note">
              <h3 className="order-callout-title">Motivo de cancelación</h3>
              <p>{cancellationReason}</p>
            </div>
          ) : null}

          {lookedUpOrder.status === "en_produccion" ? (
            <div className="order-callout" role="note">
              <h3 className="order-callout-title">Estamos trabajando en tu prenda</h3>
              <p>
                El equipo se conectará contigo por tu correo electrónico y te enviará la información
                de cuándo tu prenda esté lista.
              </p>
            </div>
          ) : null}

          <dl className="order-detail-grid">
            <div>
              <dt>Prenda</dt>
              <dd>{lookedUpOrder.garmentLabel ?? "Prenda personalizada"}</dd>
            </div>
            <div>
              <dt>Talla</dt>
              <dd>{lookedUpOrder.size ?? "—"}</dd>
            </div>
            <div>
              <dt>Color</dt>
              <dd>{lookedUpOrder.colorLabel ?? "—"}</dd>
            </div>
            <div>
              <dt>Cantidad</dt>
              <dd>{formatQuantity(lookedUpOrder.quantity)}</dd>
            </div>
            <div className="order-detail-total">
              <dt>Total</dt>
              <dd>{formatTotal(lookedUpOrder.total)}</dd>
            </div>
          </dl>

          <div className="order-detail-actions">
            {whatsappNumber ? (
              <WhatsAppShare
                defaultMessage={buildWhatsAppOrderMessage({ ...lookedUpOrder, designDescription })}
                number={whatsappNumber}
                orderNumber={lookedUpNumber}
              />
            ) : null}
            {canCancel ? (
              <CancelOrderButton orderNumber={lookedUpNumber} />
            ) : (
              <p className="order-detail-note">{closedOrderMessage(lookedUpOrder.status)}</p>
            )}
            <Link className="button button-secondary" href={listHref(page)}>
              Ver todos mis pedidos
            </Link>
          </div>
        </section>
      ) : (
        <section className="orders-card" aria-labelledby="orders-list-title">
          <div className="orders-card-heading">
            <h2 id="orders-list-title">Todos tus pedidos</h2>
            {listedOrders.length ? (
              <p className="orders-count">
                {orders?.totalDocs} {orders?.totalDocs === 1 ? "pedido" : "pedidos"}
              </p>
            ) : null}
          </div>
          <form className="orders-lookup-form" action="/pedidos">
            <div className="form-field">
              <label className="sr-only" htmlFor="orders-query">
                Buscar por número o prenda
              </label>
              <input
                id="orders-query"
                name="q"
                type="search"
                placeholder="Buscar por número o prenda"
                maxLength={80}
                defaultValue={query}
              />
            </div>
            <div className="form-field">
              <label className="sr-only" htmlFor="orders-sort">
                Ordenar por fecha
              </label>
              <select id="orders-sort" name="sort" defaultValue={oldestFirst ? "oldest" : "newest"}>
                <option value="newest">Más recientes primero</option>
                <option value="oldest">Más antiguos primero</option>
              </select>
            </div>
            <button type="submit" className="button button-primary">
              Aplicar
            </button>
          </form>
          {listedOrders.length ? (
            <ul className="orders-list">
              {listedOrders.map((order) => (
                <li key={order.id}>
                  <Link
                    className="order-card"
                    href={`${listHref(page)}${listHref(page).includes("?") ? "&" : "?"}pedido=${order.orderNumber}#pedido`}
                  >
                    <span className="order-card-head">
                      <span className="order-card-number">Pedido #{order.orderNumber}</span>
                      <OrderStatusBadge status={order.status} />
                    </span>
                    <span className="order-card-product">{garmentSummary(order)}</span>
                    <span className="order-card-footer">
                      <span className="order-card-meta">
                        {formatOrderDate(order.createdAt)} · {formatQuantity(order.quantity)}
                      </span>
                      <span className="order-card-sum">
                        <span className="order-card-total">{formatTotal(order.total)}</span>
                        <span className="order-card-arrow" aria-hidden="true">
                          →
                        </span>
                      </span>
                    </span>
                    <span className="sr-only">Ver detalle del pedido</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : query || page > 1 ? (
            <div className="orders-empty">
              <p>No encontramos pedidos para esta búsqueda.</p>
              <Link href="/pedidos">Ver todos mis pedidos</Link>
            </div>
          ) : (
            <div className="orders-empty">
              <p className="orders-empty-title">Todavía no tienes pedidos</p>
              <p className="form-hint">
                Cuando personalices una prenda y confirmes el pedido, aparecerá aquí con su número y
                estado.
              </p>
              <Link className="button button-primary" href="/personalizar">
                Crear mi primera prenda
              </Link>
            </div>
          )}
          {orders?.hasPrevPage || orders?.hasNextPage ? (
            <nav className="pagination" aria-label="Páginas de pedidos">
              {orders.hasPrevPage ? (
                <Link className="button button-secondary" href={listHref(page - 1)}>
                  Anterior
                </Link>
              ) : null}
              <span className="page-status">
                Página {orders.page} de {orders.totalPages}
              </span>
              {orders.hasNextPage ? (
                <Link className="button button-secondary" href={listHref(page + 1)}>
                  Siguiente
                </Link>
              ) : null}
            </nav>
          ) : null}
        </section>
      )}
    </main>
  );
}
