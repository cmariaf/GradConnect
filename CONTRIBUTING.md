# Contributing

Thanks for helping! A few guidelines keep GradConnect easy for any institution to deploy:

1. **Keep institution-specific values in `gradconnect.config.ts`**, never hard-coded in pages.
2. **Validate everything on the server.** Every server action parses input with Zod and checks that
   the signed-in user is allowed to act on the record.
3. **Add a test** for any behaviour change: unit tests in `tests/unit`, user flows in `tests/e2e`.
4. Run `npm run test:all` before opening a pull request. CI runs the same checks.

## Development

```bash
npm install
cp .env.example .env    # point DATABASE_URL at a local Postgres
npm run setup && npm run db:demo
npm run dev             # emails appear at /dev/mailbox
```

### Changing the database schema

Edit `src/db/schema.ts`, then generate a migration and commit it:

```bash
npm run db:generate -- --name describe_your_change
npm run db:migrate
```

Never edit migrations that have already been released. Add a new one instead.
