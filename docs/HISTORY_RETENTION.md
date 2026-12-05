# Execution history retention

- Jobs scheduled **more than once per day** show at most 50 attempts from the last **48 hours**.
- Completed success/failure attempts older than 48 hours are deleted in a **daily sweep**, not after every execution. Usually 2–3 days of rows remain physically stored between sweeps.
- Each sweep deletes in batches of 1,000, capped at 50,000 rows. An unusually large backlog is drained over subsequent days.
- `*.supabase.co` jobs are exempt, even if configured more frequently. Jobs scheduled daily or less often are also exempt. They continue showing their latest 50 attempts without a time filter.
- The rule uses the **current job URL and interval**. Changing the interval can change retention. Already deleted history cannot be restored by editing the schedule.
- The job itself, its configuration, latest result, and still-running attempts are not deleted.

The scheduler checks maintenance on startup and hourly. A PostgreSQL timestamp gates it to once per 24 hours; an advisory lock prevents concurrent sweeps across workers. Cleanup rolls back on failure and retries later. With the scheduler off, no cleanup runs. After downtime the first eligible sweep catches up within its row limit.

## Enable after pulling this change

```sh
npm run db:setup
```

Restart/redeploy the scheduler after migrating. No extra environment variables are needed. The first sweep may immediately remove eligible old history.

## Storage impact

A successful five-minute job produces 288 rows/day before retries. Two days is about 576 rows, rather than about 8,640 over 30 days. The display still shows only the latest 50. Normal PostgreSQL vacuum makes space from deleted rows reusable; it does not necessarily shrink the database files immediately. This bounds history growth, not CPU usage or Neon compute hours. Keep backups and monitor exempt jobs as well.
