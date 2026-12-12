import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { unreadNotificationCount } from "@/lib/counts";

export const dynamic = "force-dynamic";

/** Polled by the bell in the menu so the count stays fresh without reloading. */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ count: await unreadNotificationCount(me.id) }, { headers: { "Cache-Control": "no-store" } });
}
