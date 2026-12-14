"use client";

import { startTransition, useActionState, useState } from "react";
import { SubmitButton, Switch, useActionToast } from "@/components/client";
import { SkillEditor, type CatalogSkill, type EditableSkill } from "@/components/skill-editor";
import { Alert, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { saveProfileAction } from "@/lib/actions/profile";
import config from "../../gradconnect.config";

export type ProfileFormValues = {
  name: string;
  pronouns: string;
  role: string;
  programYear: number | null;
  program: string;
  department: string;
  lab: string;
  bio: string;
  bookingUrl: string;
  availableMentoring: boolean;
  availableCollaboration: boolean;
  takingStudents: boolean;
  availabilityNote: string;
  showEmail: boolean;
  skills: EditableSkill[];
};

export function ProfileForm({
  initial,
  catalog,
  email,
  mode,
}: {
  initial: ProfileFormValues;
  catalog: CatalogSkill[];
  email: string;
  mode: "onboarding" | "edit";
}) {
  const [state, action, isPending] = useActionState(saveProfileAction, undefined);
  useActionToast(state);
  const [role, setRole] = useState(initial.role);
  const programs: readonly string[] = config.programs;
  const programIsOther = initial.program !== "" && !programs.includes(initial.program);
  const [program, setProgram] = useState(programIsOther ? "__other" : initial.program);
  const [skills, setSkills] = useState<EditableSkill[]>(initial.skills);
  const [mentoring, setMentoring] = useState(initial.availableMentoring);
  const [collab, setCollab] = useState(initial.availableCollaboration);
  const [showEmail, setShowEmail] = useState(initial.showEmail);
  const roleInfo = config.roles.find((r) => r.key === role);

  return (
    <form
      // Submit manually instead of via `action={...}`: React resets a form after its
      // action runs, which would snap fields back to the stale values from page load.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-6"
    >
      <input type="hidden" name="skills" value={JSON.stringify(skills)} />

      <Section title="About you" description="This is what people see when they find you.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="name">
            <Input id="name" name="name" defaultValue={initial.name} required minLength={2} maxLength={80} autoComplete="name" />
          </Field>
          <Field label="Pronouns" htmlFor="pronouns" optional>
            <Input id="pronouns" name="pronouns" defaultValue={initial.pronouns} maxLength={30} placeholder="e.g. she/her" />
          </Field>
          <Field label="Position" htmlFor="role">
            <Select id="role" name="role" value={role} onChange={(e) => setRole(e.target.value)} required>
              {config.roles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </Select>
          </Field>
          {role === "faculty" && (
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-medium">Taking students?</legend>
              <p className="mt-0.5 text-xs text-muted">
                Shows an &ldquo;Accepting students&rdquo; badge on your profile so students looking for a rotation or thesis lab can find you. You can change it any time.
              </p>
              <div className="mt-2 flex gap-2">
                {[
                  { v: "yes", label: "Yes" },
                  { v: "no", label: "No" },
                ].map((o) => (
                  <label
                    key={o.v}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-card px-4 py-2 text-sm font-medium has-[:checked]:border-brand has-[:checked]:bg-brand/10"
                  >
                    <input
                      type="radio"
                      name="takingStudents"
                      value={o.v}
                      required
                      defaultChecked={mode === "edit" && initial.role === "faculty" ? (o.v === "yes") === initial.takingStudents : undefined}
                      className="size-4 accent-[var(--brand)]"
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {roleInfo?.hasYear ? (
            <Field label="Year in program" htmlFor="programYear">
              <Select id="programYear" name="programYear" defaultValue={initial.programYear ?? ""}>
                <option value="">Prefer not to say</option>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <input type="hidden" name="programYear" value="" />
          )}
          <Field label="Graduate program" htmlFor="program" optional>
            <Select id="program" name="program" value={program} onChange={(e) => setProgram(e.target.value)}>
              <option value="">None / not applicable</option>
              {programs.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
              <option value="__other">Other…</option>
            </Select>
          </Field>
          {program === "__other" && (
            <Field label="Program name" htmlFor="programOther">
              <Input id="programOther" name="programOther" defaultValue={programIsOther ? initial.program : ""} maxLength={100} required />
            </Field>
          )}
          <Field label="Department" htmlFor="department" optional>
            <Input id="department" name="department" list="departments" defaultValue={initial.department} maxLength={100} />
            <datalist id="departments">
              {config.departmentSuggestions.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
          <Field label="Lab" htmlFor="lab" optional hint='Usually your PI’s last name, e.g. "Chen". We’ll write "the Chen lab".'>
            <Input id="lab" name="lab" defaultValue={initial.lab} maxLength={100} />
          </Field>
        </div>
        <Field label="About you" htmlFor="bio" optional hint="Your research in a sentence or two, and what you enjoy helping with.">
          <Textarea id="bio" name="bio" defaultValue={initial.bio} maxLength={1000} rows={3} />
        </Field>
      </Section>

      <Section
        title="What you can help with"
        description="Add techniques, models, software and research areas. For each, choose your level and whether you're open to mentoring others in it, collaborating on it, or both."
      >
        <SkillEditor catalog={catalog} value={skills} onChange={setSkills} />
      </Section>

      <Section title="Availability" description="Turn these off any time you're busy (quals, writing, vacation). You'll stay searchable, but people can't send requests.">
        <div className="space-y-4">
          <Switch
            name="availableMentoring"
            checked={mentoring}
            onChange={setMentoring}
            label="Open to mentoring"
            description="Teach someone a technique or help them get started."
          />
          <Switch
            name="availableCollaboration"
            checked={collab}
            onChange={setCollab}
            label="Open to collaborations"
            description="Offer your skills or services on someone else's project."
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Availability note" htmlFor="availabilityNote" optional>
            <Input
              id="availabilityNote"
              name="availabilityNote"
              defaultValue={initial.availabilityNote}
              maxLength={200}
              placeholder="e.g. Usually free Tue/Thu afternoons"
            />
          </Field>
          <Field label="Booking link" htmlFor="bookingUrl" optional hint="Calendly, Microsoft Bookings, etc.">
            <Input id="bookingUrl" name="bookingUrl" type="url" defaultValue={initial.bookingUrl} placeholder="https://" />
          </Field>
        </div>
      </Section>

      <Section title="Privacy">
        <Switch
          name="showEmail"
          checked={showEmail}
          onChange={setShowEmail}
          label="Show my email address on my profile"
          description={`Only signed-in members can see profiles. Even when hidden, people can still reach you through requests and messages. Your email: ${email}`}
        />
      </Section>

      {state?.error && <Alert>{state.error}</Alert>}
      <div className="sticky bottom-20 z-10 flex items-center justify-between gap-3 rounded-2xl border border-line bg-card/90 p-3 shadow-lg backdrop-blur md:bottom-4">
        <p className="pl-2 text-xs text-muted">
          {skills.length === 0 ? "Tip: add at least one skill so people can find you." : `${skills.length} skill${skills.length === 1 ? "" : "s"} listed`}
        </p>
        <SubmitButton size="lg" pendingText="Saving…" pending={isPending}>
          {mode === "onboarding" ? "Create my profile" : "Save changes"}
        </SubmitButton>
      </div>
    </form>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {children}
    </Card>
  );
}
