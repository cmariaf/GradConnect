import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listMessages, loadConversation, markRead } from "@/lib/messages";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: RouteContext<"/api/messages/[id]">) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const loaded = await loadConversation(id, me.id);
  if (!loaded) return NextResponse.json({ error: "not found" }, { status: 404 });
  const afterRaw = new URL(req.url).searchParams.get("after");
  const after = afterRaw ? new Date(afterRaw) : undefined;
  const msgs = await listMessages(id, after && !Number.isNaN(after.getTime()) ? after : undefined);
  if (msgs.some((m) => m.senderId !== me.id)) await markRead(id, me.id, loaded.conv.userA === me.id);
  return NextResponse.json({ messages: msgs }, { headers: { "Cache-Control": "no-store" } });
}
