import { Skeleton } from "../_components/skeleton";

/** Esqueleto de Mis diseños mientras Payload entrega la consulta. */
export default function ApprovedDesignsLoading() {
  return (
    <main className="page orders-page" role="status" aria-live="polite">
      <span className="sr-only">Cargando tus diseños…</span>

      <div className="page-intro" aria-hidden="true">
        <Skeleton style={{ width: 110, marginBottom: 16 }} />
        <Skeleton style={{ width: "min(420px, 90%)", height: 56 }} />
      </div>

      <div className="designs-grid" aria-hidden="true">
        {[0, 1].map((card) => (
          <Skeleton key={card} style={{ width: "100%", height: 420, borderRadius: 20 }} />
        ))}
      </div>
    </main>
  );
}
