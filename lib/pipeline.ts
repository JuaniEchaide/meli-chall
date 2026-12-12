import { analyze } from "./analyze";
import { marketDataFor } from "./market";
import { saveSignal, markNotified, dbConfigured } from "./db";
import { sendTelegram } from "./notify";
import type { MarketData, Signal } from "./schema";

export interface PipelineResult {
  signal: Signal;
  id: number | null;
  duplicate: boolean;
  notified: boolean;
  latency_ms: number;
}

/** Análisis -> persistencia (Neon) -> alerta (Telegram) para una ventana de mercado. */
export async function run(market: MarketData): Promise<PipelineResult> {
  const t0 = Date.now();
  const signal = await analyze(market);
  const latency_ms = Date.now() - t0;

  const id = dbConfigured() ? await saveSignal(signal, latency_ms) : null;
  const duplicate = dbConfigured() && id === null;

  let notified = false;
  const min = Number(process.env.ALERT_MIN_CONFIDENCE ?? 0.6);
  if (signal.signal_detected && !duplicate && signal.signal_analysis.confidence_score >= min) {
    notified = await sendTelegram(signal);
    if (notified && id) await markNotified(id);
  }
  return { signal, id, duplicate, notified, latency_ms };
}

export async function runForSymbol(symbol: string, timeframe: string) {
  return run(await marketDataFor(symbol, timeframe));
}
