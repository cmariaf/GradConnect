"use client";

import { Flag, Loader2, SendHorizontal } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ReportDialog } from "@/components/profile-actions";
import { Button } from "@/components/ui";
import { sendMessageAction } from "@/lib/actions/community";
import { cn } from "@/lib/utils";

type Msg = { id: string; body: string; senderId: string; createdAt: string; hidden?: boolean };

const POLL_MS = 4000;

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 864e5);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

export function ChatThread({
  conversationId,
  meId,
  initial,
  canSend,
  disabledReason,
}: {
  conversationId: string;
  meId: string;
  otherId: string;
  initial: Msg[];
  canSend: boolean;
  disabledReason: string;
}) {
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [reporting, setReporting] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const lastAt = useRef(initial.at(-1)?.createdAt);

  const merge = useCallback((incoming: Msg[]) => {
    if (!incoming.length) return;
    setMsgs((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const add = incoming.filter((m) => !seen.has(m.id));
      if (!add.length) return prev;
      const next = [...prev, ...add].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      lastAt.current = next.at(-1)?.createdAt;
      return next;
    });
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      if (document.visibilityState === "visible") {
        try {
          const url = `/api/messages/${conversationId}${lastAt.current ? `?after=${encodeURIComponent(lastAt.current)}` : ""}`;
          const res = await fetch(url, { cache: "no-store" });
          if (res.ok) merge(((await res.json()) as { messages: Msg[] }).messages);
        } catch {
          /* offline — try again next tick */
        }
      }
      if (!stopped) timer = setTimeout(poll, POLL_MS);
    };
    timer = setTimeout(poll, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [conversationId, merge]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 200;
    if (nearBottom || msgs.at(-1)?.senderId === meId) bottom.current?.scrollIntoView({ block: "end" });
  }, [msgs, meId]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, []);

  function send() {
    const body = text.trim();
    if (!body || pending) return;
    start(async () => {
      const res = await sendMessageAction(conversationId, body);
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      if ("message" in res && res.message) merge([res.message]);
      setText("");
    });
  }

  return (
    <>
      <div ref={scroller} className="flex-1 space-y-1.5 overflow-y-auto py-4" aria-live="polite">
        {msgs.length === 0 && <p className="py-10 text-center text-sm text-muted">Say hello 👋</p>}
        {msgs.map((m, i) => {
          const mine = m.senderId === meId;
          const showDay = i === 0 || dayLabel(msgs[i - 1].createdAt) !== dayLabel(m.createdAt);
          return (
            <div key={m.id}>
              {showDay && <div className="my-4 text-center text-xs font-medium text-muted">{dayLabel(m.createdAt)}</div>}
              <div className={cn("group flex items-end gap-1.5", mine ? "justify-end" : "justify-start")}>
                {!mine && !m.hidden && (
                  <button
                    type="button"
                    onClick={() => setReporting(m.id)}
                    className="order-2 rounded p-1 text-muted opacity-0 transition hover:text-fg group-hover:opacity-100 focus:opacity-100"
                    aria-label="Report message"
                  >
                    <Flag className="size-3.5" />
                  </button>
                )}
                <div
                  className={cn(
                    "prose-plain max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
                    mine ? "rounded-br-md bg-brand text-brand-fg" : "rounded-bl-md border border-line bg-card",
                    m.hidden && "italic opacity-60",
                  )}
                  title={new Date(m.createdAt).toLocaleString()}
                >
                  {m.body}
                  <span className={cn("ml-2 inline-block text-[10px]", mine ? "text-white/70" : "text-muted")}>
                    {new Date(m.createdAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {canSend ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-end gap-2 border-t border-line pt-3"
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder="Write a message…  (Shift+Enter for a new line)"
            aria-label="Message"
            className="max-h-40 min-h-11 flex-1 resize-none rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15 [field-sizing:content]"
          />
          <Button type="submit" className="h-11 w-11 shrink-0 p-0" disabled={pending || !text.trim()} aria-label="Send">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
          </Button>
        </form>
      ) : (
        <p className="border-t border-line pt-4 text-center text-sm text-muted">{disabledReason}</p>
      )}
      {reporting && <ReportDialog targetType="message" targetId={reporting} onClose={() => setReporting(null)} />}
    </>
  );
}
