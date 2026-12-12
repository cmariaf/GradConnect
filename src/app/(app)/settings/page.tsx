import { Download, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { OrcidIcon } from "@/app/(public)/login/login-form";
import { ActionButton } from "@/components/client";
import { Alert, Card, LinkButton, PageHeader, buttonClass } from "@/components/ui";
import { signOutEverywhereAction, unlinkOrcidAction } from "@/lib/actions/profile";
import { requireUser } from "@/lib/auth";
import { orcidConfigured } from "@/lib/orcid";
import { DeleteAccount, NotificationSettings } from "./settings-forms";
import { PushToggle } from "@/components/push-toggle";
import { vapidPublicKey } from "@/lib/push";

export const metadata: Metadata = { title: "Settings" };

const ORCID_MESSAGES: Record<string, { tone: "green" | "red" | "amber"; text: string }> = {
  linked: { tone: "green", text: "ORCID linked. You can now sign in with ORCID too." },
  taken: { tone: "red", text: "That ORCID iD is already linked to another account." },
  failed: { tone: "red", text: "We couldn't verify your ORCID. Please try again." },
  cancelled: { tone: "amber", text: "ORCID linking was cancelled." },
  unavailable: { tone: "amber", text: "ORCID sign-in isn't configured on this site." },
};

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const me = await requireUser();
  const sp = await searchParams;
  const orcidMsg = typeof sp.orcid === "string" ? ORCID_MESSAGES[sp.orcid] : undefined;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Settings"
        actions={
          <LinkButton href="/profile/edit" variant="secondary">
            Edit profile
          </LinkButton>
        }
      />

      <Card className="p-6">
        <h2 className="font-semibold">Account</h2>
        <p className="mt-1 text-sm text-muted">
          Signed in as <strong className="text-fg">{me.email}</strong>
        </p>
      </Card>

      <Card className="p-6">
        <h2 className="font-semibold">Notifications &amp; privacy</h2>
        <div className="mt-4">
          <NotificationSettings emailNotifications={me.emailNotifications} showEmail={me.showEmail} />
          <div className="mt-5 border-t border-line pt-5">
            <PushToggle publicKey={vapidPublicKey()} />
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="flex items-center gap-2 font-semibold">
          <OrcidIcon /> ORCID
        </h2>
        {orcidMsg && (
          <Alert tone={orcidMsg.tone} className="mt-3">
            {orcidMsg.text}
          </Alert>
        )}
        {me.orcid ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <a href={`https://orcid.org/${me.orcid}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-brand hover:underline">
              {me.orcid} <ExternalLink className="size-3.5" />
            </a>
            <ActionButton action={unlinkOrcidAction} confirm="Unlink your ORCID iD?" success="ORCID unlinked.">
              Unlink
            </ActionButton>
          </div>
        ) : orcidConfigured() ? (
          <div className="mt-3">
            <p className="text-sm text-muted">Link your ORCID iD to show it on your profile and sign in with ORCID.</p>
            <a href="/api/orcid/start?mode=link" className={buttonClass("secondary", "md", "mt-3")}>
              Link ORCID iD
            </a>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">ORCID linking isn&apos;t enabled on this site yet.</p>
        )}
      </Card>

      <Card className="p-6">
        <h2 className="font-semibold">Your data</h2>
        <p className="mt-1 text-sm text-muted">Download everything we store about you, as JSON.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="/api/account/export" className={buttonClass("secondary")}>
            <Download className="size-4" /> Download my data
          </a>
          <form action={signOutEverywhereAction}>
            <button type="submit" className={buttonClass("secondary")}>
              Sign out on all devices
            </button>
          </form>
        </div>
      </Card>

      <Card className="border-red-500/30 p-6">
        <h2 className="font-semibold text-red-700 dark:text-red-400">Delete account</h2>
        <p className="mt-1 text-sm text-muted">
          Your profile, skills, messages and posts are removed. Requests you were part of stay, anonymised as
          &ldquo;Former member&rdquo;, so other people&apos;s mentoring records remain accurate.
        </p>
        <DeleteAccount />
      </Card>
    </div>
  );
}
