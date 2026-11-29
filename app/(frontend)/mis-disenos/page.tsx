import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionCustomer } from "@/lib/auth";
import { isOrderNumber } from "@/lib/orders/order-number";
import { getPayloadClient } from "@/lib/payload";
import { OrderPanel } from "../personalizar/order-panel";
import { DeleteDesignButton } from "./delete-design-button";
import { DesignPreview } from "./design-preview";

export const metadata: Metadata = { title: "Mis diseños aprobados" };

const retentionDays = 15;
const dateFormat = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "long",
  timeZone: "America/Bogota",
});

export default async function ApprovedDesignsPage() {
  const customer = await getSessionCustomer();
  if (!customer) redirect("/login?next=%2Fmis-disenos");

  const payload = await getPayloadClient();
  const where = { customer: { equals: customer.id } };
  const options = { depth: 0, limit: 0, overrideAccess: false, pagination: false, user: customer };
  const [{ docs: designs }, { docs: orders }] = await Promise.all([
    payload.find({ ...options, collection: "approved-designs", sort: "-approvedAt", where }),
    payload.find({
      ...options,
      collection: "orders",
      select: { design: true, orderNumber: true },
      where,
    }),
  ]);
  const ordersByDesign = new Map(
    orders.flatMap(({ design, orderNumber }) =>
      typeof design === "number" ? [[design, orderNumber] as const] : [],
    ),
  );

  return (
    <main className="page orders-page">
      <header className="page-intro">
        <p className="eyebrow">Personalización</p>
        <h1>Mis diseños aprobados</h1>
        <p className="section-subtitle">
          Puedes guardar hasta dos diseños aprobados sin pedido y solicitar las prendas más tarde.
        </p>
      </header>
      {designs.length ? (
        <ul className="orders-list">
          {designs.map((design) => {
            const orderNumber = ordersByDesign.get(design.id);
            const hasOrder = ordersByDesign.has(design.id);
            const hasPreview = /^data:image\/(?:jpeg|png|webp);base64,/i.test(design.image);
            const retentionDate = new Date(
              Date.parse(design.approvedAt) + retentionDays * 86_400_000,
            );
            return (
              <li key={design.id} className="orders-card">
                <h2>{design.garmentLabel}</h2>
                <p>
                  {design.colorLabel} · Talla {design.size}
                </p>
                {hasPreview ? (
                  <Image
                    alt={`Diseño aprobado de ${design.garmentLabel}`}
                    src={design.image}
                    width={240}
                    height={300}
                    unoptimized
                    style={{ display: "block", maxWidth: "100%", height: "auto", marginBlock: 12 }}
                  />
                ) : null}
                {!hasOrder ? (
                  <p className="form-hint">
                    {retentionDate.getTime() <= Date.now()
                      ? "Este diseño ya superó el plazo de 15 días sin pedido."
                      : `Plazo de conservación sin pedido: hasta el ${dateFormat.format(retentionDate)}.`}{" "}
                    Puedes descargarlo o eliminarlo tú mismo.
                  </p>
                ) : null}
                <div className="approved-design-actions">
                  {hasPreview ? (
                    <DesignPreview image={design.image} title={design.garmentLabel} />
                  ) : null}
                  {hasOrder ? (
                    isOrderNumber(orderNumber) ? (
                      <Link
                        className="button button-secondary"
                        href={`/pedidos?pedido=${orderNumber}#pedido`}
                      >
                        Ver pedido #{orderNumber}
                      </Link>
                    ) : (
                      <span>Ya tiene un pedido</span>
                    )
                  ) : (
                    <>
                      <OrderPanel
                        approvedDesignId={design.id}
                        baseId={design.garment}
                        autoOpen={false}
                      />
                      {hasPreview ? (
                        <a
                          className="button button-secondary"
                          href={design.image}
                          download={`diseno-${design.id}`}
                        >
                          Descargar
                        </a>
                      ) : null}
                      <DeleteDesignButton id={design.id} />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="orders-card orders-empty">
          <p>Todavía no tienes diseños aprobados.</p>
          <Link className="button button-primary" href="/personalizar">
            Personalizar una prenda
          </Link>
        </div>
      )}
    </main>
  );
}
