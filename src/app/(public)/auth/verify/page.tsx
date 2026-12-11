import type { Metadata } from "next";
import { Logo } from "@/components/nav";
import { Card } from "@/components/ui";
import { sanitizeNext } from "@/lib/auth";
import { config } from "@/lib/config";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: "Confirm sign-in" };

/**
 * The emailed link lands here and the user presses a button to finish signing in.
 * We deliberately do NOT sign in on page load: institutional email security scanners
 * (e.g. Microsoft Defender Safe Links) open links automatically and would otherwise
 * use up the one-time link before the person clicks it.
 */
export default async function VerifyPage({ searchParams }: PageProps<"/auth/verify">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const next = sanitizeNext(typeof sp.next === "string" ? sp.next : "/");
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <Card className="w-full max-w-sm p-8 text-center shadow-lg">
        <div className="flex justify-center">
          <Logo size={44} />
        </div>
        <h1 className="mt-5 text-xl font-semibold">Sign in to {config.appName}</h1>
        <p className="mt-1.5 text-sm text-muted">Press the button below to finish signing in on this device.</p>
        <VerifyForm token={token} next={next} />
      </Card>
    </div>
  );
}
