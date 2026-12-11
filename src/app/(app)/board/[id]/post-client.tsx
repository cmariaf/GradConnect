"use client";

import { CheckCircle2, Flag, MessageCircle, Trash2 } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { ActionButton, SubmitButton } from "@/components/client";
import { ReportDialog } from "@/components/profile-actions";
import { Alert, Button, Textarea } from "@/components/ui";
import {
  createReplyAction,
  deletePostAction,
  deleteReplyAction,
  markSolvedAction,
  startConversationAction,
} from "@/lib/actions/community";

export function PostControls({ postId, isAuthor, isAdmin, solved }: { postId: string; isAuthor: boolean; isAdmin: boolean; solved: boolean }) {
  const [reporting, setReporting] = useState(false);
  return (
    <div className="flex shrink-0 gap-1">
      {isAuthor && (
        <ActionButton action={() => markSolvedAction(postId, null)} variant="ghost" success={solved ? "Reopened." : "Marked as solved."}>
          <CheckCircle2 className="size-4" /> {solved ? "Reopen" : "Mark solved"}
        </ActionButton>
      )}
      {(isAuthor || isAdmin) && (
        <ActionButton action={() => deletePostAction(postId)} variant="ghost" confirm="Delete this question?" title="Delete">
          <Trash2 className="size-4" />
          <span className="sr-only">Delete</span>
        </ActionButton>
      )}
      {!isAuthor && (
        <Button variant="ghost" size="sm" onClick={() => setReporting(true)} title="Report">
          <Flag className="size-4" />
          <span className="sr-only">Report</span>
        </Button>
      )}
      {reporting && <ReportDialog targetType="post" targetId={postId} onClose={() => setReporting(false)} />}
    </div>
  );
}

export function ReplyControls({
  postId,
  replyId,
  authorId,
  canAccept,
  accepted,
  canDelete,
  isMine,
}: {
  postId: string;
  replyId: string;
  authorId: string;
  canAccept: boolean;
  accepted: boolean;
  canDelete: boolean;
  isMine: boolean;
}) {
  const [reporting, setReporting] = useState(false);
  return (
    <div className="-ml-2 mt-2 flex flex-wrap gap-1">
      {canAccept && !accepted && (
        <ActionButton action={() => markSolvedAction(postId, replyId)} variant="ghost" success="Marked as the accepted answer. Thanks!">
          <CheckCircle2 className="size-4" /> Accept answer
        </ActionButton>
      )}
      {!isMine && (
        <form action={startConversationAction.bind(null, authorId)}>
          <Button type="submit" variant="ghost" size="sm">
            <MessageCircle className="size-4" /> Message
          </Button>
        </form>
      )}
      {canDelete && (
        <ActionButton action={() => deleteReplyAction(replyId)} variant="ghost" confirm="Delete this reply?" success="Reply deleted.">
          <Trash2 className="size-4" /> Delete
        </ActionButton>
      )}
      {!isMine && (
        <Button variant="ghost" size="sm" onClick={() => setReporting(true)}>
          <Flag className="size-4" /> Report
        </Button>
      )}
      {reporting && <ReportDialog targetType="reply" targetId={replyId} onClose={() => setReporting(false)} />}
    </div>
  );
}

export function ReplyForm({ postId }: { postId: string }) {
  const [state, action] = useActionState(createReplyAction, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="postId" value={postId} />
      <label htmlFor="reply" className="text-sm font-medium">
        Your answer
      </label>
      <Textarea id="reply" name="body" required maxLength={4000} rows={4} placeholder="Share what you know, or offer to talk by message." />
      {state?.error && <Alert>{state.error}</Alert>}
      <div className="flex justify-end">
        <SubmitButton pendingText="Posting…">Post reply</SubmitButton>
      </div>
    </form>
  );
}
