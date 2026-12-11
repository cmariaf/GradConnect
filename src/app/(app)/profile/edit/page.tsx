import type { Metadata } from "next";
import { ProfileForm } from "@/components/profile-form";
import { LinkButton, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { skillCatalog, userSkillList } from "@/lib/catalog";

export const metadata: Metadata = { title: "Edit profile" };

export default async function EditProfilePage() {
  const user = await requireUser();
  const [catalog, skills] = await Promise.all([skillCatalog(), userSkillList(user.id)]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Edit profile"
        actions={
          <LinkButton href={`/people/${user.id}`} variant="secondary">
            View profile
          </LinkButton>
        }
      />
      <ProfileForm
        mode="edit"
        email={user.email}
        catalog={catalog}
        initial={{
          ...user,
          skills: skills.map((s) => ({ name: s.name, category: s.category, level: s.level, canMentor: s.canMentor, canCollaborate: s.canCollaborate })),
        }}
      />
    </div>
  );
}
