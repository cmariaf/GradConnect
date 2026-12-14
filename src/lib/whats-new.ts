/**
 * "What's new" tours.
 *
 * To announce a new update: add an entry at the TOP of `releases` with a new unique `id`, today's
 * `date`, and one or more steps. Don't edit or remove older entries: members who missed them still
 * see them, combined into one tour with the newer ones.
 *
 * Each step either points at something on screen (`target` = the value of a `data-tour="…"`
 * attribute, e.g. "bell") or, with no target, shows a card in the middle of the screen.
 * The intro and closing cards are added automatically.
 */
export type TourStep = { target?: string; title: string; body: string };
export type Release = { id: string; date: string; steps: TourStep[] };
export type Tour = { id: string; label: string; steps: TourStep[] };

export const releases: Release[] = [
  {
    id: "2026-12-faculty",
    date: "2026-12-14",
    steps: [
      {
        target: "people",
        title: "Faculty are joining",
        body: "PIs can now make profiles too, and say whether their lab is accepting students. Look for the orange \u201cAccepting students\u201d label, or tick \u201cOnly faculty accepting students\u201d under Filters in Find people.",
      },
    ],
  },
  {
    id: "2026-12-home",
    date: "2026-12-14",
    steps: [
      {
        target: "highlights",
        title: "A new home page",
        body: "GradConnect now opens here: anything that needs you, plus new papers from GSBS students and labs, with links to read them.",
      },
      {
        target: "share-paper",
        title: "Share your paper",
        body: "Published something, or spotted a great GSBS paper? Paste the DOI or link and it shows up for everyone.",
      },
      {
        target: "people",
        title: "Find people moved here",
        body: "The full member list, with the Anyone / Mentoring / Collaboration filters, is now under Find people.",
      },
    ],
  },
  {
    id: "2026-12-feedback",
    date: "2026-12-14",
    steps: [
      {
        target: "feedback",
        title: "Send us feedback",
        body: "Found a bug, got confused, or have an idea? Tap here anytime to send a note straight to the GradConnect team.",
      },
    ],
  },
  {
    id: "2026-12-notifications",
    date: "2026-12-14",
    steps: [
      {
        target: "bell",
        title: "Notifications",
        body: "New messages, replies to your questions, and questions that match your skills show up here, with a red count when something's new. Open it to turn on phone pop-ups too.",
      },
      {
        target: "board",
        title: "Questions reach the right people",
        body: "When you ask on the Board, tag your question with a skill (like “Flow cytometry” or “R”). Everyone who lists that skill gets notified.",
      },
      {
        target: "header",
        title: "Pull down to refresh",
        body: "Using GradConnect from your home screen? Pull down at the top of any page to load the latest messages and posts.",
      },
    ],
  },
];

/**
 * The tour to show this member now, or null.
 * - Seen everything: nothing.
 * - Saw some updates: only the ones they missed.
 * - Never saw one: everything (a "What's new" for existing members, a "Quick tour" for new ones).
 */
export function pendingTour(user: { lastSeenUpdate: string | null; createdAt: Date }): Tour | null {
  const seenAt = releases.findIndex((r) => r.id === user.lastSeenUpdate);
  const missed = seenAt === -1 ? releases : releases.slice(0, seenAt);
  if (missed.length === 0) return null;

  const newest = releases[0];
  const isNewMember = !user.lastSeenUpdate && user.createdAt > new Date(`${newest.date}T23:59:59Z`);
  const features = [...missed].reverse().flatMap((r) => r.steps); // oldest first
  const intro: TourStep = isNewMember
    ? { title: "👋 Welcome to GradConnect!", body: "Here's a quick look at a few handy features. About 30 seconds." }
    : {
        title: "✨ What's new in GradConnect",
        body:
          features.length === 1
            ? "One new thing since your last visit. Take a look!"
            : "A few updates since your last visit. Quick tour, about 20 seconds.",
      };
  const outro: TourStep = {
    title: "That's it! 🎉",
    body: "Questions, bugs or ideas? Use the Feedback button at the top anytime.",
  };
  return { id: newest.id, label: isNewMember ? "Quick tour" : "New update", steps: [intro, ...features, outro] };
}
