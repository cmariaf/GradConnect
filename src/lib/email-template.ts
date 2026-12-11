import { config, getRole } from "./config";
import { firstName, joinList, ordinal } from "./utils";

export interface TemplatePerson {
  name: string;
  email: string;
  role: string;
  programYear: number | null;
  program: string;
  lab: string;
}

export interface RequestEmailInput {
  kind: "mentoring" | "collaboration";
  requester: TemplatePerson;
  recipient: { name: string };
  /** Recipient's skill names; the chosen topic is listed first if present. */
  recipientSkills: string[];
  topic: string;
  project: string;
  note?: string;
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? values[key] : match));
}

export function describeRequester(p: TemplatePerson): string {
  const role = getRole(p.role);
  const year = role.hasYear && p.programYear && p.programYear > 0 ? ordinal(p.programYear) : "";
  let intro = fill(role.intro, { year, program: p.program.trim() }).replace(/\s{2,}/g, " ").trim();
  // Without a year, "a year PhD student" -> "a PhD student"
  if (!year) intro = intro.replace(/^(an?)\s+year\s+/i, "$1 ");
  return fixArticle(intro);
}

/** Makes a leading "a"/"an" agree with the next word ("an 8th", "a 2nd", "an Immunology"). */
export function fixArticle(phrase: string): string {
  const m = /^(an?)\s+(\S+)/i.exec(phrase);
  if (!m) return phrase;
  const word = m[2];
  const useAn = /^\d/.test(word) ? /^(8|11|18)(\D|$)/.test(word) || /^8\d/.test(word) : /^[aeiou]/i.test(word);
  return phrase.replace(/^an?/i, useAn ? "an" : "a");
}

export function labPhrase(lab: string): string {
  const l = lab.trim();
  if (!l) return "";
  return /\blab(oratory)?\b/i.test(l) ? ` in the ${l}` : ` in the ${l} lab`;
}

export function pickSkills(skills: string[], topic: string, max = 3): string[] {
  const t = topic.trim().toLowerCase();
  const ordered = [...skills].sort((a, b) => Number(b.toLowerCase() === t) - Number(a.toLowerCase() === t));
  return ordered.slice(0, max);
}

export function renderRequestEmail(input: RequestEmailInput): { subject: string; text: string } {
  const tpl = config.requestEmail;
  const topic = input.topic.trim();
  const skills = pickSkills(input.recipientSkills, topic);
  const values: Record<string, string> = {
    appName: config.appName,
    topic,
    recipientFirstName: firstName(input.recipient.name) || "there",
    requesterName: input.requester.name.trim(),
    requesterIntro: describeRequester(input.requester),
    requesterLab: labPhrase(input.requester.lab),
    recipientSkills: skills.length ? joinList(skills) : topic,
    project: input.project.trim().replace(/[.\s]+$/, ""),
    extraNote: (input.note ?? "").trim(),
  };
  values.requestKindPhrase = fill(tpl.kindPhrase[input.kind], values);

  const subject = fill(tpl.subject[input.kind], values).replace(/\s+/g, " ").trim();
  const text = fill(tpl.body, values)
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { subject, text };
}
