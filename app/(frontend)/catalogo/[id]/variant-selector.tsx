"use client";

import { useMemo, useState } from "react";
import { type DisplayPrice, formatDisplayPrice } from "@/lib/catalog-price";
import { formatCop } from "@/lib/format";
import { OrderPanel } from "../../personalizar/order-panel";

type VariantOption = { option: string; type: string };
type Variant = {
  id: number;
  options: VariantOption[];
  price: number | null;
};

type VariantSelectorProps = {
  basePrice: number | null;
  /** Precio mínimo que se puede pedir, mostrado antes de elegir las opciones. */
  displayPrice: DisplayPrice | null;
  productId: number;
  title: string;
  optionTypes: string[];
  variants: Variant[];
};

/**
 * Lets the customer pick one option per variant type (size, color) and shows
 * the information of the matching variant (HU-07).
 */
export const VariantSelector = ({
  basePrice,
  displayPrice,
  optionTypes,
  variants,
  productId,
  title,
}: VariantSelectorProps) => {
  const [selected, setSelected] = useState<Record<string, string>>({});

  const optionsByType = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const type of optionTypes) {
      const values = new Set<string>();
      for (const variant of variants) {
        for (const option of variant.options) {
          if (option.type === type) {
            values.add(option.option);
          }
        }
      }
      map.set(type, [...values]);
    }
    return map;
  }, [optionTypes, variants]);

  const selectionComplete = optionTypes.length > 0 && optionTypes.every((type) => selected[type]);

  const matchingVariant = selectionComplete
    ? variants.find((variant) =>
        optionTypes.every((type) =>
          variant.options.some(
            (option) => option.type === type && option.option === selected[type],
          ),
        ),
      )
    : undefined;

  const price = matchingVariant?.price ?? basePrice;
  // Con una opción elegida se muestra lo que se cobra; antes, el mínimo («Desde»).
  const priceText =
    matchingVariant || variants.length === 0 ? formatCop(price) : formatDisplayPrice(displayPrice);
  const canRequest = Boolean(price && (matchingVariant || variants.length === 0));
  const missingOptions = optionTypes.filter((type) => !selected[type]);

  return (
    <>
      {optionTypes.map((type) => (
        <fieldset key={type} className="detail-fieldset">
          <legend className="detail-label">{type}</legend>
          <ul className="option-chips">
            {(optionsByType.get(type) ?? []).map((value) => {
              const active = selected[type] === value;
              return (
                <li key={value}>
                  <button
                    type="button"
                    className="option-chip"
                    aria-pressed={active}
                    onClick={() => setSelected((prev) => ({ ...prev, [type]: value }))}
                  >
                    {value}
                  </button>
                </li>
              );
            })}
          </ul>
        </fieldset>
      ))}

      {priceText ? <span className="detail-price">{priceText}</span> : null}

      <p className="variant-summary" role="status">
        {selectionComplete ? (
          matchingVariant ? (
            <>
              Opción elegida:{" "}
              <strong>{optionTypes.map((type) => `${type} ${selected[type]}`).join(" · ")}</strong>
            </>
          ) : (
            "Esta combinación no está disponible."
          )
        ) : missingOptions.length ? (
          `Selecciona ${missingOptions.map((type) => type.toLocaleLowerCase("es")).join(" y ")} para pedir la prenda.`
        ) : null}
      </p>
      {canRequest && price ? (
        <OrderPanel
          key={matchingVariant?.id ?? productId}
          catalog={{
            productId,
            variantId: matchingVariant?.id,
            title,
            selection: matchingVariant
              ? optionTypes.map((type) => `${type}: ${selected[type]}`).join(" · ")
              : "Talla única",
            unitPrice: price,
          }}
        />
      ) : (
        <button type="button" className="button button-primary" disabled>
          Pedir prenda
        </button>
      )}
    </>
  );
};
