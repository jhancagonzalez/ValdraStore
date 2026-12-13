import type { PayloadRequest } from "payload";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { downloadOrderDesignFile, generateOrderArtwork } from "./design-files";

const admin = { collection: "admins", id: 1, role: "admin" };

const mockupDataUrl = async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
    <rect width="400" height="400" fill="#1b1b1b"/><circle cx="200" cy="200" r="50" fill="#2f8be0"/>
  </svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
};

const request = async ({
  user = admin as unknown,
  kind = "design",
  order = { design: 63, orderNumber: "246007" } as unknown,
  image = undefined as unknown,
  artwork = undefined as unknown,
  vista = null as string | null,
} = {}) => {
  const findByID = vi
    .fn()
    .mockResolvedValueOnce(order)
    .mockResolvedValueOnce({ artwork, image: image === undefined ? await mockupDataUrl() : image });
  const req = {
    user,
    routeParams: { id: "12", kind },
    searchParams: new URLSearchParams(vista ? { vista } : {}),
    payload: { findByID },
  } as unknown as PayloadRequest;
  return { req, findByID };
};

describe("descarga del diseño de un pedido", () => {
  it.each([null, { collection: "customers", id: 70, role: "customer" }])(
    "bloquea sesiones no administrativas",
    async (user) => {
      const { req, findByID } = await request({ user });
      expect((await downloadOrderDesignFile(req)).status).toBe(403);
      expect(findByID).not.toHaveBeenCalled();
    },
  );

  it("rechaza tipos de archivo desconocidos", async () => {
    const { req, findByID } = await request({ kind: "../../etc" });
    expect((await downloadOrderDesignFile(req)).status).toBe(400);
    expect(findByID).not.toHaveBeenCalled();
  });

  it.each([
    ["design", "valdra-pedido-246007-diseno-sin-fondo.png"],
    ["print", "valdra-pedido-246007-diseno-con-fondo.png"],
    ["mockup", "valdra-pedido-246007-prenda-con-diseno.png"],
  ])("entrega %s como PNG descargable", async (kind, filename) => {
    const { req, findByID } = await request({ kind });
    const response = await downloadOrderDesignFile(req);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(response.headers.get("Content-Disposition")).toBe(`attachment; filename="${filename}"`);
    const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    expect(meta.format).toBe("png");
    // Las dos lecturas respetan el control de acceso de Payload.
    for (const [args] of findByID.mock.calls) expect(args.overrideAccess).toBe(false);
  });

  it("permite verlo en el panel sin descargarlo", async () => {
    const { req } = await request({ vista: "1" });
    const response = await downloadOrderDesignFile(req);
    expect(response.headers.get("Content-Disposition")).toMatch(/^inline;/);
  });

  it("explica que un pedido de catálogo no tiene diseño", async () => {
    const { req } = await request({ order: { design: null, orderNumber: "246007" } });
    expect((await downloadOrderDesignFile(req)).status).toBe(404);
  });

  it("avisa si no hay estampado que separar", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#1b1b1b"/></svg>`;
    const plain = await sharp(Buffer.from(svg)).png().toBuffer();
    const { req } = await request({ image: `data:image/png;base64,${plain.toString("base64")}` });
    const response = await downloadOrderDesignFile(req);
    expect(response.status).toBe(422);
    expect((await response.json()).error).toContain("Descarga el mockup");
  });

  it("entrega el arte limpio de la IA cuando ya existe", async () => {
    const art = await sharp(
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#1b1b1b"/><circle cx="300" cy="300" r="200" fill="#2f8be0"/></svg>`,
      ),
    )
      .png()
      .toBuffer();
    const { req } = await request({ artwork: `data:image/png;base64,${art.toString("base64")}` });
    const response = await downloadOrderDesignFile(req);
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Valdra-Fuente")).toBe("ia");
    const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    // Sin fondo: queda solo el círculo de 400 px.
    expect([meta.width, meta.channels]).toEqual([400, 4]);
  });

  it("usa el recorte automático mientras no hay arte limpio", async () => {
    const { req } = await request();
    const response = await downloadOrderDesignFile(req);
    expect(response.headers.get("X-Valdra-Fuente")).toBe("automatico");
  });
});

describe("generación del arte limpio desde el panel", () => {
  it.each([null, { collection: "customers", id: 70, role: "customer" }])(
    "bloquea sesiones no administrativas",
    async (user) => {
      const { req, findByID } = await request({ user });
      expect((await generateOrderArtwork(req)).status).toBe(403);
      expect(findByID).not.toHaveBeenCalled();
    },
  );

  it("explica que un pedido de catálogo no tiene diseño", async () => {
    const { req } = await request({ order: { design: null, orderNumber: "246007" } });
    expect((await generateOrderArtwork(req)).status).toBe(404);
  });
});
