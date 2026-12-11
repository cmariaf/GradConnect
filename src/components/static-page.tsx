import Link from "next/link";
import { Logo } from "./nav";
import { config } from "@/lib/config";

export function StaticPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-12">
      <Link href="/" className="flex items-center gap-2 font-semibold">
        <Logo size={28} /> {config.appName}
      </Link>
      <h1 className="mt-10 text-3xl font-semibold tracking-tight">{title}</h1>
      <div className="mt-6 space-y-4 leading-relaxed text-fg [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:text-muted [&_li]:text-muted">
        {children}
      </div>
    </div>
  );
}
