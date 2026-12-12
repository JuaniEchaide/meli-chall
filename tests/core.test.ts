import { describe, it, expect } from "vitest";
import { buildMarketData, atrPercent } from "../lib/indicators";
import { sanitize, noSignal } from "../lib/analyze";
import { deepLink } from "../lib/deeplink";
import { buildUserMessage } from "../lib/prompt";
import { RULES } from "../lib/rag";
import type { Candle, Signal } from "../lib/schema";

// 30 velas planas + una vela de barrida (mecha larga, volumen 3x) al final.
const base = Date.UTC(2026, 11, 12, 12, 0);
const candles: Candle[] = Array.from({ length: 30 }, (_, i) => ({ t: base + i * 900_000, o: 103000, h: 103200, l: 102900, c: 103050, v: 450 }));
candles.push({ t: base + 30 * 900_000, o: 103020, h: 103080, l: 102310, c: 102890, v: 1420 });
const market = buildMarketData("BTC/USDT", "Binance", "15m", candles);

describe("indicadores", () => {
  it("calcula volume_ratio contra las 20 velas previas", () => {
    expect(market.indicators.volume_sma_20).toBe(450);
    expect(market.indicators.volume_ratio).toBeCloseTo(3.16, 2);
  });
  it("soporte/resistencia excluyen la vela evaluada", () => {
    expect(market.indicators.support_level).toBe(102900);
    expect(market.indicators.resistance_level).toBe(103200);
  });
  it("ATR positivo", () => expect(atrPercent(candles)).toBeGreaterThan(0));
  it("rechaza ventanas cortas", () => expect(() => buildMarketData("X", "Binance", "15m", candles.slice(0, 10))).toThrow());
});

describe("deep link", () => {
  it("Binance spot", () => expect(deepLink("Binance", "BTC/USDT")).toBe("https://www.binance.com/es/trade/BTC_USDT?type=spot"));
  it("exchange desconocido -> null", () => expect(deepLink("Foo", "BTC/USDT")).toBeNull());
});

describe("prompt", () => {
  it("incluye RAG y datos de mercado", () => {
    const m = buildUserMessage(RULES, market);
    expect(m).toContain("<rag_knowledge_base>");
    expect(m).toContain("Regla #14");
    expect(m).toContain('"symbol":"BTC/USDT"');
  });
});

describe("sanitize", () => {
  const good: Signal = {
    ...noSignal(market, ""),
    signal_detected: true,
    market_context: { regime: "RANGING", volatility_atr_pct: 99, volume_ratio: 99 },
    signal_analysis: { signal_type: "STOP_HUNT_REJECTION", candle_pattern: "x", direction_bias: "BULLISH_REVERSAL", probability_tier: "HIGH", confidence_score: 1.4, technical_justification: "ok", rag_rule_applied: "Regla #14" },
    action_levels: { reference_entry: 102890, invalidation_stop: 102250, target_zone: 103200 },
  };
  it("sobrescribe campos deterministas y acota confianza", () => {
    const s = sanitize(good, market);
    expect(s.signal_detected).toBe(true);
    expect(s.market_context.volume_ratio).toBe(market.indicators.volume_ratio);
    expect(s.signal_analysis.confidence_score).toBe(1);
  });
  it("descarta niveles incoherentes", () => {
    const bad = { ...good, action_levels: { reference_entry: 102890, invalidation_stop: 104000, target_zone: 103200 } };
    expect(sanitize(bad, market).signal_detected).toBe(false);
  });
  it("descarta señal sin regla RAG", () => {
    const bad = { ...good, signal_analysis: { ...good.signal_analysis, rag_rule_applied: null } };
    expect(sanitize(bad, market).signal_detected).toBe(false);
  });
});
