import type { Candle } from "./schema";
import { buildMarketData } from "./indicators";

const TF_MS: Record<string, number> = {
  "1m": 60_000, "5m": 300_000, "15m": 900_000, "30m": 1_800_000, "1h": 3_600_000, "4h": 14_400_000, "1d": 86_400_000,
};

// api.binance.com responde 451 desde regiones bloqueadas (p. ej. EE. UU.); el host
// de datos públicos no. Configurable con BINANCE_API_BASE.
const BINANCE_BASE = process.env.BINANCE_API_BASE ?? "https://data-api.binance.vision";

/** Velas de Binance (API pública). Descarta la vela aún abierta. */
export async function fetchBinanceCandles(symbol: string, timeframe: string, limit = 150): Promise<Candle[]> {
  const step = TF_MS[timeframe];
  if (!step) throw new Error(`Timeframe no soportado: ${timeframe}`);
  const pair = symbol.replace("/", "").toUpperCase();
  const res = await fetch(
    `${BINANCE_BASE}/api/v3/klines?symbol=${pair}&interval=${timeframe}&limit=${limit}`,
    { cache: "no-store" },
  );
  if (!res.ok) throw new Error(`Binance ${res.status}: ${await res.text()}`);
  const rows = (await res.json()) as unknown[][];
  const candles: Candle[] = rows.map((r) => ({
    t: Number(r[0]), o: Number(r[1]), h: Number(r[2]), l: Number(r[3]), c: Number(r[4]), v: Number(r[5]),
  }));
  const now = Date.now();
  return candles.filter((c) => c.t + step <= now);
}

export async function marketDataFor(symbol: string, timeframe: string) {
  const candles = await fetchBinanceCandles(symbol, timeframe);
  const display = symbol.includes("/") ? symbol : symbol.replace(/(USDT|USDC|BUSD)$/i, "/$1").toUpperCase();
  return buildMarketData(display, "Binance", timeframe, candles);
}
