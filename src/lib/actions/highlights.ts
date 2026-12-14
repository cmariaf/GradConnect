"use server";

import { and, eq, gt, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { highlights } from "@/db/schema";
import { actionUser } from "@/lib/auth";
import { lookupPaper } from "@/lib/highlights";
import { assertUuid } from "@/lib/ids";
import { str } from "@/lib/validation";
import type { FormState } from "./auth";

export async function sharePaperAction(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await actionUser();
  const link = str(form.get("link")).slice(0, 500);
  const summary = str(form.get("summary")).replace(/\s+/g, " ").trim().slice(0, 220);

  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(highlights)
    .where(and(eq(highlights.sharedBy, me.id), gt(highlights.createdAt, dayAgo)));
  if (count >= 10) return { error: "You've shared a lot of papers today. Please try again tomorrow." };

  const found = await lookupPaper(link);
  if ("error" in found) return { error: found.error };
  const { paper } = found;

  const existing = await db.query.highlights.findFirst({ where: eq(highlights.key, paper.key) });
  if (existing) {
    // Already listed (e.g. imported automatically): add the member's summary and credit them.
    await db
      .update(highlights)
      .set({
        summary: summary || existing.summary,
        sharedBy: existing.sharedBy ?? me.id,
        source: existing.source === "pubmed" ? "member" : existing.source,
      })
      .where(eq(highlights.id, existing.id));
  } else {
    await db.insert(highlights).values({ ...paper, source: "member", summary, sharedBy: me.id });
  }
  revalidatePath("/");
  revalidatePath("/highlights");
  return { ok: true, message: existing ? "Thanks! That paper was already listed; we added your note." : "Thanks! Your paper is now on the home page. 🎉" };
}

/** Admins can hide any highlight; members can remove papers they shared. */
export async function hideHighlightAction(id: string) {
  const me = await actionUser();
  assertUuid(id);
  const h = await db.query.highlights.findFirst({ where: eq(highlights.id, id) });
  if (!h) return { ok: true };
  if (!me.isAdmin && h.sharedBy !== me.id) return { error: "Only admins can remove this." };
  await db.update(highlights).set({ hidden: true }).where(eq(highlights.id, id));
  revalidatePath("/");
  revalidatePath("/highlights");
  return { ok: true };
}
