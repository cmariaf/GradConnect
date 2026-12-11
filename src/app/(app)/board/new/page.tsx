import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { NewPostForm } from "./new-post-form";

export const metadata: Metadata = { title: "Ask a question" };

export default async function NewPostPage({ searchParams }: PageProps<"/board/new">) {
  await requireUser();
  const sp = await searchParams;
  const title = typeof sp.title === "string" ? sp.title.slice(0, 140) : "";
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Ask the community" description="Be specific — mention the technique, model or software, and what you've tried." />
      <Card className="p-6">
        <NewPostForm initialTitle={title} />
      </Card>
    </div>
  );
}
