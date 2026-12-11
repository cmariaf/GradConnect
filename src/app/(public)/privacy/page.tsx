import type { Metadata } from "next";
import { StaticPage } from "@/components/static-page";
import { config } from "@/lib/config";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <StaticPage title="Privacy notice">
      <p>
        {config.appName} is a members-only directory for the {config.institution.name}. This page explains, in plain
        language, what it stores and why.
      </p>
      <h2>What we store</h2>
      <ul>
        <li>Your institutional email address (to sign you in and deliver requests).</li>
        <li>The profile you write: name, position, program, lab, department, bio, skills and availability.</li>
        <li>Requests, board posts, replies and direct messages you send or receive.</li>
        <li>Optionally, your ORCID iD if you choose to link it.</li>
      </ul>
      <h2>Who can see it</h2>
      <ul>
        <li>Profiles and the board are visible only to signed-in members.</li>
        <li>Your email address is hidden on your profile unless you turn it on. It is shared with a person when you send them a request, so they can reply to you.</li>
        <li>Direct messages are visible only to the two people in the conversation. Administrators may review a message only if it is reported.</li>
      </ul>
      <h2>What we don&apos;t do</h2>
      <ul>
        <li>No passwords are stored — sign-in uses one-time codes.</li>
        <li>No advertising, tracking pixels or selling of data.</li>
        <li>We never access your email inbox. Emails are sent by {config.appName} with you in CC.</li>
      </ul>
      <h2>Your choices</h2>
      <ul>
        <li>Download all your data or delete your account at any time from Settings.</li>
        <li>Turn off email notifications or your availability whenever you like.</li>
      </ul>
    </StaticPage>
  );
}
