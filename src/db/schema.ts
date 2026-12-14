import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const now = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const userStatus = pgEnum("user_status", ["active", "suspended", "deleted"]);
export const skillCategory = pgEnum("skill_category", [
  "technique",
  "model",
  "area",
  "software",
  "equipment",
  "other",
]);
export const skillLevel = pgEnum("skill_level", ["familiar", "proficient", "expert"]);
export const requestKind = pgEnum("request_kind", ["mentoring", "collaboration"]);
export const requestStatus = pgEnum("request_status", [
  "pending",
  "accepted",
  "declined",
  "awaiting_confirmation",
  "completed",
  "cancelled",
]);
export const reportStatus = pgEnum("report_status", ["open", "resolved", "dismissed"]);
export const reportTarget = pgEnum("report_target", ["user", "post", "reply", "message"]);

export const users = pgTable(
  "users",
  {
    id: uuid().primaryKey().defaultRandom(),
    email: text().notNull(),
    name: text().notNull().default(""),
    pronouns: text().notNull().default(""),
    role: text().notNull().default("phd"),
    programYear: integer(),
    program: text().notNull().default(""),
    department: text().notNull().default(""),
    lab: text().notNull().default(""),
    bio: text().notNull().default(""),
    orcid: text(),
    bookingUrl: text().notNull().default(""),
    showEmail: boolean().notNull().default(false),
    availableMentoring: boolean().notNull().default(true),
    availableCollaboration: boolean().notNull().default(true),
    /** Faculty only: whether their lab is taking new students (rotations / thesis). */
    takingStudents: boolean().notNull().default(false),
    availabilityNote: text().notNull().default(""),
    emailNotifications: boolean().notNull().default(true),
    /** id of the newest "What's new" tour this member has seen (see src/lib/whats-new.ts). */
    lastSeenUpdate: text(),
    onboarded: boolean().notNull().default(false),
    isAdmin: boolean().notNull().default(false),
    status: userStatus().notNull().default("active"),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(t.email),
    uniqueIndex("users_orcid_unique").on(t.orcid),
  ],
);

export const skills = pgTable(
  "skills",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    slug: text().notNull(),
    category: skillCategory().notNull().default("other"),
    aliases: text().array().notNull().default(sql`'{}'::text[]`),
    curated: boolean().notNull().default(false),
    createdAt: now(),
  },
  (t) => [uniqueIndex("skills_slug_unique").on(t.slug)],
);

export const userSkills = pgTable(
  "user_skills",
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    skillId: uuid()
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    level: skillLevel().notNull().default("proficient"),
    canMentor: boolean().notNull().default(true),
    canCollaborate: boolean().notNull().default(true),
    createdAt: now(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.skillId] }), index("user_skills_skill_idx").on(t.skillId)],
);

export const loginTokens = pgTable(
  "login_tokens",
  {
    id: uuid().primaryKey().defaultRandom(),
    email: text().notNull(),
    tokenHash: text().notNull(),
    codeHash: text().notNull(),
    attempts: integer().notNull().default(0),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    usedAt: timestamp({ withTimezone: true }),
    createdAt: now(),
  },
  (t) => [uniqueIndex("login_tokens_hash_unique").on(t.tokenHash), index("login_tokens_email_idx").on(t.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text().primaryKey(), // sha256 of the cookie token
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: now(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const requests = pgTable(
  "requests",
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: requestKind().notNull(),
    requesterId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    recipientId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    skillId: uuid().references(() => skills.id, { onDelete: "set null" }),
    topic: text().notNull(),
    project: text().notNull(),
    note: text().notNull().default(""),
    status: requestStatus().notNull().default("pending"),
    responseNote: text().notNull().default(""),
    createdAt: now(),
    respondedAt: timestamp({ withTimezone: true }),
    completedAt: timestamp({ withTimezone: true }),
    /** Each side can remove a request from their own list; the other side still sees it. */
    requesterHidden: boolean().notNull().default(false),
    recipientHidden: boolean().notNull().default(false),
  },
  (t) => [
    index("requests_requester_idx").on(t.requesterId),
    index("requests_recipient_idx").on(t.recipientId),
  ],
);

export const posts = pgTable(
  "posts",
  {
    id: uuid().primaryKey().defaultRandom(),
    authorId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text().notNull(),
    body: text().notNull(),
    tags: text().array().notNull().default(sql`'{}'::text[]`),
    solved: boolean().notNull().default(false),
    acceptedReplyId: uuid(),
    hidden: boolean().notNull().default(false),
    createdAt: now(),
    lastActivityAt: now(),
  },
  (t) => [index("posts_activity_idx").on(t.lastActivityAt)],
);

export const replies = pgTable(
  "replies",
  {
    id: uuid().primaryKey().defaultRandom(),
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    authorId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text().notNull(),
    hidden: boolean().notNull().default(false),
    createdAt: now(),
  },
  (t) => [index("replies_post_idx").on(t.postId)],
);

/** One-to-one direct message thread. userA < userB (string order) so a pair is unique. */
export const conversations = pgTable(
  "conversations",
  {
    id: uuid().primaryKey().defaultRandom(),
    userA: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userB: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    aLastReadAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    bLastReadAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    aNotifiedAt: timestamp({ withTimezone: true }),
    bNotifiedAt: timestamp({ withTimezone: true }),
    lastMessageAt: now(),
    createdAt: now(),
  },
  (t) => [uniqueIndex("conversations_pair_unique").on(t.userA, t.userB)],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid().primaryKey().defaultRandom(),
    conversationId: uuid()
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text().notNull(),
    hidden: boolean().notNull().default(false),
    createdAt: now(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

export const blocks = pgTable(
  "blocks",
  {
    blockerId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: now(),
  },
  (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] })],
);

export const reports = pgTable("reports", {
  id: uuid().primaryKey().defaultRandom(),
  reporterId: uuid()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  targetType: reportTarget().notNull(),
  targetId: uuid().notNull(),
  reason: text().notNull(),
  status: reportStatus().notNull().default("open"),
  createdAt: now(),
  resolvedAt: timestamp({ withTimezone: true }),
});

/** Copy of every email sent. Used for the development mailbox and for auditing. */
export const outbox = pgTable("outbox", {
  id: uuid().primaryKey().defaultRandom(),
  to: text().notNull(),
  cc: text().notNull().default(""),
  replyTo: text().notNull().default(""),
  subject: text().notNull(),
  text: text().notNull(),
  kind: text().notNull(),
  delivered: boolean().notNull().default(false),
  error: text(),
  createdAt: now(),
});

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

/**
 * In-app notifications (the bell). kind: "message" | "reply" | "thread_reply" | "new_post".
 * For DMs there is at most one unread row per conversation; new messages update it.
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actorId: uuid().references(() => users.id, { onDelete: "cascade" }),
    kind: text().notNull(),
    title: text().notNull(),
    body: text().notNull().default(""),
    link: text().notNull(),
    postId: uuid().references(() => posts.id, { onDelete: "cascade" }),
    conversationId: uuid().references(() => conversations.id, { onDelete: "cascade" }),
    readAt: timestamp({ withTimezone: true }),
    createdAt: now(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

/** Browser/phone push subscriptions (one per device). */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text().notNull(),
    p256dh: text().notNull(),
    auth: text().notNull(),
    createdAt: now(),
  },
  (t) => [uniqueIndex("push_subscriptions_endpoint_unique").on(t.endpoint), index("push_subscriptions_user_idx").on(t.userId)],
);

/** Bug reports and ideas sent with the Feedback button. */
export const feedback = pgTable(
  "feedback",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid().references(() => users.id, { onDelete: "set null" }),
    message: text().notNull(),
    page: text().notNull().default(""),
    userAgent: text().notNull().default(""),
    resolved: boolean().notNull().default(false),
    createdAt: now(),
  },
  (t) => [index("feedback_created_idx").on(t.createdAt)],
);

/**
 * "GSBS Scientific Highlights": papers imported automatically from PubMed (via Europe PMC) or
 * shared by members. `key` de-duplicates: "doi:<lowercase doi>", else "pmid:<id>".
 */
export const highlights = pgTable(
  "highlights",
  {
    id: uuid().primaryKey().defaultRandom(),
    key: text().notNull(),
    source: text().notNull(), // "pubmed" | "member"
    title: text().notNull(),
    authors: text().notNull().default(""),
    gsbsAuthors: text().array().notNull().default(sql`'{}'::text[]`),
    journal: text().notNull().default(""),
    publishedOn: date({ mode: "string" }),
    url: text().notNull(),
    summary: text().notNull().default(""),
    sharedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    hidden: boolean().notNull().default(false),
    createdAt: now(),
  },
  (t) => [uniqueIndex("highlights_key_unique").on(t.key), index("highlights_published_idx").on(t.publishedOn)],
);

/** Small key/value store for background bookkeeping (e.g. when highlights were last fetched). */
export const appState = pgTable("app_state", {
  key: text().primaryKey(),
  value: text().notNull().default(""),
  updatedAt: now(),
});

export const usersRelations = relations(users, ({ many }) => ({
  skills: many(userSkills),
}));
export const skillsRelations = relations(skills, ({ many }) => ({
  users: many(userSkills),
}));
export const userSkillsRelations = relations(userSkills, ({ one }) => ({
  user: one(users, { fields: [userSkills.userId], references: [users.id] }),
  skill: one(skills, { fields: [userSkills.skillId], references: [skills.id] }),
}));

export type User = typeof users.$inferSelect;
export type Highlight = typeof highlights.$inferSelect;
export type Skill = typeof skills.$inferSelect;
export type UserSkill = typeof userSkills.$inferSelect;
export type Request = typeof requests.$inferSelect;
export type Post = typeof posts.$inferSelect;
export type Reply = typeof replies.$inferSelect;
