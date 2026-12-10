import type { Payload } from "payload";
import { describe, expect, it, vi } from "vitest";
import { consumeDailyIdeaQuota, DAILY_IDEA_REQUEST_LIMIT } from "./idea-quota";

const payloadWith = (hits: number) => {
  const query = vi.fn().mockResolvedValue({ rows: [{ hits }] });
  const payload = { db: { pool: { query } } } as unknown as Payload;
  return { payload, query };
};

describe("cupo diario de ideas de diseño (HU-31)", () => {
  it("usa una clave propia, separada del cupo de generaciones", async () => {
    const { payload, query } = payloadWith(1);

    await expect(
      consumeDailyIdeaQuota(payload, 7, new Date("2026-12-09T18:30:00.000Z")),
    ).resolves.toEqual({ allowed: true, remaining: DAILY_IDEA_REQUEST_LIMIT - 1 });
    expect(query).toHaveBeenCalledWith(expect.stringContaining("rate_limit_hits"), [
      "design-ideas:7:daily",
      new Date("2026-12-09T00:00:00.000Z"),
    ]);
  });

  it("permite la última solicitud del día", async () => {
    const { payload } = payloadWith(DAILY_IDEA_REQUEST_LIMIT);

    await expect(consumeDailyIdeaQuota(payload, 7)).resolves.toEqual({
      allowed: true,
      remaining: 0,
    });
  });

  it("bloquea cuando se supera el límite", async () => {
    const { payload } = payloadWith(DAILY_IDEA_REQUEST_LIMIT + 1);

    await expect(consumeDailyIdeaQuota(payload, 7)).resolves.toEqual({ allowed: false });
  });
});
