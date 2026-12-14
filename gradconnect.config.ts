/**
 * GradConnect institution configuration.
 *
 * This is the ONLY file another institution needs to edit to deploy GradConnect.
 * Secrets (database URL, SMTP password, ORCID secret) never go here — they go in
 * environment variables (see .env.example).
 */

export type RoleKey = "masters" | "phd" | "mdphd" | "md" | "postdoc" | "tech" | "staff" | "faculty" | "other";

export interface Role {
  key: RoleKey;
  /** Shown in menus, e.g. "PhD student" */
  label: string;
  /** Whether a "program year" makes sense for this role. */
  hasYear: boolean;
  /**
   * How this person introduces themselves in request emails. Placeholders:
   *   {year}    -> ordinal year ("2nd"), or empty when no year
   *   {program} -> program name, or empty
   */
  intro: string;
}

const config = {
  appName: "GradConnect",
  tagline: "Find the people who know how.",
  institution: {
    name: "MD Anderson UTHealth Houston Graduate School of Biomedical Sciences",
    shortName: "GSBS",
    website: "https://gsbs.uth.edu",
  },

  /**
   * Only people with an email address at one of these domains can create an account.
   * Subdomains are NOT automatically included — list them explicitly.
   * Can be overridden at deploy time with the ALLOWED_EMAIL_DOMAINS env var (comma-separated).
   */
  allowedEmailDomains: ["uth.tmc.edu", "mdanderson.org"],

  /**
   * "GSBS Scientific Highlights" on the home page. Recent papers are imported automatically from
   * PubMed (searched through Europe PMC) using this author-affiliation query, and members can
   * share their own. Authors whose affiliation contains `affiliationMatch` are highlighted.
   * Set `autoImport: false` to only show papers members share.
   */
  highlights: {
    title: "GSBS Scientific Highlights",
    autoImport: true,
    affiliationQuery: 'AFF:"Graduate School of Biomedical Sciences" AND AFF:"Houston"',
    affiliationMatch: "Graduate School of Biomedical Sciences",
    /** How far back the automatic import looks. */
    lookbackDays: 120,
  },

  /** Where people can report bugs or ask questions. Shown on the welcome page. */
  contactEmail: "gradconnect.gsbs@gmail.com",

  /** Main colour used for buttons, links and the logo (any CSS colour). */
  brandColor: "#0b2d5b",
  /** Lighter version of brandColor used in dark mode, so links stay readable on dark backgrounds. */
  brandColorDark: "#5b8fd6",
  /** Highlight colour used in the logo, focus outlines and small accents. */
  accentColor: "#e86a1f",

  roles: [
    { key: "masters", label: "Master's student", hasYear: true, intro: "a {year} year {program} master's student" },
    { key: "phd", label: "PhD student", hasYear: true, intro: "a {year} year {program} PhD student" },
    { key: "mdphd", label: "MD/PhD student", hasYear: true, intro: "a {year} year MD/PhD student" },
    { key: "md", label: "MD student", hasYear: true, intro: "a {year} year medical student" },
    { key: "postdoc", label: "Postdoctoral fellow", hasYear: false, intro: "a postdoctoral fellow" },
    { key: "tech", label: "Research technician / associate", hasYear: false, intro: "a research technician" },
    { key: "staff", label: "Research staff / core personnel", hasYear: false, intro: "a member of the research staff" },
    { key: "faculty", label: "Faculty", hasYear: false, intro: "a faculty member" },
    { key: "other", label: "Other", hasYear: false, intro: "a researcher" },
  ] satisfies Role[],

  /** Graduate programs shown in the profile form. Users can also pick "Other". */
  programs: [
    "Biochemistry and Cell Biology",
    "Cancer Biology",
    "Genetic Counseling",
    "Genetics and Epigenetics",
    "Immunology",
    "Medical Physics",
    "Microbiology and Infectious Diseases",
    "Neuroscience",
    "Quantitative Sciences",
    "Therapeutics and Pharmacology",
  ],

  /** Suggested departments (free text is also allowed). */
  departmentSuggestions: [
    "Biochemistry and Molecular Biology",
    "Bioinformatics and Computational Biology",
    "Biostatistics",
    "Cancer Biology",
    "Epigenetics and Molecular Carcinogenesis",
    "Experimental Therapeutics",
    "Genetics",
    "Genomic Medicine",
    "Immunology",
    "Integrative Biology and Pharmacology",
    "Microbiology and Molecular Genetics",
    "Molecular and Cellular Oncology",
    "Neurobiology and Anatomy",
    "Neurosurgery",
    "Pathology",
    "Pediatrics",
    "Radiation Physics",
    "Translational Molecular Pathology",
  ],

  /**
   * The request email. Placeholders in {curly braces} are filled in automatically.
   *   {recipientFirstName}  {requesterName}  {requesterIntro}  {requesterLab}
   *   {recipientSkills}     {appName}        {project}         {topic}
   *   {requestKindPhrase}   {extraNote}
   * Lines that end up empty after substitution are removed.
   */
  requestEmail: {
    subject: {
      mentoring: "{appName}: {requesterName} would like to learn about {topic}",
      collaboration: "{appName}: collaboration request about {topic} from {requesterName}",
    },
    body: `Hello {recipientFirstName},

My name is {requesterName}. I am {requesterIntro}{requesterLab}. I saw on {appName} that you work with {recipientSkills}, and I was wondering if you had availability to meet.

I am working on {project} and I'm interested in {requestKindPhrase}.

{extraNote}

Please let me know if you are able and willing to help me with this. Thank you in advance!

Best regards,
{requesterName}`,
    kindPhrase: {
      mentoring: "learning more about {topic}",
      collaboration: "collaborating with you on {topic}",
    },
  },

  limits: {
    /** Max meeting requests a person can send per 24 hours. */
    requestsPerDay: 10,
    /** Max community posts per 24 hours. */
    postsPerDay: 10,
    /** Max direct messages per minute. */
    messagesPerMinute: 20,
    /** Max sign-in emails per address per hour. */
    loginEmailsPerHour: 5,
  },
} as const;

export default config;
