import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductVariants, getPublishedProductById } from "@/lib/catalog";
import { getDisplayPrice } from "@/lib/catalog-price";
import { visibleCategoryOf } from "@/lib/categories";
import { collectProductImages } from "@/lib/media";
import type { Variant, VariantOption, VariantType } from "../../../../payload-types";
import { ProductGallery } from "../../_components/product-gallery";
import { BackToCatalogButton } from "./back-to-catalog-button";
import { VariantSelector } from "./variant-selector";

export const metadata: Metadata = { title: "Prenda" };

type SelectedVariant = {
  id: number;
  options: { type: string; option: string }[];
  price: number | null;
};

const toSelectedVariant = (variant: Variant): SelectedVariant => ({
  id: variant.id,
  options: (variant.options ?? []).flatMap((option: VariantOption | number) => {
    if (typeof option !== "object") {
      return [];
    }
    const variantOption = option as VariantOption;
    const variantType =
      typeof variantOption.variantType === "object"
        ? (variantOption.variantType as VariantType)
        : null;
    return [{ option: variantOption.label, type: variantType?.label ?? "" }];
  }),
  price: variant.priceInCOPEnabled ? (variant.priceInCOP ?? null) : null,
});

type ProductDetailPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
};

export default async function ProductDetailPage({ params, searchParams }: ProductDetailPageProps) {
  const [{ id }, { page: pageParam }] = await Promise.all([params, searchParams]);
  const product = await getPublishedProductById(id);

  if (!product) {
    notFound();
  }

  const { docs: variantDocs } = await getProductVariants(product.id);
  const variants = variantDocs.map(toSelectedVariant);

  const optionTypes: string[] = [];
  for (const variant of variants) {
    for (const option of variant.options) {
      if (option.type && !optionTypes.includes(option.type)) {
        optionTypes.push(option.type);
      }
    }
  }

  const images = collectProductImages(product);
  const basePrice = product.priceInCOPEnabled ? (product.priceInCOP ?? null) : null;
  const parsedPage = Number.parseInt(pageParam ?? "1", 10);
  const catalogPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const soldOut = product.catalogStock === 0;

  return (
    <main className="page">
      <article className="product-detail" data-soldout={soldOut || undefined}>
        <ProductGallery images={images} fallbackAlt={product.title} />
        <div className="product-meta">
          <div className="detail-row">
            <span className="detail-label">{visibleCategoryOf(product)?.name}</span>
            <h1>{product.title}</h1>
          </div>
          <div className="detail-row">
            <span className="detail-label">Material</span>
            <span>{product.material}</span>
          </div>
          {soldOut ? (
            // Agotada: sin selector ni pedido; solo el aviso y el regreso al catálogo.
            <div className="detail-soldout" role="status">
              <span className="detail-soldout-tag">Agotada</span>
              <p className="detail-soldout-title">Esta prenda no está disponible por ahora.</p>
              <p className="detail-soldout-text">
                Se acabaron las unidades. Mira otras prendas del catálogo o crea la tuya en el
                personalizador.
              </p>
              <Link className="button button-secondary" href="/personalizar">
                Ir al personalizador
              </Link>
            </div>
          ) : (
            <VariantSelector
              basePrice={basePrice}
              displayPrice={getDisplayPrice(product, variantDocs)}
              optionTypes={optionTypes}
              variants={variants}
              productId={product.id}
              title={product.title}
            />
          )}
          <div className="detail-back">
            <BackToCatalogButton page={catalogPage} />
          </div>
        </div>
      </article>
    </main>
  );
}
