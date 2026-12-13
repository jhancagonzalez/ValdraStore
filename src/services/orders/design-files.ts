import type { PayloadHandler, PayloadRequest } from "payload";
import { hasAdminRole } from "@/access/roles";
import {
  generateAndStoreArtwork,
  removeUniformBackground,
} from "@/services/approved-designs/artwork";
import {
  buildDesignFile,
  type DesignFileKind,
  decodeDesignImage,
  isDesignFileKind,
} from "@/services/approved-designs/design-files";

const FILE_SUFFIX: Record<DesignFileKind, string> = {
  design: "diseno-sin-fondo",
  mockup: "prenda-con-diseno",
  print: "diseno-con-fondo",
};

const errorResponse = (error: string, status: number) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });

type OrderDesign = {
  orderNumber: string;
  designId: number;
  image: Buffer;
  artwork: Buffer | null;
};

/** Lee el pedido y su diseño aprobado con el control de acceso de Payload. */
const loadOrderDesign = async (req: PayloadRequest): Promise<OrderDesign | Response> => {
  if (!hasAdminRole(req.user)) return errorResponse("Acceso exclusivo para administradores.", 403);

  const id = Number(req.routeParams?.id);
  if (!Number.isSafeInteger(id) || id <= 0) return errorResponse("Pedido no válido.", 400);

  const order = await req.payload.findByID({
    collection: "orders",
    id,
    depth: 0,
    disableErrors: true,
    overrideAccess: false,
    req,
    select: { design: true, orderNumber: true },
  });
  if (!order) return errorResponse("Pedido no encontrado.", 404);

  const designId = typeof order.design === "object" ? order.design?.id : order.design;
  if (designId == null) return errorResponse("Este pedido es de catálogo y no tiene diseño.", 404);

  const design = await req.payload.findByID({
    collection: "approved-designs",
    id: designId,
    depth: 0,
    disableErrors: true,
    overrideAccess: false,
    req,
    select: { artwork: true, image: true },
  });
  const image = decodeDesignImage(design?.image);
  if (!image) return errorResponse("La imagen aprobada no está disponible.", 404);

  return {
    artwork: decodeDesignImage(design?.artwork),
    designId,
    image,
    orderNumber: order.orderNumber ?? String(id),
  };
};

/**
 * Descarga de los archivos del diseño de un pedido (acta del Sprint 3). Solo
 * administradores. El diseño sin fondo y con fondo salen del arte limpio que la
 * IA generó al aprobar; si todavía no existe, se usa el recorte automático del
 * mockup. El encabezado `X-Valdra-Fuente` dice cuál se entregó.
 */
export const downloadOrderDesignFile: PayloadHandler = async (req) => {
  const kind = req.routeParams?.kind;
  if (!isDesignFileKind(kind)) return errorResponse("Archivo no válido.", 400);

  try {
    const loaded = await loadOrderDesign(req);
    if (loaded instanceof Response) return loaded;

    let file: Buffer | null = null;
    let source = "automatico";

    if (loaded.artwork && kind !== "mockup") {
      file = kind === "design" ? await removeUniformBackground(loaded.artwork) : loaded.artwork;
      source = "ia";
    }
    if (!file) {
      file = await buildDesignFile(loaded.image, kind);
      source = kind === "mockup" ? "mockup" : "automatico";
    }
    if (!file) {
      return errorResponse(
        "No se pudo separar el diseño de la prenda. Descarga el mockup completo.",
        422,
      );
    }

    const inline = req.searchParams.get("vista") === "1";
    const filename = `valdra-pedido-${loaded.orderNumber}-${FILE_SUFFIX[kind]}.png`;

    return new Response(new Uint8Array(file), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
        "Content-Type": "image/png",
        "X-Content-Type-Options": "nosniff",
        "X-Valdra-Fuente": source,
      },
    });
  } catch {
    return errorResponse("No se pudo preparar el archivo. Intenta de nuevo.", 500);
  }
};

/**
 * Genera (o vuelve a generar) el arte limpio con IA desde el panel, para
 * diseños aprobados antes de este cambio o si la generación automática falló.
 */
export const generateOrderArtwork: PayloadHandler = async (req) => {
  try {
    const loaded = await loadOrderDesign(req);
    if (loaded instanceof Response) return loaded;
    await generateAndStoreArtwork(req.payload as never, loaded.designId);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return errorResponse(
      "No se pudo generar el arte limpio. Intenta de nuevo en unos minutos; mientras tanto usa el recorte automático.",
      502,
    );
  }
};
