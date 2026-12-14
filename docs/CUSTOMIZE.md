# Adapting GradConnect for your institution

Almost everything institution-specific lives in **`gradconnect.config.ts`**:

| Setting | What it does |
|---|---|
| `appName`, `tagline` | Name and slogan shown throughout the app and in emails. |
| `institution.name / shortName / website` | Used on the login page, in CV text and in email footers. |
| `allowedEmailDomains` | **Who can join.** Only exact domains are accepted (subdomains must be listed separately). Can be overridden with the `ALLOWED_EMAIL_DOMAINS` environment variable. |
| `contactEmail` | Address for bug reports, shown on the welcome page. |
| `highlights` | The home page's publications feed: its title, whether to import papers automatically, the Europe PMC affiliation query, and which affiliation marks an author as one of yours. |
| `brandColor` | Main colour for buttons, links and the logo. |
| `brandColorDark` | Lighter version of `brandColor` used in dark mode. |
| `accentColor` | Highlight colour for the logo, focus outlines and text selection. |
| `roles` | Positions people can choose (PhD student, postdoc…), whether a "year" applies, and how each introduces themselves in emails (`"a {year} year {program} PhD student"`). |
| `programs` | Graduate programs in the profile form. People can also choose "Other". |
| `departmentSuggestions` | Autocomplete suggestions for the department field (free text is allowed). |
| `requestEmail` | Subject lines and body of the meeting-request email. Placeholders are listed in the file, and lines that end up empty are removed automatically. |
| `limits` | Anti-spam limits: requests per day, posts per day, messages per minute, sign-in emails per hour. |

## The skills vocabulary

`src/db/taxonomy.ts` holds the starter list of techniques, model organisms, research areas,
software and equipment, each with aliases for search. Edit it before your first deploy, or manage
skills later in **Admin → Skills**: add curated skills, fix categories, add aliases, and remove
duplicates that members created. Re-running `npm run db:seed` adds new entries from the file and
never overwrites skills that already exist.

## Logo

The logo is a small inline SVG in `src/components/nav.tsx` (`Logo`) and `src/app/icon.svg` /
`public/icon.svg` (browser tab and home-screen icon). Replace them with your own artwork.
**Don't use your institution's official logo without permission from its communications office.**

## Text pages

The community guidelines and privacy notice are in `src/app/(public)/guidelines/page.tsx` and
`src/app/(public)/privacy/page.tsx`. Review them with your program office or compliance team.

## Sharing your improvements

If you add something other institutions would find useful, please open a pull request upstream.
Keep institution-specific values in the config file so everyone can benefit.

## Announcing updates

- **"New update available" banner:** automatic. When new code is deployed, anyone with the site
  open gets a small banner with a **Refresh** button (checked every few minutes and whenever the
  app comes back to the foreground).
- **"What's new" tour:** edit `src/lib/whats-new.ts` and add an entry at the top of `releases`
  with a new `id` and today's `date`. Each step can point at something on screen with
  `target` (the value of a `data-tour="…"` attribute, such as `bell`, `board` or `header`) or
  leave it out for a centered card. Don't edit or remove older entries: each member sees only
  the updates they haven't seen yet, combined into one tour, and new members get all of them as
  a "Quick tour".
- **Feedback:** the Feedback button in the top bar saves notes to **Admin → Feedback**, emails them
  to `contactEmail` (reply goes straight to the sender) and shows admins a bell notification.
