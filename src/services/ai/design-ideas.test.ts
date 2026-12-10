import { describe, expect, it, vi } from "vitest";
import { getDesignIdeaOccasion } from "@/lib/design-ideas";
import {
  createCloudflareDesignIdeasProvider,
  DESIGN_IDEAS_MODEL,
  DESIGN_IDEAS_PROVIDER_NAME,
} from "./design-ideas";
import { AiProviderError } from "./errors";

const occasion = getDesignIdeaOccasion("deportivo");

if (!occasion) {
  throw new Error("La ocasión de prueba debe existir.");
}

const IDEAS = [
  "Un balón de fútbol con líneas de velocidad en naranja y negro.",
  "Una zapatilla de correr dibujada con trazo fino y detalles en azul.",
  "Un corazón formado por pesas de gimnasio en rojo y gris.",
  "Una bicicleta de ruta en movimiento con estelas amarillas.",
];

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status,
  });

const createProvider = (fetchImpl: typeof fetch) =>
  createCloudflareDesignIdeasProvider({
    accountId: "cuenta-de-prueba",
    apiToken: "token-de-prueba",
    fetchImpl,
    timeoutMs: 1000,
  });

const mockFetch = (response: () => Response | Promise<Response>) =>
  vi.fn(async () => response()) as unknown as typeof fetch;

describe("createCloudflareDesignIdeasProvider (HU-31)", () => {
  it("envía solo la ocasión elegida y devuelve al menos tres ideas", async () => {
    const fetchImpl = mockFetch(() =>
      jsonResponse({ result: { response: JSON.stringify(IDEAS) }, success: true }),
    );

    const result = await createProvider(fetchImpl).suggestIdeas({ occasion });

    expect(result.ideas.length).toBeGreaterThanOrEqual(3);
    expect(result.provider).toBe(DESIGN_IDEAS_PROVIDER_NAME);
    expect(result.model).toBe(DESIGN_IDEAS_MODEL);

    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toContain(`/accounts/cuenta-de-prueba/ai/run/${DESIGN_IDEAS_MODEL}`);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer token-de-prueba");

    const body = JSON.parse(String(init.body)) as { messages: Array<{ content: string }> };
    expect(body.messages.at(-1)?.content).toContain(occasion.prompt);
    expect(String(init.body)).not.toContain("data:image");
  });

  it("acepta la respuesta en formato de OpenAI o como arreglo", async () => {
    const asChoices = mockFetch(() =>
      jsonResponse({
        result: { choices: [{ message: { content: JSON.stringify(IDEAS) } }] },
        success: true,
      }),
    );
    const asArray = mockFetch(() => jsonResponse({ result: { response: IDEAS }, success: true }));

    await expect(createProvider(asChoices).suggestIdeas({ occasion })).resolves.toMatchObject({
      ideas: expect.arrayContaining([IDEAS[0]]),
    });
    await expect(createProvider(asArray).suggestIdeas({ occasion })).resolves.toMatchObject({
      ideas: expect.arrayContaining([IDEAS[0]]),
    });
  });

  it("falla con invalid_response si quedan menos de tres ideas válidas", async () => {
    const fetchImpl = mockFetch(() =>
      jsonResponse({
        result: { response: JSON.stringify([IDEAS[0], "El logo de Nike en grande."]) },
        success: true,
      }),
    );

    await expect(createProvider(fetchImpl).suggestIdeas({ occasion })).rejects.toMatchObject({
      code: "invalid_response",
    });
  });

  it("traduce la cuota agotada y los errores del proveedor", async () => {
    const quota = mockFetch(() => jsonResponse({ success: false }, 429));
    const failure = mockFetch(() => new Response("Bad gateway", { status: 502 }));

    await expect(createProvider(quota).suggestIdeas({ occasion })).rejects.toMatchObject({
      code: "quota_exceeded",
    });
    await expect(createProvider(failure).suggestIdeas({ occasion })).rejects.toMatchObject({
      code: "unavailable",
    });
  });

  it("informa si el servicio no responde", async () => {
    const fetchImpl = mockFetch(() => {
      throw new TypeError("fetch failed");
    });

    await expect(createProvider(fetchImpl).suggestIdeas({ occasion })).rejects.toBeInstanceOf(
      AiProviderError,
    );
  });

  it("no llama al proveedor si faltan las credenciales", async () => {
    const fetchImpl = mockFetch(() => jsonResponse({}));
    const provider = createCloudflareDesignIdeasProvider({
      accountId: "",
      apiToken: "",
      fetchImpl,
    });

    await expect(provider.suggestIdeas({ occasion })).rejects.toMatchObject({
      code: "not_configured",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
