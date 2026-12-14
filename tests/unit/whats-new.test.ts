import { describe, expect, it } from "vitest";
import { pendingTour, releases } from "../../src/lib/whats-new";

const before = new Date("2026-12-01T00:00:00Z");
const after = new Date("2027-01-01T00:00:00Z");
const titles = (t: ReturnType<typeof pendingTour>) => t?.steps.map((s) => s.title) ?? [];

describe("pendingTour", () => {
  it("shows nothing once the newest update has been seen", () => {
    expect(pendingTour({ lastSeenUpdate: releases[0].id, createdAt: before })).toBeNull();
  });

  it("shows only the updates a member missed", () => {
    const tour = pendingTour({ lastSeenUpdate: "2026-12-feedback", createdAt: before })!;
    expect(tour.id).toBe(releases[0].id);
    expect(tour.label).toBe("New update");
    expect(titles(tour)).toEqual([
      "✨ What's new in GradConnect",
      "A new home page",
      "Share your paper",
      "Find people moved here",
      "Faculty are joining",
      "That's it! 🎉",
    ]);
  });

  it("shows everything, oldest first, to an existing member who saw nothing", () => {
    const tour = pendingTour({ lastSeenUpdate: null, createdAt: before })!;
    expect(titles(tour)).toEqual([
      "✨ What's new in GradConnect",
      "Notifications",
      "Questions reach the right people",
      "Pull down to refresh",
      "Send us feedback",
      "A new home page",
      "Share your paper",
      "Find people moved here",
      "Faculty are joining",
      "That's it! 🎉",
    ]);
  });

  it("gives new members the whole thing as a welcome tour", () => {
    const tour = pendingTour({ lastSeenUpdate: null, createdAt: after })!;
    expect(tour.label).toBe("Quick tour");
    expect(titles(tour)[0]).toBe("👋 Welcome to GradConnect!");
    expect(tour.steps).toHaveLength(10);
  });

  it("treats an unknown seen id as nothing seen", () => {
    expect(pendingTour({ lastSeenUpdate: "removed-release", createdAt: before })!.steps).toHaveLength(10);
  });
});
