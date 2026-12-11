import { EllipsisVertical, Mail, Search, Share, SquarePlus, UserRoundPen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/nav";
import { Card, LinkButton } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { allowedDomains, config } from "@/lib/config";

export const metadata: Metadata = { title: "How it works" };

const steps = [
  {
    icon: Mail,
    title: "Sign in with your school email",
    body: () => `No password — we email you a one-time code. Only ${allowedDomains().map((d) => `@${d}`).join(" and ")} addresses can join.`,
  },
  {
    icon: UserRoundPen,
    title: "List what you know",
    body: () => "Add the techniques, software and models you're comfortable with, and say if you're open to mentoring or collaborating.",
  },
  {
    icon: Search,
    title: "Find someone and reach out",
    body: () => "Search for a technique, pick a person, and send a request in one click. Mentoring you give is tracked for your CV.",
  },
];

export default async function WelcomePage() {
  const user = await getCurrentUser();
  if (user) redirect(user.onboarded ? "/" : "/onboarding");

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60rem 30rem at 10% -10%, color-mix(in oklab, var(--brand) 16%, transparent), transparent 60%), radial-gradient(50rem 30rem at 110% 10%, color-mix(in oklab, var(--accent) 12%, transparent), transparent 60%)",
        }}
      />
      <div className="mx-auto flex min-h-dvh max-w-4xl flex-col px-5 py-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size={36} />
            <span className="text-xl font-semibold tracking-tight">{config.appName}</span>
          </div>
          <LinkButton href="/login" variant="secondary">
            Sign in
          </LinkButton>
        </header>

        <main className="flex-1">
          <section className="mt-14 text-center sm:mt-20">
            <h1 className="text-4xl font-semibold leading-tight tracking-tight text-fg sm:text-5xl">{config.tagline}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
              {config.appName} connects people across {config.institution.shortName} who want to learn a technique with
              the people who already know it.
            </p>
            <LinkButton href="/login" size="lg" className="mt-8">
              Get started
            </LinkButton>
          </section>

          <section className="mt-16">
            <h2 className="text-center text-sm font-semibold uppercase tracking-wider text-muted">How it works</h2>
            <ol className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {steps.map(({ icon: Icon, title, body }, i) => (
                <li key={title}>
                  <Card className="h-full p-5">
                    <div className="flex items-center gap-3">
                      <span className="rounded-xl bg-brand-soft p-2 text-brand">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="text-sm font-semibold text-accent">Step {i + 1}</span>
                    </div>
                    <h3 className="mt-4 font-semibold text-fg">{title}</h3>
                    <p className="mt-1.5 text-sm text-muted">{body()}</p>
                  </Card>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-16">
            <h2 className="text-center text-sm font-semibold uppercase tracking-wider text-muted">Add it to your phone</h2>
            <p className="mx-auto mt-2 max-w-xl text-center text-sm text-muted">
              Put {config.appName} on your home screen so it opens like an app, with its own icon.
            </p>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card className="p-5">
                <h3 className="font-semibold text-fg">iPhone (Safari)</h3>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
                  <li>Open this site in Safari.</li>
                  <li>
                    Tap the <strong className="text-fg">Share</strong> button{" "}
                    <Share className="inline size-4 align-text-bottom text-fg" aria-hidden /> at the bottom of the screen.
                  </li>
                  <li>
                    Scroll down and tap <strong className="text-fg">Add to Home Screen</strong>{" "}
                    <SquarePlus className="inline size-4 align-text-bottom text-fg" aria-hidden />.
                  </li>
                  <li>
                    Tap <strong className="text-fg">Add</strong>.
                  </li>
                </ol>
              </Card>
              <Card className="p-5">
                <h3 className="font-semibold text-fg">Android (Chrome)</h3>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
                  <li>Open this site in Chrome.</li>
                  <li>
                    Tap the <strong className="text-fg">menu</strong>{" "}
                    <EllipsisVertical className="inline size-4 align-text-bottom text-fg" aria-hidden /> in the top-right corner.
                  </li>
                  <li>
                    Tap <strong className="text-fg">Add to Home screen</strong> (or <strong className="text-fg">Install app</strong>).
                  </li>
                  <li>
                    Tap <strong className="text-fg">Install</strong> or <strong className="text-fg">Add</strong>.
                  </li>
                </ol>
              </Card>
            </div>
          </section>
        </main>

        <footer className="mt-16 border-t border-line pt-6 text-center text-sm text-muted">
          <p>
            Find any bugs? Please let us know at{" "}
            <a href={`mailto:${config.contactEmail}`} className="font-medium text-brand hover:underline">
              {config.contactEmail}
            </a>
            .
          </p>
          <p className="mt-2 text-xs">
            <Link href="/guidelines" className="hover:underline">
              Community guidelines
            </Link>{" "}
            ·{" "}
            <Link href="/privacy" className="hover:underline">
              Privacy
            </Link>
          </p>
        </footer>
      </div>
    </div>
  );
}
