import { neon } from "@neondatabase/serverless";
import type { Signal } from "./schema";

let sql: ReturnType<typeof neon> | undefined;
const db = () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL no definido");
  return (sql ??= neon(process.env.DATABASE_URL));
};

export const dbConfigured = () => Boolean(process.env.DATABASE_URL);

/** Inserta la señal. Devuelve null si la vela ya estaba analizada (UNIQUE). */
export async function saveSignal(s: Signal, latencyMs: number): Promise<number | null> {
  const a = s.signal_analysis;
  const rows = (await db()`
    INSERT INTO signals (symbol, exchange, timeframe, candle_time, signal_detected, signal_type, direction_bias,
      probability_tier, confidence_score, regime, atr_pct, volume_ratio, rag_rule, payload, latency_ms)
    VALUES (${s.metadata.symbol}, ${s.metadata.exchange}, ${s.metadata.timeframe}, ${s.metadata.timestamp_utc},
      ${s.signal_detected}, ${a.signal_type}, ${a.direction_bias}, ${a.probability_tier}, ${a.confidence_score},
      ${s.market_context.regime}, ${s.market_context.volatility_atr_pct}, ${s.market_context.volume_ratio},
      ${a.rag_rule_applied}, ${JSON.stringify(s)}::jsonb, ${latencyMs})
    ON CONFLICT (symbol, exchange, timeframe, candle_time) DO NOTHING
    RETURNING id`) as { id: number }[];
  return rows[0]?.id ?? null;
}

export async function markNotified(id: number) {
  await db()`UPDATE signals SET notified_at = now() WHERE id = ${id}`;
}

export async function recentSignals(limit = 50, onlyDetected = false) {
  return (await db()`
    SELECT id, created_at, notified_at, latency_ms, payload
    FROM signals
    WHERE (${!onlyDetected} OR signal_detected)
    ORDER BY created_at DESC LIMIT ${limit}`) as {
    id: number; created_at: string; notified_at: string | null; latency_ms: number | null; payload: unknown;
  }[];
}
