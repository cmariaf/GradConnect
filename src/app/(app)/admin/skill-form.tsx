"use client";

import { useActionState } from "react";
import { SubmitButton, useActionToast } from "@/components/client";
import { CATEGORY_SINGULAR } from "@/components/skill-editor";
import { Alert, Input, Select } from "@/components/ui";
import { saveSkillAction } from "@/lib/actions/admin";

export function SkillForm({ skill }: { skill?: { id: string; name: string; category: string; aliases: string } }) {
  const [state, action] = useActionState(saveSkillAction, undefined);
  useActionToast(state);
  return (
    <form action={action} className="space-y-2">
      {skill && <input type="hidden" name="id" value={skill.id} />}
      <Input name="name" defaultValue={skill?.name} placeholder="Name" required maxLength={60} aria-label="Skill name" />
      <Select name="category" defaultValue={skill?.category ?? "technique"} aria-label="Category">
        {Object.entries(CATEGORY_SINGULAR).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </Select>
      <Input name="aliases" defaultValue={skill?.aliases} placeholder="Aliases, comma-separated (e.g. IHC)" aria-label="Aliases" />
      {state?.error && <Alert>{state.error}</Alert>}
      <SubmitButton size="sm" pendingText="Saving…">
        {skill ? "Save & mark curated" : "Add skill"}
      </SubmitButton>
    </form>
  );
}
