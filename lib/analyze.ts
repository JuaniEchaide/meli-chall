import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { SignalSchema, type MarketData, type Signal } from "./schema";
import { SYSTEM_PROMPT, buildUserMessage } from "./prompt";
import { retrieveRules } from "./rag";
import { deepLink } from "./deeplink";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";

let client: Anthropic | undefined;
const getClient = () => (client ??= new Anthropic());

export function noSignal(market: MarketData, reason: string): Signal {
  return {
    signal_detected: false,
    metadata: baseMetadata(market),
    market_context: contextOf(market, null),
    signal_analysis: {
      signal_type: "NO_SIGNAL",
      candle_pattern: null,
      direction_bias: "NEUTRAL",
      probability_tier: "NONE",
      confidence_score: 0,
      technical_justification: reason,
      rag_rule_applied: null,
    },
    action_levels: { reference_entry: null, invalidation_stop: null, target_zone: null },
  };
}

const baseMetadata = (m: MarketData) => ({
  symbol: m.symbol,
  exchange: m.exchange,
  timeframe: m.timeframe,
  timestamp_utc: m.timestamp_utc,
  deep_link: deepLink(m.exchange, m.symbol),
});

const contextOf = (m: MarketData, regime: Signal["market_context"]["regime"]) => ({
  regime,
  volatility_atr_pct: m.indicators.atr_percent,
  volume_ratio: m.indicators.volume_ratio,
});

const wordCount = (s: string) => s.trim().split(/\s+/).length;

/**
 * Los campos deterministas (metadata, ATR, volumen, deep link) se fijan desde los
 * datos de entrada, no desde el modelo. También se descartan señales incoherentes.
 */
export function sanitize(signal: Signal, market: MarketData): Signal {
  const out: Signal = {
    ...signal,
    metadata: baseMetadata(market),
    market_context: contextOf(market, signal.market_context.regime),
  };
  out.signal_analysis = {
    ...out.signal_analysis,
    confidence_score: Math.min(1, Math.max(0, out.signal_analysis.confidence_score)),
  };

  if (!out.signal_detected) return out;

  const { reference_entry: e, invalidation_stop: s, target_zone: t } = out.action_levels;
  const bullish = out.signal_analysis.direction_bias.startsWith("BULLISH");
  const bearish = out.signal_analysis.direction_bias.startsWith("BEARISH");
  const coherent =
    e != null && s != null && t != null && ((bullish && s < e && e < t) || (bearish && t < e && e < s));
  if (!coherent) return noSignal(market, "Señal descartada: niveles de entrada/stop/objetivo incoherentes con el sesgo.");
  if (!out.signal_analysis.rag_rule_applied) return noSignal(market, "Señal descartada: sin regla RAG que la respalde.");
  if (wordCount(out.signal_analysis.technical_justification) > 45) {
    // Tolerancia sobre el límite de 35 palabras: recorta en vez de descartar.
    out.signal_analysis.technical_justification =
      out.signal_analysis.technical_justification.split(/\s+/).slice(0, 35).join(" ") + "…";
  }
  return out;
}

export async function analyze(market: MarketData): Promise<Signal> {
  const rules = await retrieveRules();
  const response = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 2000,
    // Latencia: esfuerzo bajo; el patrón es mecánico (reglas explícitas + indicadores).
    output_config: { effort: "low", format: zodOutputFormat(SignalSchema) },
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: buildUserMessage(rules, market) }],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) {
    return noSignal(market, "El motor no devolvió una señal válida para esta ventana.");
  }
  return sanitize(response.parsed_output, market);
}
