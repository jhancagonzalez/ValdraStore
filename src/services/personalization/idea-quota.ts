import type { Payload } from "payload";

/**
 * Cupo diario de solicitudes de ideas por cliente (HU-31). Las ideas comparten la
 * asignación gratuita diaria de Cloudflare con las propuestas de imagen, así que
 * se limitan aparte del cupo de 3 generaciones (HU-14) y sin consumirlo.
 */
export const DAILY_IDEA_REQUEST_LIMIT = 10;

export type IdeaRequestQuota = { allowed: true; remaining: number } | { allowed: false };

type QueryPool = {
  query: <T>(sql: string, params: unknown[]) => Promise<{ rows: T[] }>;
};

const startOfUtcDay = (now: Date): Date =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

/**
 * Consume una solicitud con el mismo contador atómico en PostgreSQL que usa el
 * cupo de generaciones (`rate_limit_hits`). La ventana se reinicia a medianoche
 * UTC, igual que la asignación gratuita del proveedor.
 */
export const consumeDailyIdeaQuota = async (
  payload: Payload,
  customerId: number | string,
  now = new Date(),
): Promise<IdeaRequestQuota> => {
  const pool = (payload.db as unknown as { pool: QueryPool }).pool;
  const { rows } = await pool.query<{ hits: number }>(
    `INSERT INTO public.rate_limit_hits ("key", "window_start", "hits")
     VALUES ($1, $2, 1)
     ON CONFLICT ("key", "window_start")
     DO UPDATE SET "hits" = rate_limit_hits."hits" + 1
     RETURNING "hits"`,
    [`design-ideas:${customerId}:daily`, startOfUtcDay(now)],
  );

  const hits = rows[0]?.hits ?? 0;

  return hits <= DAILY_IDEA_REQUEST_LIMIT
    ? { allowed: true, remaining: Math.max(0, DAILY_IDEA_REQUEST_LIMIT - hits) }
    : { allowed: false };
};
