import { describe, expect, it } from "vitest";
import { isAllowedEmail } from "@/lib/config";
import { clean, isValidOrcid, joinList, ordinal, safeUrl } from "@/lib/utils";
import { postInput, profileInput } from "@/lib/validation";

describe("utils", () => {
  it("ordinal", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "101st"]);
  });
  it("joinList", () => {
    expect(joinList([])).toBe("");
    expect(joinList(["a"])).toBe("a");
    expect(joinList(["a", "b"])).toBe("a and b");
    expect(joinList(["a", "b", "c"])).toBe("a, b, and c");
  });
  it("safeUrl only allows http(s)", () => {
    expect(safeUrl("javascript:alert(1)")).toBe("");
    expect(safeUrl("https://calendly.com/x")).toBe("https://calendly.com/x");
    expect(safeUrl("not a url")).toBe("");
  });
  it("validates ORCID checksums", () => {
    expect(isValidOrcid("0000-0002-1825-0097")).toBe(true);
    expect(isValidOrcid("0000-0002-1825-0098")).toBe(false);
    expect(isValidOrcid("0000-0002-1694-233X")).toBe(true);
  });
  it("clean collapses whitespace", () => {
    expect(clean("  a   b \n c ")).toBe("a b c");
    expect(clean("a\r\n\n\n\nb  \n", true)).toBe("a\n\nb");
  });
});

describe("email domain allow-list", () => {
  const domains = ["uth.tmc.edu", "mdanderson.org"];
  it("accepts institutional addresses, case-insensitively", () => {
    expect(isAllowedEmail("Jane.Doe@UTH.TMC.EDU", domains)).toBe(true);
    expect(isAllowedEmail("jdoe@mdanderson.org", domains)).toBe(true);
  });
  it("rejects lookalikes and other domains", () => {
    expect(isAllowedEmail("x@gmail.com", domains)).toBe(false);
    expect(isAllowedEmail("x@evil-uth.tmc.edu", domains)).toBe(false);
    expect(isAllowedEmail("x@uth.tmc.edu.evil.com", domains)).toBe(false);
    expect(isAllowedEmail("x@sub.mdanderson.org", domains)).toBe(false);
    expect(isAllowedEmail("x@@uth.tmc.edu", domains)).toBe(false);
    expect(isAllowedEmail("uth.tmc.edu", domains)).toBe(false);
  });
});

describe("validation", () => {
  const valid = {
    name: "  Jamie   Lee ",
    pronouns: "",
    role: "phd",
    programYear: "2",
    program: "Immunology",
    department: "",
    lab: "Chen",
    bio: "",
    bookingUrl: "",
    availableMentoring: true,
    availableCollaboration: false,
    takingStudents: false,
    availabilityNote: "",
    showEmail: false,
    skills: [{ name: "Flow cytometry", category: "technique", level: "expert", canMentor: true, canCollaborate: false }],
  };
  it("accepts and cleans a valid profile", () => {
    const r = profileInput.parse(valid);
    expect(r.name).toBe("Jamie Lee");
    expect(r.programYear).toBe(2);
  });
  it("rejects bad roles, years and booking links", () => {
    expect(profileInput.safeParse({ ...valid, role: "king" }).success).toBe(false);
    expect(profileInput.safeParse({ ...valid, programYear: "42" }).success).toBe(false);
    expect(profileInput.safeParse({ ...valid, bookingUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(profileInput.parse({ ...valid, programYear: "" }).programYear).toBeNull();
  });
  it("limits post tags", () => {
    expect(postInput.safeParse({ title: "Hello there", body: "0123456789", tags: ["a", "b", "c", "d", "e", "f"] }).success).toBe(false);
  });
});
