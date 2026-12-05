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

5. **Generate `CRONOSS_ENCRYPTION_KEY`.** Run this locally, paste the 64-character result into `.env`, and keep it backed up. Changing or losing it prevents existing encrypted bodies and headers from being read.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

6. **Create the schema and start the app.**

   ```sh
   npm run db:setup
   npm run dev
   ```

   Open [localhost:3000](http://localhost:3000), choose **Open workspace**, and sign up. Restart the server after changing `.env`.

## Try one complete workflow

**Recipes in New job:** Choose **Render service check** for a direct backend route such as `/ping` (10-minute interval, 90-second timeout), **Supabase database check** for a daily read-only SQL RPC using a publishable key, or **Custom HTTP task**. Each preset is editable. The Supabase recipe includes the SQL to create a function that returns `1` without reading application tables. A successful ping proves the endpoint answered at that time; provider sleep policies and free-tier quotas still apply.

- Choose **New job**, name it, paste your own public HTTPS URL, and leave the method as `GET`. Use a one-minute interval for a quick test. The first run is due immediately; allow a poll cycle. Every signed-in user can do this without asking the operator to add a URL. The former `CRONOSS_ALLOWED_TARGETS` variable is no longer read.
- Open the job to see its attempts. **Pause** stops future scheduled runs; **Run now** still works while paused. Edit the schedule, resume it, or delete it and its history. Create a new job to change the destination or credentials.
- In a second browser profile, sign in with another account. Its register should be empty, and opening the first account’s job URL should report “Job not found.”
- Open `/api/health` for database availability. A 200 means the web process can query the database; it is not a worker heartbeat.

## Operation and limits

For a step-by-step [Supabase health check and first production deployment](docs/SETUP_AND_HOSTING.md), including the exact job settings and Render commands, see the deployment guide.

- Run on a continuously running Node.js service with PostgreSQL. Set the same environment values on the host, use Clerk **production** keys/domain for a real deployment, run `npm ci`, `npm run db:setup`, `npm run build`, then `npm start`. Public Clerk values must be present **at build time** as well as runtime. A sleeping or serverless-only deployment will miss intervals.
- The worker checks for due jobs every 15 seconds, up to 10 per batch. Jobs use fixed intervals measured from completion, not calendar cron expressions. It does not replay every interval missed during downtime. Set `CRONOSS_SCHEDULER=off` to run a web instance without the poller.
- `GET` and `HEAD` can retry network errors, timeouts, 408, 429, and 5xx with exponential backoff. Mutating requests do not automatically retry. A lease limits overlapping attempts; it does **not** guarantee exactly-once delivery after a crash.
- **Public workspaces:** allow sign-ups in your production Clerk instance and share your deployed Cronoss URL. Each account can store 20 jobs. Manual runs have a 30-second cooldown after completion. Users should only schedule endpoints they are authorized to call. Use provider-level outbound network controls and ingress rate limits for a public deployment.
- **History retention:** jobs with an interval under 24 hours show their latest 50 attempts from the last 48 hours. Once per 24 hours the scheduler deletes older completed attempts in batches of 1,000, up to 50,000 per sweep. Typically this keeps 2–3 days on disk; downtime or a larger backlog can extend that. The daily gate is stored in PostgreSQL and shared across workers. It is checked on startup and hourly, independently of the 15-second execution poll. Supabase (`*.supabase.co`) and daily-or-slower jobs are exempt from both filtering and deletion. Classification uses the job’s current URL and interval. Running attempts and job configurations/latest summaries are preserved. With `CRONOSS_SCHEDULER=off`, automatic cleanup is off too.
- **Network policy:** job URLs use HTTPS on port 443 with a public domain and public IPv4 DNS records. Credentials belong in encrypted headers, not the URL. Query strings, fragments, IP literals, private network destinations, and following redirects are unsupported. At each attempt the worker connects to a checked IP and verifies TLS against the original hostname.
- **Existing data:** setup assumes an empty database. If upgrading the old shared schema, stop the old worker and back up first. For an exact match to the initial migration, baseline it with `npx prisma migrate resolve --applied 20261129000100_initial` before deploying the ownership migration. Do not baseline a mismatched schema or reset a database with data. Legacy jobs remain unowned, disabled and inaccessible; recreate them under the right account, then separately retire any old plaintext credentials/backups.

## Checks and troubleshooting

```sh
npm run lint
npm test
npm run build
```

`npm test` always checks validation, target policy, and encryption. To include the lease/retry integration test, use a **separate disposable database**: set `TEST_DATABASE_URL` in your shell, run `DATABASE_URL="$TEST_DATABASE_URL" npm run db:setup`, then `npm test`. The test uses real PostgreSQL and a simulated HTTP target.

- **Endpoint rejected?** Use the backend’s direct HTTPS health URL. Check its DNS A records point to public addresses. For a Render backend behind a Vercel frontend, a cached frontend page may never call Render.
- **No automatic runs?** Check `/api/health`, migrations, the job’s enabled state, and that the Node process is awake with the scheduler on.
- **Manual success, scheduled “Target is no longer approved”?** That wording came from the retired allowlist worker, before any network request. Stop/restart any old Cronoss processes attached to the same database (including previous deployments). Run `npm run db:setup` and launch the current build. In development use `npm run dev`: it restarts the Node process on worker source edits, while ordinary UI edits still hot-reload. In production redeploy the app **and every scheduler** from the same revision. Wait for the next due time without clicking Run now; a new **scheduled** row should appear. Older records have an unrecorded trigger.
- **Clerk cannot load?** Confirm both keys come from the same application and instance. Restart dev, or rebuild if you changed a public key in production.

Read [Project learnings & interview notes](docs/LEARNINGS.md) for the design walkthrough and a resume bullet. [Project plan](docs/PROJECT_PLAN.md) preserves the original roadmap.
