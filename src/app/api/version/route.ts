import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** The version of the code this server is running. Compared against the open page's version. */
export function GET() {
  return NextResponse.json({ version: process.env.NEXT_PUBLIC_APP_VERSION ?? "" }, { headers: { "Cache-Control": "no-store" } });
}
