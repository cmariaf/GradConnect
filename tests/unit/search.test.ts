import { describe, expect, it } from "vitest";
import { scoreProfile, tokenize, type ScoredSkill } from "@/lib/search-score";

const skill = (name: string, aliases: string[] = [], extra: Partial<ScoredSkill> = {}): ScoredSkill => ({
  name,
  aliases,
  category: "technique",
  level: "proficient",
  canMentor: true,
  canCollaborate: true,
  ...extra,
});

const base = { name: "Alex Rivera", department: "Immunology", lab: "Chen", program: "Cancer Biology", bio: "" };

describe("tokenize", () => {
  it("drops stopwords and punctuation", () => {
    expect(tokenize("Anyone know how to do flow cytometry?")).toEqual(["flow", "cytometry"]);
    expect(tokenize("  ")).toEqual([]);
    expect(tokenize("R, Python / C++")).toEqual(["python", "c++"]);
  });
});

describe("scoreProfile", () => {
  it("ranks an exact skill match above a bio mention", () => {
    const tokens = tokenize("flow cytometry");
    const expert = scoreProfile(base, [skill("Flow cytometry", ["FACS"])], tokens, "flow cytometry");
    const bioOnly = scoreProfile({ ...base, bio: "I sometimes use flow cytometry" }, [skill("Western blot")], tokens, "flow cytometry");
    expect(expert.score).toBeGreaterThan(bioOnly.score);
    expect(expert.matchedSkills.has("Flow cytometry")).toBe(true);
  });

  it("matches aliases (IHC -> Immunohistochemistry)", () => {
    const r = scoreProfile(base, [skill("Immunohistochemistry", ["IHC"])], ["ihc"], "IHC");
    expect(r.score).toBeGreaterThanOrEqual(10);
    expect(r.matchedSkills.has("Immunohistochemistry")).toBe(true);
  });

  it("matches names and labs", () => {
    expect(scoreProfile(base, [], ["rivera"], "rivera").score).toBeGreaterThan(0);
    expect(scoreProfile(base, [], ["chen"], "chen").score).toBeGreaterThan(0);
    expect(scoreProfile(base, [], ["zebrafish"], "zebrafish").score).toBe(0);
  });

  it("down-ranks skills the person won't mentor in when searching for mentoring", () => {
    const yes = scoreProfile(base, [skill("Cryo-EM")], ["cryo-em"], "cryo-em", "mentoring");
    const no = scoreProfile(base, [skill("Cryo-EM", [], { canMentor: false })], ["cryo-em"], "cryo-em", "mentoring");
    expect(yes.score).toBeGreaterThan(no.score);
  });
});
