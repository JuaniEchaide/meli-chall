import type { Candle, MarketData } from "./schema";

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** ATR simple (media de True Range) de las últimas `period` velas, en % del último cierre. */
export function atrPercent(candles: Candle[], period = 14): number {
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const p = candles[i - 1];
    const c = candles[i];
    trs.push(Math.max(c.h - c.l, Math.abs(c.h - p.c), Math.abs(c.l - p.c)));
  }
  const atr = mean(trs.slice(-period));
  return (atr / candles[candles.length - 1].c) * 100;
}

/** Soporte/resistencia: mínimo y máximo de la ventana previa (excluye las últimas `skip` velas). */
export function supportResistance(candles: Candle[], lookback = 96, skip = 1) {
  const win = candles.slice(-(lookback + skip), candles.length - skip);
  return {
    support: Math.min(...win.map((c) => c.l)),
    resistance: Math.max(...win.map((c) => c.h)),
  };
}

const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

/** Construye el payload `<market_data>` a partir de velas CERRADAS (la última es la vela evaluada). */
export function buildMarketData(
  symbol: string,
  exchange: string,
  timeframe: string,
  closed: Candle[],
  recent = 8,
): MarketData {
  if (closed.length < 25) throw new Error("Se necesitan >= 25 velas cerradas");
  const last = closed[closed.length - 1];
  const prev20 = closed.slice(-21, -1);
  const volSma = mean(prev20.map((c) => c.v));
  const { support, resistance } = supportResistance(closed);
  const hhmm = (t: number) => new Date(t).toISOString().slice(11, 16);
  return {
    symbol,
    exchange,
    timeframe,
    // Momento de la última vela evaluada (apertura); el análisis corre tras su cierre.
    timestamp_utc: new Date(last.t).toISOString().replace(".000Z", "Z"),
    chart_type: "candlestick",
    indicators: {
      atr_percent: round(atrPercent(closed), 2),
      volume_current: round(last.v, 2),
      volume_sma_20: round(volSma, 2),
      volume_ratio: round(last.v / volSma, 2),
      support_level: support,
      resistance_level: resistance,
    },
    recent_candles: closed.slice(-recent).map((c) => ({ t: hhmm(c.t), o: c.o, h: c.h, l: c.l, c: c.c, v: c.v })),
  };
}
