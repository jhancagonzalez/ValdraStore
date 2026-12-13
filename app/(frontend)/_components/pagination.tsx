import Link from "next/link";
import { getPageItems } from "@/lib/pagination";

type PaginationProps = {
  /** Etiqueta accesible de la navegación, por ejemplo «Páginas del catálogo». */
  label: string;
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
};

const Arrow = ({ direction }: { direction: "prev" | "next" }) => (
  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
    <path
      d={direction === "prev" ? "M12.5 4.5 7 10l5.5 5.5" : "M7.5 4.5 13 10l-5.5 5.5"}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

/** Paginador con flechas y números; la página actual queda marcada. */
export const Pagination = ({ label, page, totalPages, hrefFor }: PaginationProps) => {
  if (totalPages <= 1) return null;

  const items = getPageItems(page, totalPages);
  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <nav className="pagination" aria-label={label}>
      {hasPrev ? (
        <Link className="pagination-arrow" href={hrefFor(page - 1)} aria-label="Página anterior">
          <Arrow direction="prev" />
        </Link>
      ) : (
        <span className="pagination-arrow" aria-hidden="true" data-disabled="true">
          <Arrow direction="prev" />
        </span>
      )}

      <ol className="pagination-pages">
        {items.map((item, index) =>
          item === "gap" ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: los «…» no tienen otro identificador.
            <li key={`gap-${index}`} className="pagination-gap" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={item}>
              {item === page ? (
                <span className="pagination-page" aria-current="page">
                  <span className="sr-only">Página </span>
                  {item}
                </span>
              ) : (
                <Link className="pagination-page" href={hrefFor(item)}>
                  <span className="sr-only">Página </span>
                  {item}
                </Link>
              )}
            </li>
          ),
        )}
      </ol>

      {hasNext ? (
        <Link className="pagination-arrow" href={hrefFor(page + 1)} aria-label="Página siguiente">
          <Arrow direction="next" />
        </Link>
      ) : (
        <span className="pagination-arrow" aria-hidden="true" data-disabled="true">
          <Arrow direction="next" />
        </span>
      )}
    </nav>
  );
};
