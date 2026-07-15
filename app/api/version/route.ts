import { NextResponse } from "next/server";
import pkg from "@/package.json";

export const dynamic = "force-dynamic";

// Public health/version endpoint. Excluded from auth in `proxy.ts` so it can be
// hit without a session — handy for uptime checks and verifying a deploy landed.
export async function GET() {
  return NextResponse.json({
    app: pkg.name,
    version: pkg.version,
    status: "ok",
    time: new Date().toISOString(),
  });
}
