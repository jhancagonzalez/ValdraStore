import Link from "next/link";
import type { CatalogProduct } from "@/lib/catalog";
import { formatDisplayPrice } from "@/lib/catalog-price";
import { visibleCategoryOf } from "@/lib/categories";
import { collectProductImages } from "@/lib/media";
import { ProductImage } from "./product-image";

type ProductCardProps = {
  catalogPage?: number;
  preload?: boolean;
  product: CatalogProduct;
};

/** Tarjeta de catálogo compartida por la portada y el catálogo. */
export const ProductCard = ({ catalogPage = 1, preload = false, product }: ProductCardProps) => {
  const images = collectProductImages(product);
  const [image, hoverImage] = images;
  // Mismo precio que se cobra al pedir: el de las variantes, no el base (HU-25).
  const price = formatDisplayPrice(product.displayPrice);
  const href = `/catalogo/${product.id}?page=${catalogPage}`;
  const soldOut = product.catalogStock === 0;

  const media = (
    <span className="product-image">
      <ProductImage
        src={image?.url ?? null}
        alt=""
        sizes="(max-width: 640px) 44vw, (max-width: 1100px) 30vw, 260px"
        preload={preload}
      />
      {hoverImage && !soldOut ? (
        <span className="product-image-hover" aria-hidden="true">
          <ProductImage src={hoverImage.url} alt="" sizes="260px" />
        </span>
      ) : null}
      {soldOut ? (
        <span className="product-card-soldout">Agotada</span>
      ) : (
        <span className="product-card-cta" aria-hidden="true">
          Ver prenda <span>→</span>
        </span>
      )}
    </span>
  );

  const info = (
    <span className="product-info">
      <span className="product-category">{visibleCategoryOf(product)?.name}</span>
      <span className="product-name">{product.title}</span>
      {soldOut ? (
        <span className="product-price">Sin stock</span>
      ) : price ? (
        <span className="product-price">{price}</span>
      ) : null}
    </span>
  );

  return (
    <li className="product-card-item">
      {soldOut ? (
        // Agotada: se ve en gris y no lleva al detalle porque no se puede pedir.
        <div className="product-card" data-soldout="true" aria-disabled="true">
          {media}
          {info}
          <span className="sr-only">Prenda agotada, no disponible por ahora.</span>
        </div>
      ) : (
        <Link href={href} className="product-card">
          {media}
          {info}
        </Link>
      )}
    </li>
  );
};
