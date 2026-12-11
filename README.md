# GradConnect

**Find the people who know how.** GradConnect is an open-source skills, mentoring and collaboration
directory for graduate schools. Students, postdocs, techs and staff list the techniques, models,
software and research areas they're willing to share. Anyone can then search for help, ask the
community, and request a meeting with one click. Every confirmed meeting is recorded, ready for a CV
or NIH biosketch.

It was built for the **MD Anderson UTHealth Houston Graduate School of Biomedical Sciences (GSBS)**,
and any institution can deploy it by editing one configuration file.

![Search results](docs/screenshots/search.png)

## Features

| | |
|---|---|
| 🔎 **Search** | One search box for techniques, animal models, software, research areas, names, labs, departments and programs. It understands synonyms and abbreviations ("IHC" finds Immunohistochemistry, "FACS" finds Flow cytometry) and ranks the best matches first. You can filter by mentoring vs. collaboration, position and program. |
| 🙋 **Profiles** | Each member lists skills with an expertise level (familiar / proficient / expert) and marks, per skill, whether they'll mentor in it, collaborate on it, or both. Profiles have availability switches, an availability note and an optional booking link (Calendly, Bookings…). |
| ✉️ **One-click meeting requests** | **Request mentoring** and **Request collaboration** buttons open a short form: pick the topic, then describe your project in a sentence or two. A polite email is written from your profile (name, year, program, lab), with a live preview. It is sent to the person with you in CC and with Reply-To set to you, so replies land in your own inbox. |
| ✅ **Request tracking** | The recipient accepts or declines, optionally with a note. After you meet, either person marks the meeting as completed. It only counts once **the person who received help confirms it**. |
| 🏅 **Impact record** | "Mentored 6 trainees (4 PhD students, 2 postdocs) in flow cytometry (3)…". Includes CV/biosketch-ready text, a per-topic breakdown, CSV export and a printable page. |
| 💬 **Community board** | Post "Does anyone know how to…?" questions with tags. People reply or message you, you mark the accepted answer, and accepted answers count toward the helper's impact. |
| 📨 **Direct messages** | Private 1:1 conversations with live updates and a throttled email notification. |
| 🛡️ **Safety** | Sign-up limited to institutional email domains. Report and block tools, an admin moderation dashboard, rate limits on every action, and spam-safe email handling. Users can download their data or delete their account. |
| 📱 **Works everywhere** | Responsive website that can be installed to a phone's home screen. Supports dark mode and is keyboard- and screen-reader-friendly. |
| 🔑 **ORCID** | Optionally link an ORCID iD to show it on your profile and sign in with ORCID. |

<p>
  <img src="docs/screenshots/request.png" width="49%" alt="Meeting request with live email preview" />
  <img src="docs/screenshots/impact.png" width="49%" alt="Impact page with CV text" />
</p>

### Why sign-in uses one-time codes

There are no passwords to leak or reset. Members enter their institutional email and receive a
6-digit code and a link. The link asks you to press **Sign in** instead of signing you in as soon as
it opens. Institutional email security scanners (such as Microsoft Defender Safe Links) open every
link in incoming email, and they would otherwise use up the one-time link before you clicked it. The
automated tests check this.

## Quick start (local)

You need **Node.js 20.9+** and **PostgreSQL 14+** (or Docker).

```bash
git clone https://github.com/<you>/gradconnect.git
```

```bash
cd gradconnect && npm install
```

```bash
cp .env.example .env
```

Point `DATABASE_URL` in `.env` at an empty Postgres database, then:

```bash
npm run setup
```

```bash
npm run db:demo
```

```bash
npm run dev
```

Open http://localhost:3000. Without SMTP settings, emails (including sign-in codes) appear at
**http://localhost:3000/dev/mailbox** instead of being sent. `npm run db:demo` adds 12 fictional
profiles so search has something to show. Their emails end in `.invalid` and never receive mail.
Don't run it in production.

### With Docker (self-hosting)

```bash
cp .env.example .env
```

```bash
docker compose up -d
```

This starts Postgres and the app on port 3000, and applies database migrations automatically.

## Deploying for free

The recommended free setup is **Vercel** (hosting) + **Neon** (Postgres) + an **SMTP** provider.
Step-by-step instructions, including email options that work with institutional inboxes, are in
**[docs/DEPLOY.md](docs/DEPLOY.md)**.

## Using it at another university

Edit **[`gradconnect.config.ts`](gradconnect.config.ts)**: name, allowed email domains, programs,
departments, positions, brand colour and the request-email wording. Everything else is generic. See
**[docs/CUSTOMIZE.md](docs/CUSTOMIZE.md)**.

## Tech stack

Next.js 16 (App Router, server actions) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL with
Drizzle ORM · Nodemailer · Zod · Vitest · Playwright.

All dependencies are pure JavaScript: no native binaries and no paid services.

## Tests

```bash
npm run test:all
```

This runs lint, type checks, unit tests (email template, search ranking, validation, email-domain
checks), a production build, and end-to-end browser tests. The browser tests use a separate database
(`E2E_DATABASE_URL`, default `gradconnect_test`, **which is wiped on each run**). They cover:

- sign-up and onboarding
- alias search
- sending a request, checking the exact email, and duplicate protection
- accept → meeting completed → confirmation → impact and CSV
- the board flow (ask → answer → accept)
- live direct messages
- availability switches
- protection against link scanners, single-use links, wrong codes and rate limits
- admin access control
- mobile layout overflow on every page

CI runs all of this on every push (`.github/workflows/ci.yml`).

## Project layout

```
gradconnect.config.ts   ← the one file institutions edit
src/app/                pages (App Router); (app) = signed-in area, (public) = login & info pages
src/lib/actions/        server actions (all input validated with Zod, all ownership-checked)
src/lib/                auth, search ranking, email template, mailer, impact
src/db/                 schema (Drizzle) and the starter skills vocabulary
drizzle/                SQL migrations
scripts/                migrate & seed
tests/                  unit (Vitest) and e2e (Playwright)
```

## Contributing & security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Licensed under the
[MIT License](LICENSE).
