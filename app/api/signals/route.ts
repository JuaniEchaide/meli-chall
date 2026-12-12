import { NextResponse } from "next/server";
import { recentSignals, dbConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!dbConfigured()) return NextResponse.json({ signals: [], warning: "DATABASE_URL no configurado" });
  const only = new URL(req.url).searchParams.get("detected") === "1";
  return NextResponse.json({ signals: await recentSignals(50, only) });
}
