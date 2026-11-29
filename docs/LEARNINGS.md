# Cronoss in an interview

**30-second explanation:** “I built a scheduler for HTTP endpoints. You sign in, pick a URL and interval, and Cronoss records each response. The interesting part was handling two requests to run the same job at once, and deciding when a failed request is safe to retry.”

## Follow one job

1. **Identity.** Clerk handles sign-in and sessions. The Next.js proxy protects workspace pages. Inside `/api/jobs`, the server uses the verified `userId` as `ownerId`; it never trusts an owner sent by the browser. Authentication answers *who are you?* The database filter answers *is this yours?*
2. **Validation and storage.** Users submit their own HTTPS endpoints. Zod checks request settings. The worker resolves DNS, rejects nonpublic addresses, and connects to a checked IP while verifying the site's TLS certificate. Prisma stores the schedule in `Job`; optional headers/body are encrypted with AES-GCM.
3. **Execution.** Every 15 seconds the worker looks up due jobs. The due-time index helps it avoid scanning every schedule. A conditional database update claims a lease; only the caller that wins runs the request. Manual and scheduled runs use the same executor.
4. **Observation.** Each attempt creates a `JobRun`. Its HTTP code, elapsed milliseconds, and error survive restarts. `Job` stores the latest summary, so the register can show current state without loading every attempt. The detail view polls for the most recent 50.

## Decisions worth explaining

- **Why a lease?** A check-then-run in JavaScript races across processes. An atomic claim in Postgres lets one caller win. The lease expires after a crash, but a crash after delivery and before saving the result can still repeat the request.
- **Why not retry everything?** A `503` on a health check is often temporary. Retrying a `POST` after a timeout might duplicate a payment or notification. Cronoss backs off between read retries and avoids automatic retries of writes.
- **What does “every five minutes” mean?** The next due time is five minutes *after completion*. Polling adds some delay. This favors predictable spacing over precise wall-clock execution.
- **What’s the deployment tradeoff?** One always-on Node service is simple to run. Slow targets can occupy a whole polling batch. At larger scale I’d split out workers, add run-history retention, and measure queue delay before choosing capacity.

## Show, then tell

Create a `GET` job, pause it, click **Run now**, and show the attempt in its history. Explain why paused jobs can still be tested. Then open the same job as a second user to demonstrate ownership. To discuss reliability, point to `tests/execution.test.ts`: two callers compete for one due job and a simulated `503 → 200` produces two attempt records.

**Resume bullet:** Built a multi-user HTTP job scheduler with Next.js, Clerk, Prisma, and PostgreSQL; implemented owner-scoped APIs, database-backed execution leases, bounded retries, and per-attempt monitoring.

**Code map:** `src/proxy.ts` → page protection; `src/app/api/jobs/` → job API; `prisma/schema.prisma` → data model; `src/lib/scheduler.ts` → polling; `src/lib/executor.ts` → claims, retries, and history; `src/components/` → workspace UI.
