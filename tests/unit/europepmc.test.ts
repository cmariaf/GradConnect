import { describe, expect, it } from "vitest";
import { citationAuthors, epmcQueryFor, keywordQuery, parseEpmcResult, parsePaperInput } from "../../src/lib/europepmc";

const MATCH = "Graduate School of Biomedical Sciences";

// Shaped like a real Europe PMC "core" result.
const sample = {
  id: "39012345",
  source: "MED",
  pmid: "39012345",
  doi: "10.1016/J.CELL.2026.01.002",
  title: "Spatial <i>in situ</i> mapping of T-cell exhaustion in tumors.",
  authorString: "Rivera A, Kim D, Chen L.",
  authorList: {
    author: [
      {
        fullName: "Rivera A",
        firstName: "ALEX",
        lastName: "RIVERA",
        authorAffiliationDetailsList: {
          authorAffiliation: [{ affiliation: "The University of Texas MD Anderson Cancer Center UTHealth Houston Graduate School of Biomedical Sciences, Houston, TX, USA." }],
        },
      },
      { fullName: "Kim D", firstName: "Daniel", lastName: "Kim", authorAffiliationDetailsList: { authorAffiliation: [{ affiliation: "Baylor College of Medicine" }] } },
      { fullName: "Chen L" },
    ],
  },
  journalInfo: { journal: { title: "Cell" } },
  firstPublicationDate: "2026-11-30",
};

describe("parseEpmcResult", () => {
  it("builds a highlight card", () => {
    expect(parseEpmcResult(sample, MATCH)).toEqual({
      key: "doi:10.1016/j.cell.2026.01.002",
      title: "Spatial in situ mapping of T-cell exhaustion in tumors",
      authors: "Rivera A, Kim D, Chen L",
      gsbsAuthors: ["Alex Rivera"],
      journal: "Cell",
      publishedOn: "2026-11-30",
      url: "https://doi.org/10.1016/j.cell.2026.01.002",
    });
  });

  it("falls back to PubMed links and preprint servers", () => {
    const p = parseEpmcResult({ ...sample, doi: undefined, journalInfo: undefined, bookOrReportDetails: { publisher: "bioRxiv" } }, MATCH)!;
    expect(p.key).toBe("pmid:39012345");
    expect(p.url).toBe("https://pubmed.ncbi.nlm.nih.gov/39012345/");
    expect(p.journal).toBe("bioRxiv");
  });

  it("skips results without a title", () => {
    expect(parseEpmcResult({ ...sample, title: "" }, MATCH)).toBeNull();
  });

  it("shortens very long author lists", () => {
    const many = Array.from({ length: 60 }, (_, i) => `Author${i} X`).join(", ");
    const p = parseEpmcResult({ ...sample, authorString: many }, MATCH)!;
    expect(p.authors.length).toBeLessThan(250);
    expect(p.authors.endsWith(", et al")).toBe(true);
  });
});

describe("parsePaperInput", () => {
  it.each([
    ["10.1038/s41586-026-01234-5", { doi: "10.1038/s41586-026-01234-5" }],
    ["https://doi.org/10.1038/s41586-026-01234-5", { doi: "10.1038/s41586-026-01234-5" }],
    ["https://www.biorxiv.org/content/10.1101/2026.05.01.592345v2.full", { doi: "10.1101/2026.05.01.592345" }],
    ["https://www.cell.com/cell/fulltext/S0092-8674(26)00001-2?doi=10.1016%2Fj.cell.2026.01.002", { doi: "10.1016/j.cell.2026.01.002" }],
    ["https://pubmed.ncbi.nlm.nih.gov/39012345/", { pmid: "39012345" }],
    ["PMID: 39012345", { pmid: "39012345" }],
  ])("reads %s", (input, expected) => {
    expect(parsePaperInput(input)).toEqual(expected);
  });

  it("rejects things that aren't papers", () => {
    expect(parsePaperInput("my cool paper")).toBeNull();
    expect(parsePaperInput("")).toBeNull();
  });

  it("builds Europe PMC queries", () => {
    expect(epmcQueryFor({ doi: "10.1/x" })).toBe('DOI:"10.1/x"');
    expect(epmcQueryFor({ pmid: "123" })).toBe("EXT_ID:123 AND SRC:MED");
  });
});

describe("keywordQuery", () => {
  it("requires every word and quotes them", () => {
    expect(keywordQuery("single-cell RNA-seq")).toBe('"single-cell" AND "RNA-seq"');
  });
  it("drops characters and words that would change the query", () => {
    expect(keywordQuery('T cells) OR AFF:"Harvard"')).toBe('"T" AND "cells" AND "AFF" AND "Harvard"');
    expect(keywordQuery('  "" () ')).toBeNull();
  });
});

describe("citationAuthors", () => {
  it("lists up to six authors and bolds GSBS ones", () => {
    const c = citationAuthors("Rivera A, Kim D, Chen L", ["Alex Rivera"]);
    expect(c.shown).toEqual([
      { name: "Rivera A", gsbs: true },
      { name: "Kim D", gsbs: false },
      { name: "Chen L", gsbs: false },
    ]);
    expect(c.etAl).toBe(false);
    expect(c.moreGsbs).toEqual([]);
  });

  it("shortens long lists to the first three, et al., and keeps hidden GSBS authors", () => {
    const c = citationAuthors("Smith J, Doe A, Lee K, Park S, Wu H, Ng T, Chen L", ["Lisa Chen", "John Smith"]);
    expect(c.shown.map((a) => a.name)).toEqual(["Smith J", "Doe A", "Lee K"]);
    expect(c.shown[0].gsbs).toBe(true);
    expect(c.etAl).toBe(true);
    expect(c.moreGsbs).toEqual(["Lisa Chen"]);
  });

  it("understands an author list that was already cut short", () => {
    const c = citationAuthors("Smith J, Doe A, et al", []);
    expect(c.shown).toHaveLength(2);
    expect(c.etAl).toBe(true);
  });
});
