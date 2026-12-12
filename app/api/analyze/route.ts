import { NextResponse } from "next/server";
import { z } from "zod";
import { run, runForSymbol } from "@/lib/pipeline";
import { authorized } from "@/lib/auth";

export const maxDuration = 60;

const Body = z.union([
  z.object({ symbol: z.string(), timeframe: z.string().default("15m") }),
  z.object({ market_data: z.any() }),
]);

export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "body inválido" }, { status: 400 });
  try {
    const b = parsed.data;
    const result = "market_data" in b ? await run(b.market_data) : await runForSymbol(b.symbol, b.timeframe);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
