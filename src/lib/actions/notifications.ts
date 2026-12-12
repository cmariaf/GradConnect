"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { notifications, pushSubscriptions } from "@/db/schema";
import { actionUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { pushConfigured, sendPushToUsers } from "@/lib/push";

export async function markAllNotificationsReadAction() {
  const me = await actionUser();
  await db
    .update(notifications)
    .set({ readAt: sql`now()` })
    .where(and(eq(notifications.userId, me.id), isNull(notifications.readAt)));
  revalidatePath("/", "layout");
  return { ok: true };
}

const subscriptionInput = z.object({
  endpoint: z.string().url().max(1000).startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export async function savePushSubscriptionAction(sub: unknown) {
  const me = await actionUser();
  const parsed = subscriptionInput.safeParse(sub);
  if (!parsed.success) return { error: "This device's notification settings could not be saved." };
  const { endpoint, keys } = parsed.data;
  await db
    .insert(pushSubscriptions)
    .values({ userId: me.id, endpoint, p256dh: keys.p256dh, auth: keys.auth })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { userId: me.id, p256dh: keys.p256dh, auth: keys.auth },
    });
  return { ok: true };
}

export async function deletePushSubscriptionAction(endpoint: string) {
  const me = await actionUser();
  if (typeof endpoint !== "string") return { ok: true };
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, me.id), eq(pushSubscriptions.endpoint, endpoint)));
  return { ok: true };
}

export async function sendTestPushAction() {
  const me = await actionUser();
  if (!pushConfigured()) return { error: "Phone notifications aren't set up on this site yet." };
  await sendPushToUsers([me.id], {
    title: `${config.appName} test`,
    body: "Notifications are working on this device. 🎉",
    url: "/notifications",
    tag: "test",
  });
  return { ok: true, message: "Test notification sent." };
}
