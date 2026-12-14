"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { actionUser } from "@/lib/auth";
import { releases } from "@/lib/whats-new";

export async function markUpdateSeenAction(id: string) {
  const me = await actionUser();
  if (!releases.some((r) => r.id === id)) return { error: "Unknown update." };
  await db.update(users).set({ lastSeenUpdate: id }).where(eq(users.id, me.id));
  return { ok: true };
}
