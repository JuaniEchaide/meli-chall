import { NextResponse } from "next/server";
import { runForSymbol } from "@/lib/pipeline";
import { authorized } from "@/lib/auth";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Invocado por EventBridge Scheduler (o cron externo) al cierre de cada vela. */
export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const watchlist = (process.env.WATCHLIST ?? "BTCUSDT:15m").split(",").map((p) => p.trim().split(":"));
  const results = await Promise.allSettled(watchlist.map(([s, tf]) => runForSymbol(s, tf ?? "15m")));
  return NextResponse.json(
    results.map((r, i) =>
      r.status === "fulfilled"
        ? { pair: watchlist[i].join(":"), detected: r.value.signal.signal_detected, notified: r.value.notified, duplicate: r.value.duplicate, latency_ms: r.value.latency_ms }
        : { pair: watchlist[i].join(":"), error: String(r.reason) },
    ),
  );
}
