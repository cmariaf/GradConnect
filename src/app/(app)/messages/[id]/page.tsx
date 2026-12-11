import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { listMessages, loadConversation, markRead } from "@/lib/messages";
import { isBlockedBetween } from "@/lib/relations";
import { ChatThread } from "./chat-thread";

export const metadata: Metadata = { title: "Conversation" };

export default async function ConversationPage({ params }: PageProps<"/messages/[id]">) {
  const me = await requireUser();
  const { id } = await params;
  const loaded = await loadConversation(id, me.id);
  if (!loaded) notFound();
  const { conv, other } = loaded;
  const msgs = await listMessages(conv.id);
  await markRead(conv.id, me.id, conv.userA === me.id);
  const blocked = await isBlockedBetween(me.id, other.id);
  const canSend = !blocked && other.status === "active";

  return (
    <div className="mx-auto flex h-[calc(100dvh-11rem)] max-w-3xl flex-col md:h-[calc(100dvh-8rem)]">
      <div className="flex items-center gap-3 border-b border-line pb-4">
        <Link href="/messages" className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-fg" aria-label="Back to messages">
          <ArrowLeft className="size-5" />
        </Link>
        <Avatar name={other.name} size={40} />
        <div className="min-w-0">
          {other.status === "active" ? (
            <Link href={`/people/${other.id}`} className="font-semibold hover:text-brand">
              {other.name}
            </Link>
          ) : (
            <span className="font-semibold">{other.name}</span>
          )}
        </div>
      </div>
      <ChatThread
        conversationId={conv.id}
        meId={me.id}
        otherId={other.id}
        initial={msgs}
        canSend={canSend}
        disabledReason={blocked ? "You can't message this person." : "This person is no longer a member."}
      />
    </div>
  );
}
