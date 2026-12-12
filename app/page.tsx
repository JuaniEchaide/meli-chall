"use client";
import { useCallback, useEffect, useState } from "react";
import type { Signal } from "@/lib/schema";

interface Row { id: number; created_at: string; notified_at: string | null; latency_ms: number | null; payload: Signal }

const card: React.CSSProperties = { background: "#131824", border: "1px solid #232a3b", borderRadius: 10, padding: 14 };

export default function Dashboard() {
  const [rows, setRows] = useState<Row[]>([]);
  const [onlySignals, setOnly] = useState(true);
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [tf, setTf] = useState("15m");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const r = await fetch(`/api/signals${onlySignals ? "?detected=1" : ""}`, { cache: "no-store" });
    const j = await r.json();
    setRows(j.signals ?? []);
    if (j.warning) setMsg(j.warning);
  }, [onlySignals]);

  // Amplify (Lambda) no sostiene WebSockets: el dashboard consulta cada 5 s.
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]);

  async function analyzeNow() {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/analyze", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ symbol, timeframe: tf }) });
      const j = await r.json();
      setMsg(j.error ? `Error: ${j.error}` : `${j.signal.signal_analysis.signal_type} · ${j.latency_ms} ms${j.duplicate ? " · vela ya analizada" : ""}`);
      load();
    } finally { setBusy(false); }
  }

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 20 }}>
      <h1 style={{ margin: "0 0 4px" }}>TradeRadar</h1>
      <p style={{ color: "#8a93a6", marginTop: 0 }}>Señales por velas japonesas + reglas RAG. Sesgo probabilístico, no garantía de resultado.</p>

      <div style={{ ...card, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        <input value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} style={{ padding: 6 }} />
        <select value={tf} onChange={(e) => setTf(e.target.value)} style={{ padding: 6 }}>
          {["1m", "5m", "15m", "30m", "1h", "4h", "1d"].map((t) => <option key={t}>{t}</option>)}
        </select>
        <button onClick={analyzeNow} disabled={busy} style={{ padding: "6px 14px" }}>{busy ? "Analizando…" : "Analizar última vela"}</button>
        <label style={{ marginLeft: "auto", fontSize: 14 }}>
          <input type="checkbox" checked={onlySignals} onChange={(e) => setOnly(e.target.checked)} /> solo señales
        </label>
        {msg && <div style={{ flexBasis: "100%", color: "#8a93a6", fontSize: 14 }}>{msg}</div>}
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        {rows.length === 0 && <div style={{ ...card, color: "#8a93a6" }}>Sin señales todavía.</div>}
        {rows.map(({ id, payload: s, created_at, notified_at, latency_ms }) => {
          const a = s.signal_analysis;
          const bull = a.direction_bias.startsWith("BULLISH");
          const color = !s.signal_detected ? "#8a93a6" : bull ? "#3ddc97" : "#ff6b6b";
          return (
            <div key={id} style={{ ...card, borderLeft: `4px solid ${color}` }}>
              <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
                <strong>{s.metadata.symbol}</strong>
                <span style={{ color: "#8a93a6" }}>{s.metadata.timeframe} · {s.metadata.exchange}</span>
                <span style={{ color }}>{a.signal_type}</span>
                <span>{a.probability_tier} · {Math.round(a.confidence_score * 100)}%</span>
                <span style={{ marginLeft: "auto", color: "#8a93a6", fontSize: 12 }}>
                  {new Date(created_at).toLocaleTimeString()} {latency_ms != null && `· ${latency_ms} ms`} {notified_at && "· 📨"}
                </span>
              </div>
              {a.candle_pattern && <div style={{ marginTop: 6 }}>{a.candle_pattern}</div>}
              <div style={{ color: "#aab2c5", marginTop: 4, fontSize: 14 }}>{a.technical_justification}</div>
              {s.signal_detected && (
                <div style={{ marginTop: 8, fontSize: 14, display: "flex", gap: 14, flexWrap: "wrap" }}>
                  <span>Entrada {s.action_levels.reference_entry}</span>
                  <span>Stop {s.action_levels.invalidation_stop}</span>
                  <span>Objetivo {s.action_levels.target_zone}</span>
                  <span style={{ color: "#8a93a6" }}>{a.rag_rule_applied}</span>
                  {s.metadata.deep_link && <a href={s.metadata.deep_link} target="_blank" rel="noreferrer" style={{ marginLeft: "auto", color: "#6aa7ff" }}>Abrir en exchange ↗</a>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}
