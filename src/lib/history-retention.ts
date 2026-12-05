import { db } from "@/lib/db";
import { CLEANUP_INTERVAL_MS, HISTORY_WINDOW_MS } from "@/lib/history-policy";

export async function cleanupHistory(now = new Date()) {
  return db.$transaction(async tx => {
    // Serialize across workers; transaction-scoped locks release even on failure.
    const [lock] = await tx.$queryRaw<{ acquired: boolean }[]>`
      SELECT pg_try_advisory_xact_lock(14703291) AS acquired`;
    if (!lock.acquired) return 0;
    const key = "frequent-job-history";
    const previous = await tx.maintenanceTask.findUnique({ where: { key } });
    if (previous && now.getTime() - previous.lastCompletedAt.getTime() < CLEANUP_INTERVAL_MS) return 0;
    const cutoff = new Date(now.getTime() - HISTORY_WINDOW_MS);
    let deleted = 0;
    // Bounded batches avoid one unbounded DELETE when a server returns after downtime.
    // At most 50,000 rows per daily sweep; a larger backlog drains on later days.
    // Prisma stores UTC in timestamp-without-time-zone columns; normalize the raw cutoff
    // explicitly so a server's local timezone cannot delete boundary rows early.
    for (let batch = 0; batch < 50; batch++) {
      const count = await tx.$executeRaw`
        DELETE FROM "JobRun" WHERE "id" IN (
          SELECT r."id" FROM "JobRun" r JOIN "Job" j ON j."id" = r."jobId"
          WHERE r."startedAt" < (${cutoff}::timestamptz AT TIME ZONE 'UTC') AND r."finishedAt" IS NOT NULL
            AND r."status" IN ('success', 'failed')
            AND j."intervalSeconds" < 86400
            AND j."url" !~* '^https://[^/]+[.]supabase[.]co([/:]|$)'
          ORDER BY r."startedAt", r."id" LIMIT 1000
        )`;
      deleted += count;
      if (count < 1000) break;
    }
    await tx.maintenanceTask.upsert({ where: { key }, create: { key, lastCompletedAt: now }, update: { lastCompletedAt: now } });
    return deleted;
  }, { timeout: 60_000 });
}
