import type { UIFieldServerComponent } from "payload";
import { hasAdminRole } from "@/access/roles";
import { ADMIN_GUIDES } from "@/lib/admin-guides";
import "../admin-guide.css";

/** Desplegable «Leer instrucciones» al inicio del formulario de cada sección. */
export const CollectionGuide: UIFieldServerComponent = ({ collectionSlug, req }) => {
  const guide = collectionSlug ? ADMIN_GUIDES[collectionSlug] : undefined;
  if (!guide || !hasAdminRole(req.user)) return null;

  return (
    <details className="valdra-guide valdra-order-guide">
      <summary className="valdra-order-guide__summary">
        <span className="valdra-order-guide__toggle">
          <span className="valdra-order-guide__icon" aria-hidden="true">
            i
          </span>
          Leer instrucciones
        </span>
      </summary>
      <div className="valdra-order-guide__body">
        <p className="valdra-order-guide__next">{guide.intro}</p>
        <ol className="valdra-steps valdra-steps--compact">
          {guide.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {guide.note ? (
          <p className="valdra-order-guide__note">
            <strong>Importante:</strong> {guide.note}
          </p>
        ) : null}
      </div>
    </details>
  );
};
