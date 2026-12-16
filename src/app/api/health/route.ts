import { NextResponse } from "next/server";
import { queryOne } from "@/server/db";
import { env } from "@/server/env";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    env();
  } catch (error) {
    console.error("health.config", error instanceof Error && error.message);
    return NextResponse.json({ status: "error", configuration: "invalid" }, { status: 503 });
  }
  try {
    await queryOne(`SELECT o.password_hash, r.security_code, r.player_id FROM organizers o, registrations r, tournaments t, event_finance_archive a LIMIT 0`);
    return NextResponse.json({ status: "ok", database: "ok" });
  } catch (error) {
    console.error("health.database", error instanceof Error && error.name);
    return NextResponse.json({ status: "error", database: "unavailable" }, { status: 503 });
  }
}
