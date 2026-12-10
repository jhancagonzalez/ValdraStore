import {
  type DesignIdeaOccasion,
  MAX_DESIGN_IDEAS,
  MIN_DESIGN_IDEAS,
  parseDesignIdeas,
} from "@/lib/design-ideas";
import { AiProviderError } from "./errors";

/**
 * Proveedor de ideas de diseño en texto (HU-31). Sigue la regla de arquitectura
 * de HU-14 y HU-31: la capa de negocio depende de esta interfaz, no de un
 * proveedor concreto, y todo fallo se traduce a `AiProviderError`.
 */
export type DesignIdeasRequest = {
  occasion: DesignIdeaOccasion;
  signal?: AbortSignal;
};

export type DesignIdeasResult = {
  ideas: string[];
  /** Proveedor y modelo efectivos, sin secretos, para trazabilidad. */
  model: string;
  provider: string;
};

export type DesignIdeasProvider = {
  readonly model: string;
  readonly name: string;
  suggestIdeas: (request: DesignIdeasRequest) => Promise<DesignIdeasResult>;
};

export const DESIGN_IDEAS_PROVIDER_NAME = "cloudflare-workers-ai";

/**
 * Modelo de texto de la misma cuenta gratuita de Cloudflare Workers AI que ya usa
 * el personalizador (Acta n.° 2): sin tarjeta y sin respaldo pagado. Al agotar la
 * asignación diaria gratuita el servicio responde con error y no cobra.
 */
export const DESIGN_IDEAS_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

/** Las sugerencias son opcionales: si tardan, el cliente sigue con su idea propia. */
export const DESIGN_IDEAS_TIMEOUT_MS = 20_000;

const SYSTEM_PROMPT = `Eres asistente de una tienda colombiana de camisetas y hoodies estampados.
Propón ideas originales para el estampado del pecho de una prenda.
Reglas:
- Escribe en español cada idea como una frase completa, con una descripción visual breve (máximo 25 palabras).
- Cada idea describe un solo gráfico: motivo principal, estilo de ilustración y 2 a 4 colores.
- Ejemplo del formato: "Un colibrí geométrico entre flores tropicales, en líneas finas verdes y fucsia."
- No menciones el color ni el tipo de la prenda.
- No uses marcas, logos, escudos, personajes con derechos, personas reales, nombres propios ni datos personales.
- Nada sexual, violento, ofensivo, de armas ni de drogas.
- Si una idea lleva texto, que sea corto, genérico y entre comillas.
Responde solo con un arreglo JSON válido de cadenas, sin texto antes ni después.`;

const buildUserPrompt = (occasion: DesignIdeaOccasion) =>
  `Ocasión o estilo elegido por el cliente: ${occasion.prompt}. Escribe ${MAX_DESIGN_IDEAS} ideas distintas entre sí.`;

type DesignIdeasProviderOptions = {
  accountId?: string;
  apiToken?: string;
  fetchImpl?: typeof fetch;
  model?: string;
  timeoutMs?: number;
};

type CloudflareTextResponse = {
  success?: boolean;
  result?: {
    response?: unknown;
    choices?: Array<{ message?: { content?: unknown } }>;
  };
};

/** Lee el texto generado; Workers AI usa `response` o el formato de OpenAI. */
const readGeneratedText = (body: CloudflareTextResponse | null): unknown => {
  const response = body?.result?.response;

  if (Array.isArray(response)) {
    return JSON.stringify(response);
  }

  return body?.result?.choices?.[0]?.message?.content ?? response;
};

export const createCloudflareDesignIdeasProvider = (
  options: DesignIdeasProviderOptions = {},
): DesignIdeasProvider => {
  const accountId = (options.accountId ?? process.env.CLOUDFLARE_ACCOUNT_ID ?? "").trim();
  const apiToken = (options.apiToken ?? process.env.CLOUDFLARE_API_TOKEN ?? "").trim();
  const fetchImpl = options.fetchImpl ?? fetch;
  const model = options.model ?? DESIGN_IDEAS_MODEL;
  const timeoutMs = options.timeoutMs ?? DESIGN_IDEAS_TIMEOUT_MS;

  return {
    model,
    name: DESIGN_IDEAS_PROVIDER_NAME,
    suggestIdeas: async ({ occasion, signal }) => {
      if (!accountId || !apiToken) {
        throw new AiProviderError(
          "not_configured",
          "Faltan CLOUDFLARE_ACCOUNT_ID o CLOUDFLARE_API_TOKEN.",
        );
      }

      const timeout = AbortSignal.timeout(timeoutMs);
      let response: Response;

      try {
        response = await fetchImpl(
          `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: buildUserPrompt(occasion) },
              ],
              max_tokens: 400,
              temperature: 0.9,
            }),
            signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
          },
        );
      } catch (error) {
        throw new AiProviderError(
          timeout.aborted ? "timeout" : "unavailable",
          "El proveedor de ideas no respondió.",
          { cause: error },
        );
      }

      if (response.status === 429) {
        throw new AiProviderError("quota_exceeded", "Se agotó la asignación gratuita diaria.");
      }

      let body: CloudflareTextResponse | null = null;

      try {
        body = (await response.json()) as CloudflareTextResponse;
      } catch {
        // Un error de proxy puede llegar como texto plano.
      }

      if (!response.ok || body?.success === false) {
        throw new AiProviderError("unavailable", `El proveedor respondió ${response.status}.`);
      }

      const ideas = parseDesignIdeas(readGeneratedText(body));

      if (ideas.length < MIN_DESIGN_IDEAS) {
        throw new AiProviderError(
          "invalid_response",
          `El proveedor devolvió ${ideas.length} ideas válidas.`,
          { retryable: true },
        );
      }

      return { ideas, model, provider: DESIGN_IDEAS_PROVIDER_NAME };
    },
  };
};
