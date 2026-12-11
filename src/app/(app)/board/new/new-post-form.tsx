"use client";

import { useActionState, useState } from "react";
import { CharCount, SubmitButton } from "@/components/client";
import { Alert, Field, Input, Textarea } from "@/components/ui";
import { createPostAction } from "@/lib/actions/community";

export function NewPostForm({ initialTitle }: { initialTitle: string }) {
  const [state, action] = useActionState(createPostAction, undefined);
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState("");
  return (
    <form action={action} className="space-y-5">
      <Field label="Your question" htmlFor="title" hint={<span className="flex justify-end"><CharCount value={title} max={140} /></span>}>
        <Input
          id="title"
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={5}
          maxLength={140}
          placeholder="Anyone know how to analyze spectral flow data in OMIQ?"
          autoFocus
        />
      </Field>
      <Field label="Details" htmlFor="body" hint={<span className="flex justify-end"><CharCount value={body} max={4000} /></span>}>
        <Textarea
          id="body"
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
          minLength={10}
          maxLength={4000}
          rows={7}
          placeholder="What are you trying to do, what have you tried, and what kind of help would be useful?"
        />
      </Field>
      <Field label="Tags" htmlFor="tags" optional hint="Comma-separated, up to 5 — e.g. Flow cytometry, Mouse, R">
        <Input id="tags" name="tags" maxLength={220} placeholder="Flow cytometry, OMIQ" />
      </Field>
      <p className="text-xs text-muted">
        Don&apos;t share patient information, unpublished data you&apos;re not allowed to share, or anything confidential.
      </p>
      {state?.error && <Alert>{state.error}</Alert>}
      <div className="flex justify-end">
        <SubmitButton pendingText="Posting…">Post question</SubmitButton>
      </div>
    </form>
  );
}
