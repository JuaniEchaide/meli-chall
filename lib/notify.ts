import type { Signal } from "./schema";

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const fmt = (n: number | null) => (n == null ? "—" : n.toLocaleString("en-US"));

export function formatAlert(s: Signal): string {
  const a = s.signal_analysis;
  const m = s.metadata;
  const arrow = a.direction_bias.startsWith("BULLISH") ? "🟢" : "🔴";
  return [
    `${arrow} <b>${esc(m.symbol ?? "")}</b> · ${esc(m.timeframe ?? "")} · ${esc(m.exchange ?? "")}`,
    `<b>${esc(a.signal_type)}</b> — ${a.probability_tier} (${Math.round(a.confidence_score * 100)}%)`,
    esc(a.candle_pattern ?? ""),
    `Entrada ref: ${fmt(s.action_levels.reference_entry)} · Stop: ${fmt(s.action_levels.invalidation_stop)} · Objetivo: ${fmt(s.action_levels.target_zone)}`,
    `<i>${esc(a.technical_justification)}</i>`,
    "Sesgo probabilístico, no garantía de resultado.",
  ].join("\n");
}

/** Envía la alerta a Telegram con botón al exchange. Devuelve false si no está configurado. */
export async function sendTelegram(s: Signal): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return false;
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chat,
      parse_mode: "HTML",
      text: formatAlert(s),
      reply_markup: s.metadata.deep_link
        ? { inline_keyboard: [[{ text: "Abrir en exchange", url: s.metadata.deep_link }]] }
        : undefined,
    }),
  });
  if (!res.ok) throw new Error(`Telegram ${res.status}: ${await res.text()}`);
  return true;
}
