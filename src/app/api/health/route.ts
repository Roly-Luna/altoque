import { NextResponse } from "next/server";
import { queryOne } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await queryOne(`SELECT 1`);
    return NextResponse.json({ status: "ok", database: "ok" });
  } catch {
    return NextResponse.json({ status: "error", database: "unreachable" }, { status: 503 });
  }
}
