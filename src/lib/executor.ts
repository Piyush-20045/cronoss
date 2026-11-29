import { db } from "@/lib/db";
import { nextRunFrom } from "@/lib/jobs";
import { unseal } from "@/lib/request-config";
import { requestStatus, TargetError } from "@/lib/target";

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function executeJob(id: string, ownerId: string, scheduled: boolean, send = requestStatus) {
  const job = await db.job.findUnique({ where: { id, ownerId } });
  if (!job) return "missing";
  const now = new Date();
  const manualCutoff = new Date(now.getTime() - 30_000);
  if (!scheduled && job.lastRunAt && job.lastRunAt > manualCutoff) return "cooldown";
  // One atomic claim covers both Run now and the poller. Expiry recovers a crashed worker.
  // 15 minutes exceeds six maximum-length attempts plus all five backoff delays.
  const lockedUntil = new Date(now.getTime() + 15 * 60_000);
  const claim = await db.job.updateMany({ where: {
    id, ownerId, ...(scheduled ? { enabled: true, nextRunAt: { lte: now } } : {
      AND: [{ OR: [{ lastRunAt: null }, { lastRunAt: { lte: manualCutoff } }] }],
    }),
    OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
  }, data: { lockedUntil } });
  if (!claim.count) return "busy";

  let responseCode: number | null = null, latencyMs = 0, error: string | null = null;
  try {
    for (let attempt = 1; attempt <= job.retryCount + 1; attempt++) {
      const startedAt = new Date();
      const run = await db.jobRun.create({ data: { jobId: id, startedAt, attemptNumber: attempt,
        status: "running", trigger: scheduled ? "scheduled" : "manual" } });
      let retry = false;
      responseCode = null;
      error = null;
      try {
        const config = unseal(job.requestConfig);
        // A lost response does not prove a mutation failed. Auto-retry only reads.
        retry = ["GET", "HEAD"].includes(job.method);
        responseCode = await send(job.url, { method: job.method, headers: config.headers,
          body: retry ? undefined : config.body, timeoutSeconds: job.timeoutSeconds,
        });
        error = responseCode >= 200 && responseCode < 300 ? null : `Target returned HTTP ${responseCode}`;
        retry &&= [408, 429].includes(responseCode) || responseCode >= 500;
      } catch (cause) {
        if (cause instanceof TargetError) retry = false;
        error = cause instanceof TargetError ? cause.message :
          cause instanceof Error && ["TimeoutError", "AbortError"].includes(cause.name) ? "Request timed out." : "Request failed. Check the endpoint and request settings.";
      }
      latencyMs = Date.now() - startedAt.getTime();
      await db.jobRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), status: error ? "failed" : "success",
        responseTimeMs: latencyMs, responseCode, errorMessage: error } });
      if (!error || !retry || attempt > job.retryCount) break;
      await delay(1000 * 2 ** (attempt - 1));
    }
    const finished = new Date();
    const status = error ? "failed" : "success";
    await db.job.updateMany({ where: { id, ownerId, lockedUntil }, data: { lastStatus: status,
      lastRunAt: finished, lastLatencyMs: latencyMs, lastResponseCode: responseCode, nextRunAt: nextRunFrom(finished, job.intervalSeconds) } });
    return { status, responseCode, latencyMs, error };
  } finally {
    await db.job.updateMany({ where: { id, lockedUntil }, data: { lockedUntil: null } });
  }
}
