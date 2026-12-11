import "./env";
import { eq, sql } from "drizzle-orm";
import { closeDb, getDb } from "../src/db";
import { posts, replies, requests, skills, userSkills, users } from "../src/db/schema";
import { slugify, TAXONOMY } from "../src/db/taxonomy";

const db = getDb();

async function seedTaxonomy() {
  let count = 0;
  for (const [category, entries] of Object.entries(TAXONOMY)) {
    for (const [name, ...aliases] of entries) {
      await db
        .insert(skills)
        .values({ name, slug: slugify(name), category: category as never, aliases, curated: true })
        // Never overwrite a skill that already exists: admins may have edited it.
        .onConflictDoNothing({ target: skills.slug });
      count++;
    }
  }
  console.log(`✓ Starter vocabulary checked (${count} skills; existing ones left untouched).`);
}

type DemoSkill = [name: string, level?: "familiar" | "proficient" | "expert"];
const DEMO: {
  name: string;
  role: string;
  year?: number;
  program: string;
  department: string;
  lab: string;
  bio: string;
  pronouns?: string;
  mentoring?: boolean;
  collab?: boolean;
  skills: DemoSkill[];
}[] = [
  {
    name: "Alex Rivera", role: "phd", year: 4, program: "Cancer Biology", department: "Molecular and Cellular Oncology",
    lab: "Chen", pronouns: "they/them",
    bio: "I study how breast tumors evade T cells. Happy to teach flow and spectral cytometry panel design.",
    skills: [["Flow cytometry", "expert"], ["Spectral flow cytometry", "expert"], ["Mouse", "proficient"], ["Flow cytometry analysis", "expert"], ["Tumor immunology"]],
  },
  {
    name: "Priya Natarajan", role: "postdoc", program: "", department: "Bioinformatics and Computational Biology",
    lab: "Okafor", pronouns: "she/her",
    bio: "Computational biologist. I can help with single-cell and spatial transcriptomics analysis in R and Python.",
    skills: [["Single-cell analysis", "expert"], ["RNA-seq analysis", "expert"], ["R programming", "expert"], ["Python programming", "proficient"], ["Spatial data analysis", "proficient"], ["High-performance computing", "proficient"]],
  },
  {
    name: "Marcus Johnson", role: "mdphd", year: 3, program: "Neuroscience", department: "Neurobiology and Anatomy",
    lab: "Alvarez", bio: "Studying glioma–neuron interactions. Comfortable with stereotaxic surgery and slice electrophysiology.",
    skills: [["Stereotaxic surgery", "expert"], ["Patch-clamp electrophysiology", "proficient"], ["Mouse", "expert"], ["Confocal microscopy", "proficient"], ["Neuroscience"]],
  },
  {
    name: "Sofia Hernández", role: "tech", program: "", department: "Genetics", lab: "Patel",
    bio: "Senior research tech. I run our mouse colony and do all the genotyping and CRISPR mouse work.",
    collab: true, mentoring: true,
    skills: [["Mouse colony management", "expert"], ["Generating transgenic mice", "expert"], ["PCR", "expert"], ["CRISPR/Cas9 gene editing", "proficient"], ["Mouse"]],
  },
  {
    name: "Daniel Kim", role: "phd", year: 2, program: "Immunology", department: "Immunology", lab: "Nguyen",
    bio: "Second-year working on CAR-T persistence. Can help with T cell assays and lentiviral transduction.",
    skills: [["T cell assays", "proficient"], ["CAR-T engineering", "proficient"], ["Lentiviral production and transduction", "proficient"], ["Flow cytometry", "familiar"]],
  },
  {
    name: "Hannah Okoro", role: "phd", year: 5, program: "Biochemistry and Cell Biology", department: "Biochemistry and Molecular Biology",
    lab: "Weiss", pronouns: "she/her",
    bio: "Structural biologist — protein purification, cryo-EM sample prep and crystallography.",
    skills: [["Protein expression and purification", "expert"], ["Cryo-EM", "proficient"], ["X-ray crystallography", "proficient"], ["Structural modeling", "proficient"], ["FPLC / AKTA", "expert"]],
  },
  {
    name: "Liam O'Connor", role: "masters", year: 1, program: "Medical Physics", department: "Radiation Physics", lab: "Garcia",
    bio: "Medical physics MS student. Python, Monte Carlo dosimetry, and image registration.",
    skills: [["Radiation dosimetry", "proficient"], ["Python programming", "proficient"], ["Medical physics", "proficient"], ["Image analysis", "familiar"]],
  },
  {
    name: "Mei Tanaka", role: "postdoc", program: "", department: "Translational Molecular Pathology", lab: "Brooks",
    bio: "Multiplex imaging and digital pathology. I can help you design mIF panels and analyze them in HALO or QuPath.",
    collab: true, mentoring: false,
    skills: [["Multiplex immunofluorescence", "expert"], ["Immunohistochemistry", "expert"], ["Image analysis", "expert"], ["Spatial transcriptomics", "proficient"], ["Histology and tissue processing", "proficient"]],
  },
  {
    name: "Jordan Ellis", role: "phd", year: 3, program: "Genetics and Epigenetics", department: "Epigenetics and Molecular Carcinogenesis",
    lab: "Fischer", bio: "Chromatin nerd. ChIP-seq, CUT&RUN, ATAC-seq — wet lab and analysis.",
    skills: [["ChIP-seq", "expert"], ["ATAC-seq", "proficient"], ["Epigenetics", "proficient"], ["Bash and Linux command line", "proficient"], ["Organoid culture", "familiar"]],
  },
  {
    name: "Amara Mensah", role: "phd", year: 4, program: "Therapeutics and Pharmacology", department: "Experimental Therapeutics",
    lab: "Lindqvist", bio: "Drug screening in patient-derived organoids and PDX models. Ask me about Seahorse too!",
    skills: [["Organoid culture", "expert"], ["Xenograft models", "expert"], ["High-throughput screening", "proficient"], ["Seahorse metabolic assays", "proficient"], ["Statistical analysis", "proficient"]],
  },
  {
    name: "Ethan Brooks", role: "phd", year: 2, program: "Microbiology and Infectious Diseases", department: "Microbiology and Molecular Genetics",
    lab: "Santos", mentoring: false, collab: false,
    bio: "Virologist, BSL-3 trained. Currently not taking requests while I prepare for quals.",
    skills: [["Virus culture and titration", "proficient"], ["BSL-3 work", "proficient"], ["Virology"]],
  },
  {
    name: "Grace Liu", role: "masters", year: 2, program: "Genetic Counseling", department: "Genetics", lab: "",
    bio: "Genetic counseling student. Happy to talk variant interpretation, pedigrees, and REDCap surveys.",
    skills: [["Genetic counseling", "proficient"], ["Survey and questionnaire design", "proficient"], ["Qualitative research", "proficient"]],
  },
];

async function seedDemo() {
  if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
    console.error("Refusing to create demo data with NODE_ENV=production (pass --force to override).");
    process.exit(1);
  }
  const ids: string[] = [];
  for (const p of DEMO) {
    const email = `${slugify(p.name).replace(/-/g, ".")}@demo.invalid`;
    const [u] = await db
      .insert(users)
      .values({
        email,
        name: p.name,
        pronouns: p.pronouns ?? "",
        role: p.role,
        programYear: p.year ?? null,
        program: p.program,
        department: p.department,
        lab: p.lab,
        bio: p.bio,
        availableMentoring: p.mentoring ?? true,
        availableCollaboration: p.collab ?? true,
        onboarded: true,
      })
      .onConflictDoUpdate({ target: users.email, set: { name: p.name } })
      .returning({ id: users.id });
    ids.push(u.id);
    for (const [skillName, level = "proficient"] of p.skills) {
      const s = await db.query.skills.findFirst({ where: eq(skills.slug, slugify(skillName)) });
      if (!s) throw new Error(`Demo skill not in taxonomy: ${skillName}`);
      await db
        .insert(userSkills)
        .values({ userId: u.id, skillId: s.id, level })
        .onConflictDoNothing();
    }
  }

  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(requests);
  if (count === 0) {
    const day = 24 * 3600 * 1000;
    const done = (requesterIdx: number, recipientIdx: number, topic: string, kind: "mentoring" | "collaboration", daysAgo: number) => ({
      kind,
      requesterId: ids[requesterIdx],
      recipientId: ids[recipientIdx],
      topic,
      project: "a demo project",
      status: "completed" as const,
      createdAt: new Date(Date.now() - daysAgo * day),
      respondedAt: new Date(Date.now() - (daysAgo - 1) * day),
      completedAt: new Date(Date.now() - (daysAgo - 5) * day),
    });
    await db.insert(requests).values([
      done(4, 0, "Spectral flow cytometry", "mentoring", 120),
      done(8, 0, "Flow cytometry analysis", "mentoring", 60),
      done(6, 1, "Single-cell analysis", "mentoring", 90),
      done(9, 1, "RNA-seq analysis", "collaboration", 40),
      done(2, 7, "Multiplex immunofluorescence", "collaboration", 30),
    ]);

    const [post] = await db
      .insert(posts)
      .values({
        authorId: ids[4],
        title: "Anyone have a good protocol for staining mouse tumor-infiltrating lymphocytes?",
        body: "I'm getting a lot of dead cells after dissociation of 4T1 tumors. Does anyone have a dissociation + staining protocol that works well for spectral flow?",
        tags: ["Flow cytometry", "Mouse"],
      })
      .returning();
    await db.insert(replies).values({
      postId: post.id,
      authorId: ids[0],
      body: "Yes! Try the gentleMACS tumor kit with a shorter digestion and add a dead-cell removal step. Happy to share our panel — I'll DM you.",
    });
  }
  console.log(`✓ ${DEMO.length} demo profiles (emails end in @demo.invalid and never receive mail).`);
}

async function main() {
  await seedTaxonomy();
  if (process.argv.includes("--demo")) await seedDemo();
  await closeDb();
}

main().catch(async (err) => {
  console.error(err);
  await closeDb();
  process.exit(1);
});
