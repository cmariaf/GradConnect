# Deploying GradConnect (free)

This guide puts GradConnect online at no cost, using:

| Piece | Service | Free tier |
|---|---|---|
| Website / app | [Vercel](https://vercel.com) (Hobby plan) | Plenty for a graduate school |
| Database | [Neon](https://neon.tech) Postgres | 0.5 GB storage, enough for tens of thousands of profiles |
| Email | See options below | 300–500 emails/day |

Budget about 30–45 minutes. No coding is needed.

> Prefer your university's servers? Use `docker compose up -d` on any Linux VM (see the README).
> Everything below about email and ORCID still applies.

---

## 1. Put the code on GitHub

Create a new repository on GitHub and push this project to it (or fork the public GradConnect
repository).

## 2. Create the database (Neon)

1. Sign up at neon.tech and create a project (pick the region closest to you, e.g. *US East*).
2. On the dashboard, click **Connect**, turn on **Connection pooling**, and copy the connection
   string. It looks like
   `postgres://user:password@ep-xxxx-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require`.
3. Keep it somewhere safe. This is your `DATABASE_URL`.

## 3. Choose how emails are sent

GradConnect sends sign-in codes, meeting requests and notifications through any **SMTP** server.
Pick one:

**A. Your university's SMTP relay (best for institutional inboxes).**
Ask IT for an SMTP relay account for a no-reply address (for example `gradconnect-noreply@uth.tmc.edu`).
Mail from your own domain is the least likely to land in junk. Ask IT for the host, port,
username and password.

**B. Brevo (free, about 5 minutes).**
Create a free account at brevo.com, verify a sender email address, then open
*SMTP & API → SMTP*. Use host `smtp-relay.brevo.com`, port `587`, and the login and SMTP key shown
there. The free plan allows 300 emails per day.

**C. A dedicated Gmail account.**
Create a Gmail account for the project, turn on 2-step verification, then create an
[App Password](https://myaccount.google.com/apppasswords). Use host `smtp.gmail.com`, port `465`,
`SMTP_SECURE=true`, user = the Gmail address, pass = the app password. This allows about 500
emails per day.

> Whichever you choose, send yourself a test after deploying, from the login page, to an
> `@uth.tmc.edu` **and** an `@mdanderson.org` address. If it lands in junk, ask IT to allow-list the
> sender address. This one-time step is what makes email reliable inside hospital and university
> mail systems.

## 4. Deploy on Vercel

1. Sign in to vercel.com with GitHub, click **Add New… → Project**, and import your repository.
2. Leave the framework as **Next.js** and don't change the build settings. GradConnect's
   `vercel-build` script applies database migrations and the starter skills list before each
   build.
3. Open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the Neon connection string |
   | `APP_URL` | `https://<your-project>.vercel.app` (you can fix it after the first deploy) |
   | `ADMIN_EMAILS` | your institutional email (comma-separate several) |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | from step 3 |
   | `SMTP_SECURE` | `true` only for port 465 |
   | `EMAIL_FROM` | e.g. `GradConnect <gradconnect-noreply@uth.tmc.edu>` (must be an address your SMTP account may send from) |

4. Click **Deploy**. When it finishes, check that `APP_URL` matches the real address shown by
   Vercel. If it doesn't, update it and choose **Redeploy**.
5. Optional: under **Settings → Domains**, add a nicer domain (ask IT for something like
   `gradconnect.uth.edu`), then update `APP_URL`.

## 5. (Optional) Enable ORCID

1. Sign in at orcid.org, open **Developer tools**, and register a free *Public API* client.
2. Set the redirect URI to `https://<your APP_URL>/api/orcid/callback`.
3. Add `ORCID_CLIENT_ID` and `ORCID_CLIENT_SECRET` in Vercel and redeploy.

Members can then link their ORCID iD in **Settings** and use **Sign in with ORCID**. Accounts are
always created with an institutional email first, so ORCID can't be used to get around the domain
restriction.

## 5b. (Optional) Enable phone notifications

The bell in the menu works without setup. For pop-up notifications on phones and browsers:

1. Generate a key pair once: `npx web-push generate-vapid-keys`.
2. Add `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in Vercel and redeploy. Keep the private key secret,
   and don't change the pair later: existing devices would have to turn notifications on again.
3. Members turn them on per device under **Notifications** or **Settings**. On iPhone this only works
   after adding the site to the Home Screen (iOS 16.4 or newer).

## 6. Launch checklist

- [ ] Sign in with an `ADMIN_EMAILS` address and create your profile.
- [ ] Open **Admin**: the badges should say *Email: configured* (and *ORCID: enabled* if set up).
- [ ] With a second account, send yourself a meeting request. Check that it arrives, that you are
      CC'd, and that replying goes to the requester.
- [ ] Review the community guidelines (`/guidelines`) and privacy notice (`/privacy`) with your
      program office.
- [ ] Seed the community: ask a few students from each program to create profiles before the wide
      announcement, so early searches find people.

## Keeping it running

- **Updates:** push to GitHub and Vercel redeploys automatically. Database migrations run on every
  deploy and are safe to repeat.
- **Backups:** Neon keeps point-in-time history (24 h on the free plan). For extra safety, run
  `pg_dump "$DATABASE_URL" > backup.sql` occasionally.
- **Health check:** `https://<APP_URL>/api/health` returns `{"ok":true}` when the app and database
  are up. Free uptime monitors (such as UptimeRobot) can watch it.
- **Cold starts:** Neon's free tier sleeps after inactivity, so the first page load after a quiet
  period may take a second or two longer. This is normal.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "We couldn't send the sign-in email" | Check the SMTP variables. In Vercel → *Logs* the error message names the problem (wrong password, sender not allowed, etc.). |
| Emails go to junk | Use your institution's SMTP relay or ask IT to allow-list the sender address. |
| Links in emails point to localhost | `APP_URL` isn't set. Set it and redeploy. |
| "Please use your institutional email address" for a valid address | Add the domain to `allowedEmailDomains` in `gradconnect.config.ts`, or set `ALLOWED_EMAIL_DOMAINS`. |
| ORCID says "redirect URI mismatch" | The URI registered at ORCID must be exactly `${APP_URL}/api/orcid/callback`. |
