import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  buildDesignFile,
  decodeDesignImage,
  isDesignFileKind,
  separateDesign,
} from "./design-files";

/** Mockup sintético: prenda lisa con un círculo estampado en el pecho. */
const mockup = async (garment: string, print: string) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
    <rect width="400" height="400" fill="${garment}"/>
    <circle cx="200" cy="200" r="50" fill="${print}"/>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 95 }).toBuffer();
};

describe("archivos del diseño aprobado", () => {
  it("reconoce solo los tipos de archivo ofrecidos", () => {
    expect(isDesignFileKind("design")).toBe(true);
    expect(isDesignFileKind("print")).toBe(true);
    expect(isDesignFileKind("mockup")).toBe(true);
    expect(isDesignFileKind("../secreto")).toBe(false);
  });

  it("decodifica solo data URL de imagen", () => {
    expect(decodeDesignImage("data:image/png;base64,AAAA")).toEqual(Buffer.from("AAAA", "base64"));
    expect(decodeDesignImage("https://ejemplo.com/a.png")).toBeNull();
    expect(decodeDesignImage(null)).toBeNull();
  });

  it.each([
    ["prenda negra", "#1b1b1b", "#2f8be0"],
    ["prenda roja", "#d21d34", "#ffffff"],
    ["prenda beige", "#e3cdb8", "#1d6b3a"],
  ])("separa el estampado de una %s", async (_name, garment, print) => {
    const separated = await separateDesign(await mockup(garment, print));
    expect(separated).not.toBeNull();
    const { box } = separated as NonNullable<typeof separated>;
    // El círculo mide 100 px; el recorte agrega un margen de 12 px por lado.
    expect(box.width).toBeGreaterThanOrEqual(100);
    expect(box.width).toBeLessThanOrEqual(130);
    expect(box.height).toBeGreaterThanOrEqual(100);
    expect(box.height).toBeLessThanOrEqual(130);
  });

  it("entrega el diseño sin fondo: centro opaco y esquinas transparentes", async () => {
    const file = await buildDesignFile(await mockup("#1b1b1b", "#2f8be0"), "design");
    expect(file).not.toBeNull();
    const { data, info } = await sharp(file as Buffer)
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(4);
    const alphaAt = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
    expect(alphaAt(info.width >> 1, info.height >> 1)).toBe(255);
    expect(alphaAt(1, 1)).toBe(0);
  });

  it("entrega el recorte rectangular con el color de la prenda", async () => {
    const file = await buildDesignFile(await mockup("#d21d34", "#ffffff"), "print");
    const { info } = await sharp(file as Buffer)
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(3);
    expect(info.width).toBeLessThan(140);
  });

  it("no inventa un diseño si la prenda no tiene estampado", async () => {
    const plain = await mockup("#1b1b1b", "#1b1b1b");
    expect(await separateDesign(plain)).toBeNull();
    expect(await buildDesignFile(plain, "design")).toBeNull();
    expect(await buildDesignFile(plain, "mockup")).not.toBeNull();
  });
});
