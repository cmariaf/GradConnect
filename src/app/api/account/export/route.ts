import { eq, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { messages, posts, replies, requests } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { userSkillList } from "@/lib/catalog";

/** "Download my data" — everything the app stores that this person wrote or owns. */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [skills, reqs, myPosts, myReplies, myMessages] = await Promise.all([
    userSkillList(me.id),
    db.select().from(requests).where(or(eq(requests.requesterId, me.id), eq(requests.recipientId, me.id))),
    db.select().from(posts).where(eq(posts.authorId, me.id)),
    db.select().from(replies).where(eq(replies.authorId, me.id)),
    db.select().from(messages).where(eq(messages.senderId, me.id)),
  ]);
  const profile = { ...me } as Partial<typeof me>;
  delete profile.isAdmin;
  delete profile.status;
  const data = { exportedAt: new Date().toISOString(), profile, skills, requests: reqs, posts: myPosts, replies: myReplies, messagesSent: myMessages };
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
