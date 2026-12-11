"use client";

import { Check, Mail, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/client";
import { Button, buttonClass, Textarea } from "@/components/ui";
import {
  cancelRequestAction,
  confirmMeetingAction,
  logMeetingAction,
  respondToRequestAction,
} from "@/lib/actions/requests";

export function RequestActions({
  id,
  status,
  incoming,
  otherName,
  otherEmail,
  topic,
  bookingUrl,
}: {
  id: string;
  status: string;
  incoming: boolean;
  otherName: string;
  otherEmail: string;
  topic: string;
  bookingUrl: string;
}) {
  const [responding, setResponding] = useState<null | "accept" | "decline">(null);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const mail = otherEmail ? (
    <a href={`mailto:${otherEmail}?subject=${encodeURIComponent(`Re: ${topic}`)}`} className={buttonClass("ghost", "sm")}>
      <Mail className="size-4" /> Email {otherName}
    </a>
  ) : null;

  if (incoming && status === "pending") {
    if (responding) {
      return (
        <div className="space-y-2">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={600}
            rows={2}
            autoFocus
            aria-label="Optional note"
            placeholder={
              responding === "accept"
                ? "Optional: suggest times or next steps (sent by email)"
                : "Optional: a short note, e.g. suggest someone else who could help"
            }
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={responding === "accept" ? "primary" : "danger"}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await respondToRequestAction(id, responding === "accept", note);
                  if (res && "error" in res && res.error) toast.error(res.error);
                  else {
                    toast.success(responding === "accept" ? `Accepted — we let ${otherName} know.` : "Declined politely.");
                    router.refresh();
                  }
                })
              }
            >
              {responding === "accept" ? "Send acceptance" : "Send decline"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setResponding(null)}>
              Cancel
            </Button>
          </div>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setResponding("accept")}>
          <Check className="size-4" /> Accept
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setResponding("decline")}>
          <X className="size-4" /> Decline
        </Button>
        {mail}
      </div>
    );
  }

  if (status === "accepted") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton
          action={() => logMeetingAction(id)}
          variant="primary"
          confirm={incoming ? `Mark your meeting with ${otherName} as completed? We'll ask ${otherName} to confirm.` : `Confirm you met with ${otherName}?`}
          success={incoming ? `Thanks! We asked ${otherName} to confirm.` : "Marked as completed — thank you!"}
        >
          <Check className="size-4" /> We met — mark completed
        </ActionButton>
        {mail}
        {bookingUrl && (
          <a href={bookingUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("ghost", "sm")}>
            Book a time
          </a>
        )}
        {!incoming && (
          <ActionButton action={() => cancelRequestAction(id)} variant="ghost" confirm="Cancel this request?" success="Request cancelled.">
            Cancel request
          </ActionButton>
        )}
      </div>
    );
  }

  if (status === "awaiting_confirmation") {
    if (incoming) return <p className="text-sm text-muted">Waiting for {otherName} to confirm the meeting.</p>;
    return (
      <div className="space-y-2">
        <p className="text-sm">{otherName} says you met. Can you confirm?</p>
        <div className="flex flex-wrap gap-2">
          <ActionButton action={() => confirmMeetingAction(id, true)} variant="primary" success={`Thanks! ${otherName} gets credit for helping you.`}>
            <Check className="size-4" /> Yes, we met
          </ActionButton>
          <ActionButton action={() => confirmMeetingAction(id, false)} variant="secondary" success="Got it — moved back to accepted.">
            Not yet
          </ActionButton>
        </div>
      </div>
    );
  }

  if (!incoming && status === "pending") {
    return (
      <div className="flex flex-wrap gap-2">
        <ActionButton action={() => cancelRequestAction(id)} variant="ghost" confirm="Cancel this request?" success="Request cancelled.">
          Cancel request
        </ActionButton>
      </div>
    );
  }

  return mail ? <div className="flex gap-2">{mail}</div> : null;
}
