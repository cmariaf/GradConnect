import { redirect } from "next/navigation";
import { AppNav } from "@/components/nav";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { WhatsNewTour } from "@/components/whats-new-tour";
import { getCurrentUser } from "@/lib/auth";
import { navCounts } from "@/lib/counts";
import { pendingRelease } from "@/lib/whats-new";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/welcome");
  const counts = user.onboarded ? await navCounts(user.id) : { requests: 0, messages: 0, notifications: 0 };
  const tour = user.onboarded ? pendingRelease(user) : null;
  return (
    <div className="flex min-h-dvh flex-col">
      <AppNav
        user={{ id: user.id, name: user.name || user.email, isAdmin: user.isAdmin, onboarded: user.onboarded }}
        counts={counts}
      />
      <PullToRefresh />
      {tour && <WhatsNewTour release={tour} />}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-12 md:pt-8">{children}</main>
    </div>
  );
}
