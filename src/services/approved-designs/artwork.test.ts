import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import type { AiProvider } from "@/services/ai/types";
import {
  generateAndStoreArtwork,
  generateArtwork,
  prepareArtworkReference,
  removeUniformBackground,
} from "./artwork";

const svg = (body: string, size = 400) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`,
    ),
  )
    .png()
    .toBuffer();

/** Mockup sintético: prenda roja con un círculo azul en el pecho. */
const mockup = () =>
  svg(
    `<rect width="400" height="400" fill="#d21d34"/><circle cx="200" cy="200" r="50" fill="#1d3b6b"/>`,
  );
/** Arte como lo devuelve la IA: estampado plano sobre fondo liso del color de la tela. */
const flatArtwork = () =>
  svg(
    `<rect width="1024" height="1024" fill="#c62a3c"/><circle cx="512" cy="512" r="300" fill="#1d3b6b"/><circle cx="512" cy="512" r="120" fill="#ffffff"/>`,
    1024,
  );
/** Respuesta inválida: la IA devolvió otra vez una foto sin fondo liso. */
const noisy = () =>
  svg(
    `<rect width="512" height="1024" fill="#c62a3c"/><rect x="512" width="512" height="1024" fill="#eeeeee"/>`,
    1024,
  );

const fakeProvider = (...images: Buffer[]) => {
  const generateImage = vi.fn();
  for (const image of images) {
    generateImage.mockResolvedValueOnce({
      bytes: new Uint8Array(image),
      mimeType: "image/png",
      model: "falso",
      provider: "falso",
    });
  }
  return {
    provider: { generateImage, model: "falso", name: "falso" } as AiProvider,
    generateImage,
  };
};

describe("arte limpio del diseño aprobado", () => {
  it("envía a la IA solo la zona del estampado, ampliada a 1024 px", async () => {
    const reference = await prepareArtworkReference(await mockup());
    const meta = await sharp(reference).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([1024, 1024, "jpeg"]);
  });

  it("quita el fondo liso y conserva los blancos del diseño", async () => {
    const cut = await removeUniformBackground(await flatArtwork());
    expect(cut).not.toBeNull();
    const { data, info } = await sharp(cut as Buffer)
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(4);
    // El círculo blanco del centro sigue opaco y blanco.
    const center = ((info.height >> 1) * info.width + (info.width >> 1)) * 4;
    expect([data[center], data[center + 3]]).toEqual([255, 255]);
    expect(data[3]).toBe(0);
  });

  it("rechaza un resultado sin fondo liso", async () => {
    expect(await removeUniformBackground(await noisy())).toBeNull();
  });

  it("usa el campo de imagen correcto y devuelve el arte validado", async () => {
    const { provider, generateImage } = fakeProvider(await flatArtwork());
    const art = await generateArtwork(await mockup(), { provider });
    expect((await sharp(art).metadata()).format).toBe("png");
    expect(generateImage).toHaveBeenCalledTimes(1);
    expect(generateImage.mock.calls[0][0].referenceImage.mimeType).toBe("image/jpeg");
  });

  it("reintenta una vez si la IA no devuelve un fondo liso", async () => {
    const { provider, generateImage } = fakeProvider(await noisy(), await flatArtwork());
    await generateArtwork(await mockup(), { provider, retryDelaysMs: [0] });
    expect(generateImage).toHaveBeenCalledTimes(2);
  });

  it("falla sin guardar nada si los intentos no sirven", async () => {
    const { provider } = fakeProvider(await noisy(), await noisy());
    const update = vi.fn();
    const payload = {
      findByID: vi.fn().mockResolvedValue({
        image: `data:image/png;base64,${(await mockup()).toString("base64")}`,
      }),
      update,
    };
    await expect(
      generateAndStoreArtwork(payload as never, 7, { provider, retryDelaysMs: [0] }),
    ).rejects.toThrow();
    expect(update).not.toHaveBeenCalled();
  });

  it("guarda el arte en el diseño aprobado", async () => {
    const { provider } = fakeProvider(await flatArtwork());
    const update = vi.fn();
    const payload = {
      findByID: vi.fn().mockResolvedValue({
        image: `data:image/png;base64,${(await mockup()).toString("base64")}`,
      }),
      update,
    };
    expect(await generateAndStoreArtwork(payload as never, 7, { provider })).toBe(true);
    const args = update.mock.calls[0][0];
    expect(args.collection).toBe("approved-designs");
    expect(args.id).toBe(7);
    expect(args.data.artwork).toMatch(/^data:image\/png;base64,/);
  });
});
