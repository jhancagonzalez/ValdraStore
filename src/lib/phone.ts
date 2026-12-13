/**
 * Teléfonos de clientes (HU-04, HU-28). La tienda opera en Colombia: el cliente
 * escribe su número con o sin el indicativo +57 y el sistema lo completa.
 *
 * Números nacionales válidos: 10 dígitos, móviles que empiezan por 3 y fijos que
 * empiezan por 60 (marcación unificada desde 2021). No se aceptan otros países.
 */
export const COLOMBIA_COUNTRY_CODE = "57";

export const PHONE_INPUT_MAX_LENGTH = 20;

export const COLOMBIAN_PHONE_ERROR =
  "Escribe un número de Colombia de 10 dígitos, por ejemplo 320 637 7891. El +57 es opcional.";

const NATIONAL_NUMBER = /^(3\d{9}|60\d{8})$/;

/**
 * Devuelve los 10 dígitos nacionales o `null` si el texto no es un número
 * colombiano válido. Acepta espacios, guiones, puntos y paréntesis, y el
 * indicativo como `+57`, `57` o `0057`.
 */
export const parseColombianPhone = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();

  if (trimmed.length === 0 || trimmed.length > PHONE_INPUT_MAX_LENGTH) return null;
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return null;

  const hasPlus = trimmed.startsWith("+");
  let digits = trimmed.replace(/\D/g, "");

  if (hasPlus) {
    // Con «+» el indicativo es obligatorio y solo se admite el de Colombia.
    if (!digits.startsWith(COLOMBIA_COUNTRY_CODE)) return null;
    digits = digits.slice(COLOMBIA_COUNTRY_CODE.length);
  } else if (digits.startsWith(`00${COLOMBIA_COUNTRY_CODE}`) && digits.length === 14) {
    digits = digits.slice(4);
  } else if (digits.startsWith(COLOMBIA_COUNTRY_CODE) && digits.length === 12) {
    digits = digits.slice(COLOMBIA_COUNTRY_CODE.length);
  }

  return NATIONAL_NUMBER.test(digits) ? digits : null;
};

export const isColombianPhone = (value: unknown): boolean => parseColombianPhone(value) !== null;

/** Formato guardado y mostrado: `+57 320 637 7891`. */
export const formatColombianPhone = (value: unknown): string | null => {
  const national = parseColombianPhone(value);
  return national
    ? `+${COLOMBIA_COUNTRY_CODE} ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`
    : null;
};

/** Dígitos para `wa.me` (indicativo + número, sin «+»): `573206377891`. */
export const toWhatsAppPhone = (value: unknown): string | null => {
  const national = parseColombianPhone(value);
  return national ? `${COLOMBIA_COUNTRY_CODE}${national}` : null;
};
