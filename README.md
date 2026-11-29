# Cronoss · The interval recorder

Cronoss schedules HTTP requests to endpoints you operate and keeps a record of what came back. Sign in with Clerk, create a job, and inspect each attempt’s HTTP status, latency, and error. Each account has its own job register.

## Run it locally

1. **Install dependencies.** Use Node.js 24 LTS and npm. In the project root:

   ```sh
   npm ci
   ```

2. **Open `.env`.** This checkout has a blank, ignored `.env` ready to fill in. On a fresh clone, create it with `cp .env.example .env`. Keep the real file out of Git and never paste your secret keys into issues or chat.

3. **Connect PostgreSQL → `DATABASE_URL`.** Create an empty database locally or in a hosted Postgres service. For example, in Neon create a project, click **Connect**, disable connection pooling, and copy the PostgreSQL connection string, including its SSL parameters. Paste the full URL into `DATABASE_URL`. Use the database password, not your provider account password. Local example format: `postgresql://USER:PASSWORD@localhost:5432/cronoss`.

4. **Configure Clerk → two keys.** In the [Clerk dashboard](https://dashboard.clerk.com/), create an application, enable an email sign-in method, then open **API keys** for the development instance. Copy the **Publishable key** (`pk_test_…`) to `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and the **Secret key** (`sk_test_…`) to `CLERK_SECRET_KEY`. Leave the sign-in and sign-up paths in the template as they are. No webhook, OAuth client secret, or user table setup is required.

5. **Approve a real target → `CRONOSS_ALLOWED_TARGETS`.** Enter an exact HTTPS URL **you control**, e.g. `https://api.your-domain.com/health`. The job form offers these entries as a dropdown. Separate multiple URLs with commas. Use a stable, non-redirecting endpoint without embedded credentials, query parameters, or fragments. An empty list intentionally permits no jobs.

6. **Generate `CRONOSS_ENCRYPTION_KEY`.** Run this locally, paste the 64-character result into `.env`, and keep it backed up. Changing or losing it prevents existing encrypted bodies and headers from being read.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

7. **Create the schema and start the app.**

   ```sh
   npm run db:setup
   npm run dev
   ```

   Open [localhost:3000](http://localhost:3000), choose **Open workspace**, and sign up. Restart the server after changing `.env`.

## Try one complete workflow

- Choose **New job**, name it, select an approved URL, and leave the method as `GET`. Use a one-minute interval for a quick test. The first run is due immediately; allow a poll cycle.
- Open the job to see its attempts. **Pause** stops future scheduled runs; **Run now** still works while paused. Edit the schedule, resume it, or delete it and its history. Create a new job to change the destination or credentials.
- In a second browser profile, sign in with another account. Its register should be empty, and opening the first account’s job URL should report “Job not found.”
- Open `/api/health` for database availability. A 200 means the web process can query the database; it is not a worker heartbeat.

## Operation and limits

- Run on a continuously running Node.js service with PostgreSQL. Set the same environment values on the host, use Clerk **production** keys/domain for a real deployment, run `npm ci`, `npm run db:setup`, `npm run build`, then `npm start`. Public Clerk values must be present **at build time** as well as runtime. A sleeping or serverless-only deployment will miss intervals.
- The worker checks for due jobs every 15 seconds, up to 10 per batch. Jobs use fixed intervals measured from completion, not calendar cron expressions. It does not replay every interval missed during downtime. Set `CRONOSS_SCHEDULER=off` to run a web instance without the poller.
- `GET` and `HEAD` can retry network errors, timeouts, 408, 429, and 5xx with exponential backoff. Mutating requests do not automatically retry. A lease limits overlapping attempts; it does **not** guarantee exactly-once delivery after a crash.
- Designed for trusted accounts and operator-owned targets. Use Clerk’s restricted sign-up mode for a shared deployment. The allowlist is not a sandbox for user-controlled DNS. Before unrestricted public signup, add per-account quotas/rate limits, egress network controls, a retention policy, and account-deletion cleanup. History is retained until the job is deleted. A timeout does not undo work already started by the target.
- **Existing data:** setup assumes an empty database. If upgrading the old shared schema, stop the old worker and back up first. For an exact match to the initial migration, baseline it with `npx prisma migrate resolve --applied 20261129000100_initial` before deploying the ownership migration. Do not baseline a mismatched schema or reset a database with data. Legacy jobs remain unowned, disabled and inaccessible; recreate them under the right account, then separately retire any old plaintext credentials/backups.

## Checks and troubleshooting

```sh
npm run lint
npm test
npm run build
```

`npm test` always checks validation, target policy, and encryption. To include the lease/retry integration test, use a **separate disposable database**: set `TEST_DATABASE_URL` in your shell, run `DATABASE_URL="$TEST_DATABASE_URL" npm run db:setup`, then `npm test`. The test uses real PostgreSQL and a simulated HTTP target.

- **No endpoints in the form?** Check the allowlist syntax and restart Next.js.
- **No automatic runs?** Check `/api/health`, migrations, the job’s enabled state, and that the Node process is awake with the scheduler on.
- **Clerk cannot load?** Confirm both keys come from the same application and instance. Restart dev, or rebuild if you changed a public key in production.

Read [Project learnings & interview notes](docs/LEARNINGS.md) for the design walkthrough and a resume bullet. [Project plan](docs/PROJECT_PLAN.md) preserves the original roadmap.
