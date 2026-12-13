import sharp from "sharp";

/**
 * Archivos del diseño aprobado para producción (pedido del cliente en el acta del
 * Sprint 3, registrado el 2026-12-11). La IA devuelve la prenda completa con el
 * estampado; no existe un archivo aparte con el diseño. Aquí se separa el
 * estampado del mockup aprobado, sin IA ni costo:
 *
 * - `mockup`: la prenda con el diseño, tal como la aprobó el cliente (PNG).
 * - `design`: solo el estampado, sin el color de la prenda (PNG transparente).
 * - `print`: recorte rectangular del estampado con el color de la prenda (PNG).
 *
 * El recorte sin fondo separa el estampado del color de la tela. En prendas
 * lisas sale limpio; en telas con pliegues marcados puede dejar restos, por eso
 * siempre se ofrece también el recorte rectangular.
 */
export type DesignFileKind = "mockup" | "design" | "print";

export const DESIGN_FILE_KINDS: readonly DesignFileKind[] = ["mockup", "design", "print"];

export const isDesignFileKind = (value: unknown): value is DesignFileKind =>
  typeof value === "string" && (DESIGN_FILE_KINDS as readonly string[]).includes(value);

const DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,/i;
const MAX_PIXELS = 16_000_000;
/** Diferencia de color a partir de la cual un píxel deja de ser tela. */
const COLOR_THRESHOLD = 45;
const ALPHA_GAIN = 6;
const PADDING = 12;
/**
 * Tolerancia de tono (cromaticidad × 255) para tratar un píxel como la misma tela
 * con otra luz. Las sombras profundas cambian más de tono (un azul se vuelve
 * marino), así que la tolerancia crece al oscurecer. Medido en mockups reales.
 */
const fabricHueTolerance = (ratio: number) => (ratio <= 1 ? 4 + 40 * (1 - ratio) ** 1.5 : 4);

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

export const decodeDesignImage = (value: unknown): Buffer | null => {
  if (typeof value !== "string") return null;
  const match = DATA_URL.exec(value);
  return match ? Buffer.from(value.slice(match[0].length), "base64") : null;
};

type Box = { left: number; top: number; width: number; height: number };

/** Zona del pecho donde se estampa: sin mangas, cuello ni fondo del estudio. */
const chestZone = (width: number, height: number) => ({
  x0: Math.floor(width * 0.3),
  x1: Math.floor(width * 0.7),
  y0: Math.floor(height * 0.22),
  y1: Math.floor(height * 0.8),
});

/** Color de la tela: mediana de franjas laterales del torso, donde casi nunca hay estampado. */
const garmentColor = (pixels: Buffer, width: number, zone: ReturnType<typeof chestZone>) => {
  const channels: number[][] = [[], [], []];
  const columns = [zone.x0 - 30, zone.x0 - 15, zone.x1 + 15, zone.x1 + 30];

  for (let y = zone.y0; y < zone.y1; y += 2) {
    for (const x of columns) {
      for (let c = 0; c < 3; c += 1) channels[c].push(pixels[(y * width + x) * 3 + c]);
    }
  }

  return channels.map((values) => values.sort((a, b) => a - b)[values.length >> 1]);
};

/**
 * Separa el estampado del mockup. Devuelve la imagen RGBA completa y el recuadro
 * del estampado, o `null` si no se encuentra nada distinto del color de la tela.
 */
export const separateDesign = async (
  image: Buffer,
): Promise<{ box: Box; rgba: Buffer; width: number; height: number } | null> => {
  const source = sharp(image, { limitInputPixels: MAX_PIXELS }).toColourspace("srgb").removeAlpha();
  const { data, info } = await source.clone().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  if (width < 120 || height < 120) return null;

  // Suavizado para que el grano de la tela no cuente como estampado.
  const smooth = await source.clone().median(5).raw().toBuffer();
  const zone = chestZone(width, height);
  const garment = garmentColor(smooth, width, zone);
  const alpha = Buffer.alloc(width * height);
  const xStart = Math.max(0, zone.x0 - 40);
  const xEnd = Math.min(width, zone.x1 + 40);

  const garmentLuma = luma(garment[0], garment[1], garment[2]);
  const garmentSum = garment[0] + garment[1] + garment[2] + 1;

  for (let y = zone.y0; y < zone.y1; y += 1) {
    for (let x = xStart; x < xEnd; x += 1) {
      const i = y * width + x;
      const r = smooth[i * 3];
      const g = smooth[i * 3 + 1];
      const b = smooth[i * 3 + 2];

      // Pliegue, sombra o brillo de la tela: mismo tono que la prenda, otra luz.
      // En prendas oscuras el tono no es fiable y no se aplica.
      if (garmentLuma >= 60) {
        const sum = r + g + b + 1;
        const hueShift =
          Math.hypot(r / sum - garment[0] / garmentSum, g / sum - garment[1] / garmentSum) * 255;
        const ratio = luma(r, g, b) / garmentLuma;
        if (ratio > 0.25 && ratio < 1.45 && hueShift < fabricHueTolerance(ratio)) continue;
      }

      const distance = Math.hypot(r - garment[0], g - garment[1], b - garment[2]);
      alpha[i] = Math.max(0, Math.min(255, (distance - COLOR_THRESHOLD) * ALPHA_GAIN));
    }
  }

  // Quita puntos sueltos y líneas muy finas (grano y pliegues leves).
  const cleaned = await sharp(alpha, { raw: { width, height, channels: 1 } })
    .blur(2)
    .threshold(110)
    .blur(1)
    .extractChannel(0)
    .raw()
    .toBuffer();

  const rgba = Buffer.alloc(width * height * 4);
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;

  for (let i = 0; i < width * height; i += 1) {
    const value = Math.min(alpha[i], cleaned[i]);
    rgba[i * 4] = data[i * 3];
    rgba[i * 4 + 1] = data[i * 3 + 1];
    rgba[i * 4 + 2] = data[i * 3 + 2];
    rgba[i * 4 + 3] = value;

    if (value > 128) {
      const x = i % width;
      const y = Math.floor(i / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }

  if (right - left < 8 || bottom - top < 8) return null;

  left = Math.max(0, left - PADDING);
  top = Math.max(0, top - PADDING);
  right = Math.min(width - 1, right + PADDING);
  bottom = Math.min(height - 1, bottom + PADDING);

  return {
    box: { left, top, width: right - left + 1, height: bottom - top + 1 },
    rgba,
    width,
    height,
  };
};

/** Genera el archivo pedido en PNG, o `null` si no se pudo separar el estampado. */
export const buildDesignFile = async (
  image: Buffer,
  kind: DesignFileKind,
): Promise<Buffer | null> => {
  if (kind === "mockup") {
    return sharp(image, { limitInputPixels: MAX_PIXELS }).png().toBuffer();
  }

  const separated = await separateDesign(image);

  if (!separated) return null;

  const { box, rgba, width, height } = separated;

  if (kind === "design") {
    return sharp(rgba, { raw: { width, height, channels: 4 } })
      .extract(box)
      .png()
      .toBuffer();
  }

  return sharp(image, { limitInputPixels: MAX_PIXELS }).removeAlpha().extract(box).png().toBuffer();
};
