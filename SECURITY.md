# Security

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's "Report a vulnerability" (private advisory)
on this repository, and we'll respond as soon as possible.

## How GradConnect protects members

- **Sign-in:** passwordless. Single-use, hashed, 15-minute codes and links. Code attempts are limited
  and sign-in emails are rate limited. Links require a button press, so email security scanners
  can't consume them.
- **Sessions:** random 256-bit tokens, stored hashed, in `HttpOnly`, `Secure`, `SameSite=Lax`,
  `__Host-` cookies. "Sign out on all devices" is available.
- **Access:** only verified institutional email domains can join, and all content requires
  sign-in. Every server action re-checks identity and ownership.
- **Input handling:** all input is validated (Zod), with length limits. React escapes output. Only
  `http(s)` links are accepted. CSV exports are protected against formula injection.
- **Email:** sent by the app with the requester in CC and Reply-To. GradConnect never accesses
  anyone's mailbox.
- **Abuse:** report and block tools, an admin moderation dashboard, account suspension, and rate
  limits on requests, posts, replies, messages and reports.
- **Privacy:** members can hide their email address, download their data, and delete their
  account (personal data is erased).
- **Headers:** HSTS, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy, and a
  permissions policy.

Keep dependencies updated (`npm audit`, Dependabot) and never commit `.env` files.
