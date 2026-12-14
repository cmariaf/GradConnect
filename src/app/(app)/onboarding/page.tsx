import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { skillCatalog } from "@/lib/catalog";
import { config } from "@/lib/config";

export const metadata: Metadata = { title: "Create your profile" };

export default async function OnboardingPage() {
  const user = await requireUser({ allowIncompleteProfile: true });
  if (user.onboarded) redirect("/profile/edit");
  const catalog = await skillCatalog();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={`Welcome to ${config.appName}!`}
        description="Set up your profile so others can find you. It takes about two minutes, and you can change anything later."
      />
      <ProfileForm
        mode="onboarding"
        email={user.email}
        catalog={catalog}
        initial={{
          name: user.name,
          pronouns: "",
          role: "phd",
          programYear: null,
          program: "",
          department: "",
          lab: "",
          bio: "",
          bookingUrl: "",
          availableMentoring: true,
          availableCollaboration: true,
          takingStudents: false,
          availabilityNote: "",
          showEmail: false,
          skills: [],
        }}
      />
    </div>
  );
}
