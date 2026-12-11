import { NextResponse } from "next/server";
import { getSessionCustomer } from "@/lib/auth";
import { getDesignIdeaOccasion } from "@/lib/design-ideas";
import { getPayloadClient } from "@/lib/payload";
import { hasValidOrigin } from "@/lib/request-origin";
import { createCloudflareDesignIdeasProvider } from "@/services/ai/design-ideas";
import { isAiProviderError } from "@/services/ai/errors";
import { consumeDailyIdeaQuota } from "@/services/personalization/idea-quota";

export const runtime = "nodejs";
export const maxDuration = 30;

const UNAVAILABLE_MESSAGE =
  "No pudimos traer ideas en este momento. Puedes escribir tu idea y seguir con la personalización.";

const errorResponse = (message: string, status: number, code = "unavailable") =>
  NextResponse.json({ code, error: message }, { status });

/**
 * Sugerencias de ideas de diseño en texto (HU-31). Solo recibe la ocasión o el
 * estilo elegidos: nunca imágenes ni datos del cliente. Cualquier fallo responde
 * con un mensaje que invita a seguir con la descripción manual (criterio 3).
 */
export async function POST(request: Request) {
  if (!hasValidOrigin(request)) {
    return errorResponse("Origen no permitido.", 403, "origin");
  }

  const customer = await getSessionCustomer();

  if (!customer) {
    return errorResponse("Inicia sesión para pedir ideas de diseño.", 401, "auth");
  }

  let occasionId: unknown;

  try {
    const body = (await request.json()) as { occasion?: unknown } | null;
    occasionId = body?.occasion;
  } catch {
    return errorResponse("No pudimos leer la solicitud.", 400, "invalid_request");
  }

  const occasion = getDesignIdeaOccasion(occasionId);

  if (!occasion) {
    return errorResponse("Elige una ocasión o estilo de la lista.", 400, "invalid_occasion");
  }

  try {
    const payload = await getPayloadClient();
    const quota = await consumeDailyIdeaQuota(payload, customer.id);

    if (!quota.allowed) {
      return errorResponse(
        "Ya pediste muchas ideas hoy. Escribe tu idea o vuelve a intentarlo mañana.",
        429,
        "daily_quota",
      );
    }
  } catch {
    // Sin el contador no se puede proteger la cuota gratuita: falla cerrado.
    return errorResponse(UNAVAILABLE_MESSAGE, 503);
  }

  try {
    const result = await createCloudflareDesignIdeasProvider().suggestIdeas({
      occasion,
      signal: request.signal,
    });

    return NextResponse.json({ ideas: result.ideas, occasion: occasion.id });
  } catch (error) {
    const status = isAiProviderError(error) && error.code === "not_configured" ? 503 : 502;
    return errorResponse(UNAVAILABLE_MESSAGE, status);
  }
}
