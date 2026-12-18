
## Recommended free deployment: an Oracle Always Free VM

Use an Always Free-eligible Ubuntu VM in your OCI home region (e.g. Ampere A1 Flex with 1 OCPU and 6 GB RAM). Check the [current limits](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) in the console before provisioning. Capacity isn't guaranteed and Oracle can reclaim idle instances. Unlike a serverless function, a VM can run the existing 15-second scheduler between web requests.

For a strictly zero-cost beta, run PostgreSQL on the same VM, listening locally, and keep off-VM backups. Continuous polling prevents Neon from sleeping: at 0.25 CU for 30 days it needs about 180 CU-hours, above the [Neon Free allowance](https://neon.com/docs/introduction/plans). If moving existing jobs, back up and restore the database and preserve `CRONOSS_ENCRYPTION_KEY` before switching the worker over. This is Cronoss’s database, **not users’ monitored Supabase databases**.

Install Node 24 LTS and PostgreSQL, clone the repo, and set `.env` from `.env.example` with your local Postgres connection and production Clerk keys. Run `npm ci`, `npm run db:setup`, and `npm run build`. Run `npm start` under systemd with automatic restart, put an HTTPS reverse proxy in front, and configure Clerk for that domain. Verify a **scheduled** run with your local dev scheduler switched off. Free hosting is suitable for a beta, not an uptime guarantee.

## Paid managed alternative: one Render web service

Cronoss polls Neon every 15 seconds from inside its Node process. A non-sleeping Render web service runs both the Next.js app and the scheduler. You do not need a second worker service or another database.

1. In Render, create a **Web Service** from the GitHub repository. Choose **Node**, an always-on instance, and Node **24 LTS**. Set `NODE_VERSION=24` if needed. The free sleeping instance is not suitable for reliable schedules.
2. Add the environment variables listed in `.env.example`, including your existing Neon URL and encryption key, **production** Clerk keys and sign-in paths, and `CRONOSS_SCHEDULER=on`. Configure Clerk for the deployed domain. Keep the encryption key the same so existing job headers remain readable.
3. Set the **build command** to `npm ci --include=dev && npx prisma generate && npm run build`, **pre-deploy command** to `npx prisma migrate deploy`, **start command** to `npm start`, and **health check path** to `/api/health`.
4. Once the production service is ready, stop local workers using the same Neon database (or set their `CRONOSS_SCHEDULER=off` and restart). Close the dashboard, let a job come due, then reopen it and confirm a new **scheduled** run. A successful health probe alone only tests the database connection.

**Why not Vercel or Cloudflare alone?** Vercel can host the Next.js web UI, but a request-scoped function cannot reliably keep this polling loop running. You would need a separately hosted always-on worker or a redesigned, externally triggered dispatcher. Cloudflare offers [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) for event-driven scheduling; using them here means adapting the poller and checking the Node networking and Prisma code against its runtime. Neither migration is needed for a first launch on Render. The app can be free for users while the operator pays for hosting.
