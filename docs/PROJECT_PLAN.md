# Cronoss

> Historical plan for the original private MVP. For the implemented features and current setup, use the [README](../README.md) and [project learnings](LEARNINGS.md). Some items listed as future work below have since shipped.

Cronoss is a focused HTTP job scheduler for keeping personal projects warm and observable. It can periodically request Supabase, Render, or any other HTTP endpoint, record every run, retry transient failures, and expose a small dashboard for control.

## MVP capabilities

- Create scheduled HTTP jobs using `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, or `HEAD`.
- Choose common intervals from one minute through one month (the initial UI offers five minutes, fifteen minutes, hourly, and daily schedules).
- Configure request timeouts, retries, headers/body through the API, and enable/disable jobs.
- View job status, last response code, latency, and next execution time.
- Run a job immediately.
- Persist jobs and execution attempts in PostgreSQL with Prisma.
- Expose `/api/health` for an independent uptime monitor.

## Stack

- Next.js App Router and TypeScript
- React and Tailwind CSS
- Prisma ORM
- PostgreSQL
- Native `fetch` and `AbortController`
- Zod validation

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create an environment file:

   ```bash
   cp .env.example .env
   ```

3. Set `DATABASE_URL` to a PostgreSQL database, then create the schema:

   ```bash
   npx prisma migrate dev --name init
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

Open `http://localhost:3000`.

For a quick local database, use PostgreSQL through Docker, a local installation, or a managed PostgreSQL provider. Do not commit `.env` or credentials.

## Production architecture

The first version is a modular monolith. The web API and scheduler share the same code and database. During local development, the scheduler starts through Next.js instrumentation and checks for due jobs every 15 seconds.

For production, Cronoss should run on an always-on Node.js service. The scheduler must not be deployed only on a sleeping/serverless process, because that recreates the problem it is meant to solve. The preferred future deployment is:

```text
Web/API service ─┐
                 ├── PostgreSQL
Always-on worker ┘
```

The worker should eventually be a separate process with database-backed leases so multiple worker instances cannot run the same job at once. The current MVP is suitable for a single worker instance.

## Reliability model

- Jobs are persisted; in-memory timers are not the source of truth.
- Every attempt is written to `JobRun`.
- Requests have configurable timeouts.
- Network errors, 408, 429, and 5xx responses are retried with exponential backoff.
- Successful and failed results update the job's latest status.
- A health endpoint can be monitored independently.

Cronoss cannot guarantee that a provider will never pause or reject a service. It guarantees that Cronoss attempts the configured request and makes the result visible.

## API outline

- `GET /api/jobs` — list jobs
- `POST /api/jobs` — create a job
- `PATCH /api/jobs/:id` — edit a job or change enabled state
- `DELETE /api/jobs/:id` — delete a job
- `POST /api/jobs/:id/run` — execute immediately
- `GET /api/health` — check Cronoss and database availability

## Data model

`Job` stores the target request and scheduling state. `JobRun` stores each attempt, including status, HTTP code, latency, retry number, and error details.

The schema is intentionally ready for a future `User` model, authentication, notification channels, cron expressions, and worker leases. Those are not included in the personal-use MVP to keep the first release small and reliable.

## Three-day implementation plan

### Day 1 — Core

- Project setup
- Prisma schema and database connection
- Job CRUD API
- Scheduler loop
- HTTP executor
- Execution history

### Day 2 — Dashboard and reliability

- Dashboard and job form
- Enable/disable and run-now actions
- Timeouts and retries
- Startup recovery behavior
- Request validation
- Concurrency limits

### Day 3 — Deployment and verification

- Deploy an always-on service
- Add worker heartbeat and structured logs
- Add rate limiting and authentication
- Test restarts, timeout failures, 5xx responses, duplicate claims, and disabled jobs
- Add notifications such as email, Discord, or Telegram

## Next improvements

1. Add authentication before public deployment.
2. Split the scheduler into a dedicated worker process.
3. Add database leases (`lockedUntil`, `lockedBy`) for multi-instance execution.
4. Add custom cron expressions and explicit missed-run policies.
5. Add execution history UI and pagination.
6. Add notification integrations.
7. Add rate limits, SSRF protection, and target allowlists.
8. Add tests for scheduling, retries, and job claiming.
9. Add request header editing to the dashboard.
10. Add cleanup/retention for old `JobRun` records.

## Security notes

This MVP should be treated as a private tool. Before public signup or multi-user operation, add authentication, authorization, encrypted secret storage, request body limits, audit logs, and SSRF protections. A public scheduler must not allow requests to cloud metadata endpoints, localhost, private network ranges, or arbitrary internal services.
