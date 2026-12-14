import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { HighlightCard } from "@/components/highlight-card";
import { SharePaperButton } from "@/components/share-paper-button";
import { Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { refreshHighlightsIfStale } from "@/lib/highlights";
import { listHighlights } from "@/lib/home";

export const metadata: Metadata = { title: config.highlights.title };

export default async function HighlightsPage() {
  const me = await requireUser();
  after(refreshHighlightsIfStale);
  const { items } = await listHighlights(60);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/" className="mb-4 inline-block text-sm text-muted hover:text-fg">
        ← Home
      </Link>
      <PageHeader
        title={config.highlights.title}
        description={`Recent papers from ${config.institution.shortName} students and labs, from PubMed and shared by members.`}
        actions={<SharePaperButton />}
      />
      <Card className="divide-y divide-line p-5 sm:p-6">
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No papers yet.</p>
        ) : (
          items.map(({ h, sharer }) => <HighlightCard key={h.id} h={h} sharer={sharer} canHide={me.isAdmin || h.sharedBy === me.id} />)
        )}
      </Card>
    </div>
  );
}
