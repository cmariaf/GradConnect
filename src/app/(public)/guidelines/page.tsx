import type { Metadata } from "next";
import { StaticPage } from "@/components/static-page";
import { config } from "@/lib/config";

export const metadata: Metadata = { title: "Community guidelines" };

export default function Guidelines() {
  return (
    <StaticPage title="Community guidelines">
      <p>
        {config.appName} exists so members of the {config.institution.name} can learn from each other. Keep it kind,
        useful and professional.
      </p>
      <h2>Be respectful</h2>
      <ul>
        <li>Treat everyone as a colleague, whatever their position or year.</li>
        <li>No harassment, discrimination, or unwanted contact. If someone declines or doesn&apos;t answer, move on.</li>
        <li>It&apos;s always fine to say no — availability switches exist so nobody feels pressured.</li>
      </ul>
      <h2>Protect sensitive information</h2>
      <ul>
        <li>Never post patient information or protected health information (PHI).</li>
        <li>Don&apos;t share unpublished data, IP or confidential information you aren&apos;t authorised to share.</li>
        <li>Follow your institution&apos;s policies on research integrity, data and authorship.</li>
      </ul>
      <h2>Give credit</h2>
      <ul>
        <li>Only confirm meetings that actually happened — mentoring records are used in CVs.</li>
        <li>Discuss authorship or acknowledgment expectations early in collaborations.</li>
      </ul>
      <h2>Report problems</h2>
      <p>
        Use the report buttons on profiles, posts and messages. Reports go only to site administrators. You can also
        block anyone at any time.
      </p>
    </StaticPage>
  );
}
