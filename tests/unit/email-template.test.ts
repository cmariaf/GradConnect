import { describe, expect, it } from "vitest";
import { describeRequester, fixArticle, labPhrase, renderRequestEmail } from "@/lib/email-template";

const requester = {
  name: "Jamie Lee",
  email: "jamie@uth.tmc.edu",
  role: "phd",
  programYear: 2,
  program: "Immunology",
  lab: "Chen",
};

describe("request email template", () => {
  it("fills in every placeholder for a mentoring request", () => {
    const { subject, text } = renderRequestEmail({
      kind: "mentoring",
      requester,
      recipient: { name: "Alex Rivera" },
      recipientSkills: ["Mouse", "Flow cytometry", "Spectral flow cytometry", "R programming"],
      topic: "Flow cytometry",
      project: "how T cells infiltrate tumors.",
      note: "",
    });
    expect(subject).toBe("GradConnect: Jamie Lee would like to learn about Flow cytometry");
    expect(text).toContain("Hello Alex,");
    expect(text).toContain("My name is Jamie Lee. I am a 2nd year Immunology PhD student in the Chen lab.");
    expect(text).toContain("you work with Flow cytometry, Mouse, and Spectral flow cytometry");
    expect(text).toContain("I am working on how T cells infiltrate tumors and I'm interested in learning more about Flow cytometry.");
    expect(text).toContain("Best regards,\nJamie Lee");
    expect(text).not.toMatch(/\{\w+\}/);
    expect(text).not.toMatch(/\n{3,}/);
  });

  it("uses collaboration phrasing and includes the optional note", () => {
    const { text, subject } = renderRequestEmail({
      kind: "collaboration",
      requester,
      recipient: { name: "Priya Natarajan" },
      recipientSkills: ["Single-cell analysis"],
      topic: "Single-cell analysis",
      project: "a scRNA-seq atlas",
      note: "We have 12 samples ready.",
    });
    expect(subject).toContain("collaboration request");
    expect(text).toContain("collaborating with you on Single-cell analysis");
    expect(text).toContain("We have 12 samples ready.");
  });

  it("handles roles without a year and missing lab", () => {
    expect(describeRequester({ ...requester, role: "postdoc", programYear: null, lab: "" })).toBe("a postdoctoral fellow");
    expect(describeRequester({ ...requester, programYear: null, program: "" })).toBe("a PhD student");
    expect(describeRequester({ ...requester, programYear: 8 })).toBe("an 8th year Immunology PhD student");
    expect(describeRequester({ ...requester, programYear: null })).toBe("an Immunology PhD student");
    expect(labPhrase("")).toBe("");
    expect(labPhrase("Chen Laboratory")).toBe(" in the Chen Laboratory");
  });

  it("fixes a/an", () => {
    expect(fixArticle("a 11th year")).toBe("an 11th year");
    expect(fixArticle("an 2nd year")).toBe("a 2nd year");
    expect(fixArticle("a MD/PhD")).toBe("a MD/PhD");
    expect(fixArticle("a Immunology")).toBe("an Immunology");
  });
});
