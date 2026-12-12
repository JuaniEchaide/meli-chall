import { z } from "zod";

export const Regime = z.enum(["UPTREND", "DOWNTREND", "RANGING"]);

/** Señal estructurada que devuelve el modelo y que se persiste en Neon. */
export const SignalSchema = z.object({
  signal_detected: z.boolean(),
  metadata: z.object({
    symbol: z.string().nullable(),
    exchange: z.string().nullable(),
    timeframe: z.string().nullable(),
    timestamp_utc: z.string().nullable(),
    deep_link: z.string().nullable(),
  }),
  market_context: z.object({
    regime: Regime.nullable(),
    volatility_atr_pct: z.number().nullable(),
    volume_ratio: z.number().nullable(),
  }),
  signal_analysis: z.object({
    signal_type: z.string(),
    candle_pattern: z.string().nullable(),
    direction_bias: z.enum(["BULLISH_REVERSAL", "BEARISH_REVERSAL", "BULLISH_CONTINUATION", "BEARISH_CONTINUATION", "NEUTRAL"]),
    probability_tier: z.enum(["HIGH", "MEDIUM", "LOW", "NONE"]),
    confidence_score: z.number(),
    technical_justification: z.string(),
    rag_rule_applied: z.string().nullable(),
  }),
  action_levels: z.object({
    reference_entry: z.number().nullable(),
    invalidation_stop: z.number().nullable(),
    target_zone: z.number().nullable(),
  }),
});

export type Signal = z.infer<typeof SignalSchema>;

export interface Candle {
  t: number; // open time, epoch ms
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface MarketData {
  symbol: string;
  exchange: string;
  timeframe: string;
  timestamp_utc: string;
  chart_type: "candlestick" | "line";
  indicators: {
    atr_percent: number;
    volume_current: number;
    volume_sma_20: number;
    volume_ratio: number;
    support_level: number;
    resistance_level: number;
  };
  recent_candles: Array<{ t: string; o: number; h: number; l: number; c: number; v: number }>;
}
