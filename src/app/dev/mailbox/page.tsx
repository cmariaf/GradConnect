import { desc } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Badge, Card } from "@/components/ui";
import { db } from "@/db";
import { outbox } from "@/db/schema";
import { isProduction } from "@/lib/config";
import { emailConfigured } from "@/lib/mailer";
import { timeAgo } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Development-only inbox showing emails that would have been sent. */
export default async function DevMailbox() {
  if (isProduction || emailConfigured()) notFound();
  const mails = await db.select().from(outbox).orderBy(desc(outbox.createdAt)).limit(50);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Development mailbox</h1>
      <p className="mt-1 text-sm text-muted">
        SMTP isn&apos;t configured, so emails are captured here instead of being sent. This page doesn&apos;t exist in production.
      </p>
      <ul className="mt-6 space-y-4">
        {mails.map((m) => (
          <li key={m.id}>
            <Card className="p-5" data-testid="mail">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <Badge>{m.kind}</Badge>
                <span>to {m.to}</span>
                {m.cc && <span>cc {m.cc}</span>}
                {m.replyTo && <span>reply-to {m.replyTo}</span>}
                <span className="ml-auto">{timeAgo(m.createdAt)}</span>
              </div>
              <h2 className="mt-2 font-semibold">{m.subject}</h2>
              <pre className="prose-plain mt-3 font-sans text-sm leading-relaxed">{m.text}</pre>
            </Card>
          </li>
        ))}
        {mails.length === 0 && <p className="text-sm text-muted">No emails yet.</p>}
      </ul>
    </div>
  );
}
