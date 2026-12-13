import sharp from "sharp";
import { createCloudflareAiProvider } from "@/services/ai/cloudflare-provider";
import { AiProviderError } from "@/services/ai/errors";
import { retryAsync } from "@/services/ai/retry";
import type { AiProvider } from "@/services/ai/types";
import { decodeDesignImage, separateDesign } from "./design-files";

/**
 * Arte limpio del diseño aprobado para producción (pedido del cliente en el
 * acta del Sprint 3). Se genera solo cuando el administrador lo pide en el
 * panel, para no cargar al cliente ni gastar cuota en cada aprobación.
 *
 * El mockup aprobado trae tela, pliegues y sombras. Se recorta la zona del
 * estampado, se amplía y se le pide a la IA que lo redibuje plano sobre un
 * fondo liso del color de la tela; así se conservan los blancos del diseño y
 * el fondo se quita después sin tocar el estampado. Usa la misma cuenta
 * gratuita de Cloudflare que generó el mockup, sin modelos de pago.
 */
export const ARTWORK_PROMPT =
  "Edit this image: it is a close-up photo of a graphic printed on fabric. Recreate the printed graphic as clean flat print-ready artwork: exactly the same design, shapes, colors and text, front-facing and centered. Remove the fabric texture, folds, wrinkles and shadows, and place the graphic on a plain uniform background of the same solid color as the fabric.";

const MAX_PIXELS = 16_000_000;
const REFERENCE_SIZE = 1024;
/** Margen alrededor del estampado para que la IA vea su borde completo. */
const REFERENCE_MARGIN = 1.25;
/** Diferencia de color con el fondo que todavía cuenta como fondo. */
const BACKGROUND_TOLERANCE = 38;

/** Zona del estampado ampliada a 1024 px; si no se encuentra, el mockup completo. */
export const prepareArtworkReference = async (mockup: Buffer): Promise<Buffer> => {
  const separated = await separateDesign(mockup);
  const image = sharp(mockup, { limitInputPixels: MAX_PIXELS }).removeAlpha();

  if (separated) {
    const { box, width, height } = separated;
    const side = Math.round(
      Math.min(Math.max(box.width, box.height) * REFERENCE_MARGIN, width, height),
    );
    const left = Math.round(
      Math.min(Math.max(0, box.left + box.width / 2 - side / 2), width - side),
    );
    const top = Math.round(
      Math.min(Math.max(0, box.top + box.height / 2 - side / 2), height - side),
    );
    image.extract({ left, top, width: side, height: side });
  }

  return image
    .resize(REFERENCE_SIZE, REFERENCE_SIZE, { fit: "cover", kernel: "lanczos3" })
    .jpeg({ quality: 92 })
    .toBuffer();
};

/**
 * Quita el fondo liso conectado al borde (del color de la tela) y recorta al
 * estampado. Devuelve `null` si el fondo no es uniforme o si no queda un
 * estampado razonable: así no se guarda un resultado en el que la IA devolvió
 * otra vez la prenda.
 */
export const removeUniformBackground = async (image: Buffer): Promise<Buffer | null> => {
  const { data, info } = await sharp(image, { limitInputPixels: MAX_PIXELS })
    .toColourspace("srgb")
    .removeAlpha()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const count = width * height;

  const border: number[] = [];
  for (let x = 0; x < width; x += 1) border.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y += 1) border.push(y * width, y * width + width - 1);

  const channel = (offset: number) =>
    border.map((pixel) => data[pixel * 4 + offset]).sort((a, b) => a - b)[border.length >> 1];
  const background = [channel(0), channel(1), channel(2)];
  const isBackground = (pixel: number) =>
    Math.hypot(
      data[pixel * 4] - background[0],
      data[pixel * 4 + 1] - background[1],
      data[pixel * 4 + 2] - background[2],
    ) <= BACKGROUND_TOLERANCE;

  // Un fondo liso ocupa casi todo el borde; si no, la IA no siguió la instrucción.
  if (border.filter(isBackground).length / border.length < 0.9) return null;

  const visited = new Uint8Array(count);
  const stack: number[] = [];
  const push = (pixel: number) => {
    if (pixel < 0 || pixel >= count || visited[pixel] || !isBackground(pixel)) return;
    visited[pixel] = 1;
    stack.push(pixel);
  };
  for (const pixel of border) push(pixel);
  let removed = 0;
  while (stack.length) {
    const pixel = stack.pop() as number;
    data[pixel * 4 + 3] = 0;
    removed += 1;
    const x = pixel % width;
    if (x > 0) push(pixel - 1);
    if (x < width - 1) push(pixel + 1);
    push(pixel - width);
    push(pixel + width);
  }

  const kept = (count - removed) / count;
  if (kept < 0.01 || kept > 0.9) return null;

  return sharp(data, { raw: { width, height, channels: 4 } })
    .trim()
    .png()
    .toBuffer();
};

export type ArtworkDependencies = {
  provider?: AiProvider;
  maxAttempts?: number;
  retryDelaysMs?: number[];
};

/**
 * Genera el arte limpio (PNG con el fondo de la tela). Lanza si la IA falla o si
 * el resultado no pasa la validación después de los reintentos acotados.
 */
export const generateArtwork = async (
  mockup: Buffer,
  dependencies: ArtworkDependencies = {},
): Promise<Buffer> => {
  const reference = await prepareArtworkReference(mockup);
  const provider = dependencies.provider ?? createCloudflareAiProvider();

  return retryAsync(
    async () => {
      const result = await provider.generateImage({
        prompt: ARTWORK_PROMPT,
        referenceImage: { bytes: new Uint8Array(reference), mimeType: "image/jpeg" },
      });
      const png = await sharp(Buffer.from(result.bytes), { limitInputPixels: MAX_PIXELS })
        .png()
        .toBuffer();
      if (!(await removeUniformBackground(png))) {
        throw new AiProviderError(
          "invalid_response",
          "El arte generado no tiene un fondo liso separable.",
          { retryable: true },
        );
      }
      return png;
    },
    { maxAttempts: dependencies.maxAttempts ?? 2, delaysMs: dependencies.retryDelaysMs },
  );
};

export const toPngDataUrl = (png: Buffer): string =>
  `data:image/png;base64,${png.toString("base64")}`;

type ArtworkPayload = {
  findByID: (args: never) => Promise<unknown>;
  update: (args: never) => Promise<unknown>;
};

/**
 * Genera y guarda el arte limpio de un diseño aprobado, a pedido del
 * administrador desde el panel. Si falla, el diseño queda sin arte y se puede
 * intentar de nuevo; nunca cambia la aprobación ni el pedido.
 */
export const generateAndStoreArtwork = async (
  payload: ArtworkPayload,
  designId: number | string,
  dependencies: ArtworkDependencies = {},
): Promise<boolean> => {
  const design = (await payload.findByID({
    collection: "approved-designs",
    id: designId,
    depth: 0,
    disableErrors: true,
    overrideAccess: true,
    select: { image: true },
  } as never)) as { image?: unknown } | null;
  const mockup = decodeDesignImage(design?.image);
  if (!mockup) return false;

  const artwork = await generateArtwork(mockup, dependencies);
  await payload.update({
    collection: "approved-designs",
    id: designId,
    data: { artwork: toPngDataUrl(artwork) },
    depth: 0,
    overrideAccess: true,
  } as never);
  return true;
};
