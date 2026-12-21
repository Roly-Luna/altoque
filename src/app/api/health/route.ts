import { NextResponse } from "next/server";
import { queryOne } from "@/server/db";
import { configIssues, optionalFeatures } from "@/server/env";

export const dynamic = "force-dynamic";

// `config` lista solo los NOMBRES de las variables que faltan: sirve para diagnosticar un deploy.
export async function GET() {
  const config = configIssues();
  try {
    await queryOne(`SELECT 1 FROM app_settings`);
    return NextResponse.json({ status: "ok", database: "ok", config: config.length ? { missing: config } : "ok", features: optionalFeatures() });
  } catch {
    return NextResponse.json({ status: "error", database: "unreachable", config: config.length ? { missing: config } : "ok" }, { status: 503 });
  }
}
