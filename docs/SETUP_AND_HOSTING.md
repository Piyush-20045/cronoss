# Connect a Supabase project and deploy Cronoss

## Check a Supabase database once a day

Leave Cronoss’s `DATABASE_URL` pointing to **Neon**. A monitored Supabase project is a job destination, not the database that stores schedules.

1. In the Supabase project you want to monitor, open **SQL Editor → New query** and run:

   ```sql
   create or replace function public.cronoss_ping()
   returns integer language sql stable security invoker
   as $$ select 1 $$;

   grant execute on function public.cronoss_ping() to anon;
   ```

   The function returns `1`. It does not read images, payment records, or users, and needs no changes to table permissions or row-level security policies.

2. Copy the **Project URL** from Supabase’s **Connect** panel and the `sb_publishable_…` key from **Settings → API Keys**. The project’s Data API must be enabled and expose the schema containing the function (normally `public`).
3. In Cronoss, select **New job → Supabase database check**. Name it, e.g. `Logofy database health`. For the endpoint, append `/rest/v1/rpc/cronoss_ping` to the Project URL. Paste the publishable key in the dedicated field; Cronoss adds the `apikey` header. Leave method **GET**, interval **1440 minutes**, timeout **30 seconds**, retries **2**. No request body or additional headers are needed.
4. Select **Create job** and wait for the first **scheduled → HTTP 200** in history. A `404` usually means the function is missing or not exposed. For `401`/`403`, check the key belongs to that project and `anon` can execute the function. Never use a service-role key to work around a permission error.

This checks that the database can execute a query. It is not a backup or a guarantee against provider pauses.

## Recommended first deployment: one paid Render web service

Cronoss polls Neon every 15 seconds from inside its Node process. A non-sleeping Render web service runs both the Next.js app and the scheduler. You do not need a second worker service or another database.

1. In Render, create a **Web Service** from the GitHub repository. Choose **Node**, an always-on instance, and Node **24 LTS**. Set `NODE_VERSION=24` if needed. The free sleeping instance is not suitable for reliable schedules.
2. Add the environment variables listed in `.env.example`, including your existing Neon URL and encryption key, **production** Clerk keys and sign-in paths, and `CRONOSS_SCHEDULER=on`. Configure Clerk for the deployed domain. Keep the encryption key the same so existing job headers remain readable.
3. Set the **build command** to `npm ci --include=dev && npx prisma generate && npm run build`, **pre-deploy command** to `npx prisma migrate deploy`, **start command** to `npm start`, and **health check path** to `/api/health`.
4. Once the production service is ready, stop local workers using the same Neon database (or set their `CRONOSS_SCHEDULER=off` and restart). Close the dashboard, let a job come due, then reopen it and confirm a new **scheduled** run. A successful health probe alone only tests the database connection.

**Why not Vercel or Cloudflare alone?** Vercel can host the Next.js web UI, but a request-scoped function cannot reliably keep this polling loop running. You would need a separately hosted always-on worker or a redesigned, externally triggered dispatcher. Cloudflare offers [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) for event-driven scheduling; using them here means adapting the poller and checking the Node networking and Prisma code against its runtime. Neither migration is needed for a first launch on Render. The app can be free for users while the operator pays for hosting.
