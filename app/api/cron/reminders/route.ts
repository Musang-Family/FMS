import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest, processDueReminders } from "@/lib/reminders";

export async function GET(req: NextRequest) {
  const auth = isAuthorizedCronRequest(
    req.headers.get("authorization"),
    req.nextUrl.hostname
  );
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Unauthorized", details: auth.reason },
      { status: 401 }
    );
  }

  try {
    const result = await processDueReminders();
    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error processing reminder cron:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return GET(req);
}
