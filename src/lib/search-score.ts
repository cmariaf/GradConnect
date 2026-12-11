/** Pure search-ranking logic (no database), so it can be unit tested. */

export interface ScoredSkill {
  name: string;
  category: string;
  aliases: string[];
  level: "familiar" | "proficient" | "expert";
  canMentor: boolean;
  canCollaborate: boolean;
}

export interface ScoredProfile {
  name: string;
  department: string;
  lab: string;
  program: string;
  bio: string;
}

const STOPWORDS = new Set([
  "a", "an", "and", "the", "of", "in", "on", "for", "to", "with", "who", "can", "help", "me", "my",
  "how", "do", "does", "is", "are", "anyone", "someone", "knows", "know", "using", "use", "or", "at", "by",
]);

export function tokenize(q: string): string[] {
  const tokens = q
    .toLowerCase()
    .split(/[\s,;/|]+/)
    .map((t) => t.replace(/^[^\p{L}\p{N}+#]+|[^\p{L}\p{N}+#]+$/gu, ""))
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
  return [...new Set(tokens)].slice(0, 12);
}

const LEVEL_BONUS = { familiar: 0, proficient: 1, expert: 2 } as const;

export function scoreProfile(
  profile: ScoredProfile,
  skills: ScoredSkill[],
  tokens: string[],
  rawQuery: string,
  kind: "mentoring" | "collaboration" | "any" = "any",
): { score: number; matchedSkills: Set<string> } {
  const matchedSkills = new Set<string>();
  if (tokens.length === 0) return { score: 1, matchedSkills };

  const phrase = rawQuery.trim().toLowerCase();
  let score = 0;
  let tokensMatched = 0;

  const relevant = (s: ScoredSkill) =>
    kind === "any" ? true : kind === "mentoring" ? s.canMentor : s.canCollaborate;

  // Whole-phrase match on a skill name or alias ("flow cytometry", "single-cell rna-seq").
  if (phrase.length >= 2) {
    for (const s of skills) {
      const names = [s.name, ...s.aliases].map((n) => n.toLowerCase());
      if (names.includes(phrase)) {
        score += 25 + LEVEL_BONUS[s.level];
        matchedSkills.add(s.name);
      } else if (phrase.length >= 4 && names.some((n) => n.includes(phrase))) {
        score += 12;
        matchedSkills.add(s.name);
      }
    }
  }

  for (const t of tokens) {
    let best = 0;
    for (const s of skills) {
      const name = s.name.toLowerCase();
      const aliases = s.aliases.map((a) => a.toLowerCase());
      let w = 0;
      if (name === t || aliases.includes(t)) w = 10;
      else if (wordMatch(name, t) || aliases.some((a) => wordMatch(a, t))) w = 7;
      else if (name.includes(t) || aliases.some((a) => a.includes(t))) w = 4;
      if (w > 0) {
        matchedSkills.add(s.name);
        w += LEVEL_BONUS[s.level];
        if (!relevant(s)) w = Math.ceil(w / 3);
      }
      best = Math.max(best, w);
    }
    const name = profile.name.toLowerCase();
    if (wordMatch(name, t)) best = Math.max(best, 9);
    else if (name.includes(t)) best = Math.max(best, 5);
    if (wordMatch(profile.lab.toLowerCase(), t)) best = Math.max(best, 6);
    if (wordMatch(profile.department.toLowerCase(), t) || wordMatch(profile.program.toLowerCase(), t))
      best = Math.max(best, 4);
    else if (profile.department.toLowerCase().includes(t) || profile.program.toLowerCase().includes(t))
      best = Math.max(best, 2);
    if (profile.bio.toLowerCase().includes(t)) best = Math.max(best, 2);

    if (best > 0) tokensMatched++;
    score += best;
  }

  if (tokensMatched === tokens.length && tokens.length > 1) score += 8;
  return { score, matchedSkills };
}

function wordMatch(haystack: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, "u").test(haystack);
}
