/**
 * "What's new" tours shown once to members after an update.
 *
 * To announce a new update: add an entry at the TOP of `releases` with a new unique `id` and
 * today's `date`. Members who joined before that date see it once, the next time they open the app.
 *
 * Each step either points at something on screen (`target` = the value of a `data-tour="…"`
 * attribute, e.g. "bell") or, with no target, shows a card in the middle of the screen.
 */
export type TourStep = { target?: string; title: string; body: string };
export type Release = { id: string; date: string; steps: TourStep[] };

export const releases: Release[] = [
  {
    id: "2026-12-notifications",
    date: "2026-12-14",
    steps: [
      {
        title: "✨ What's new in GradConnect",
        body: "A few updates to help messages and questions not get lost. Quick tour, about 20 seconds.",
      },
      {
        target: "bell",
        title: "Notifications",
        body: "New messages, replies to your questions, and questions that match your skills now show up here, with a red count when something's new. Open it to turn on phone pop-ups too.",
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
      {
        title: "That's it! 🎉",
        body: "Found a bug or have an idea? Email gradconnect.gsbs@gmail.com.",
      },
    ],
  },
];

/** The tour to show this member right now, if any: the newest one, if they haven't seen it and joined before it. */
export function pendingRelease(user: { lastSeenUpdate: string | null; createdAt: Date }): Release | null {
  const latest = releases[0];
  if (!latest || user.lastSeenUpdate === latest.id) return null;
  if (new Date(`${latest.date}T23:59:59Z`) < user.createdAt) return null;
  return latest;
}
