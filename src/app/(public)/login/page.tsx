import { Handshake, Search, ShieldCheck, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/nav";
import { Card } from "@/components/ui";
import { getCurrentUser, sanitizeNext } from "@/lib/auth";
import { allowedDomains, config } from "@/lib/config";
import { orcidConfigured } from "@/lib/orcid";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = sanitizeNext(typeof sp.next === "string" ? sp.next : "/");
  const user = await getCurrentUser();
  if (user) redirect(user.onboarded ? next : "/onboarding");
  const error = typeof sp.error === "string" ? sp.error : undefined;

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60rem 30rem at 10% -10%, color-mix(in oklab, var(--brand) 18%, transparent), transparent 60%), radial-gradient(50rem 30rem at 110% 10%, color-mix(in oklab, #0ea5e9 14%, transparent), transparent 60%)",
        }}
      />
      <div className="mx-auto grid grid-cols-1 min-h-dvh max-w-6xl items-center gap-12 px-5 py-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section>
          <div className="flex items-center gap-3">
            <Logo size={40} />
            <span className="text-2xl font-semibold tracking-tight">{config.appName}</span>
          </div>
          <h1 className="mt-8 text-4xl font-semibold leading-tight tracking-tight text-fg sm:text-5xl">
            {config.tagline}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">
            A directory of skills, techniques and expertise across the {config.institution.name}. Find a peer who can
            teach you a method, ask the community, and keep a record of everyone you&apos;ve helped.
          </p>
          <ul className="mt-8 grid grid-cols-1 max-w-xl gap-4 sm:grid-cols-2">
            <Feature icon={<Search className="size-5" />} title="Search by technique">
              Flow cytometry, scRNA-seq, mouse surgery, R… find who knows it.
            </Feature>
            <Feature icon={<Handshake className="size-5" />} title="Request a meeting">
              One click sends a polite, pre-filled email on your behalf.
            </Feature>
            <Feature icon={<Sparkles className="size-5" />} title="Get credit">
              Confirmed mentoring is tracked for your CV and biosketch.
            </Feature>
            <Feature icon={<ShieldCheck className="size-5" />} title="Members only">
              Only verified {allowedDomains().map((d) => `@${d}`).join(" / ")} addresses can join.
            </Feature>
          </ul>
        </section>

        <Card className="w-full p-6 shadow-lg sm:p-8">
          <LoginForm
            next={next}
            domains={allowedDomains()}
            orcid={orcidConfigured()}
            initialError={error}
            deleted={sp.deleted === "1"}
          />
        </Card>
      </div>
    </div>
  );
}

function Feature({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 h-fit rounded-xl bg-brand-soft p-2 text-brand">{icon}</span>
      <span>
        <span className="block font-medium text-fg">{title}</span>
        <span className="text-sm text-muted">{children}</span>
      </span>
    </li>
  );
}
