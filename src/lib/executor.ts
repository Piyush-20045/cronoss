import { db } from "@/lib/db";
import { nextRunFrom } from "@/lib/jobs";
import { unseal } from "@/lib/request-config";
import { allowedTarget } from "@/lib/target";

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function executeJob(id: string, ownerId: string, scheduled: boolean) {
  const job = await db.job.findUnique({ where: { id, ownerId } });
  if (!job) return "missing";
  const now = new Date();
  // One atomic claim covers both Run now and the poller. Expiry recovers a crashed worker.
  // 15 minutes exceeds six maximum-length attempts plus all five backoff delays.
  const lockedUntil = new Date(now.getTime() + 15 * 60_000);
  const claim = await db.job.updateMany({ where: {
    id, ownerId, ...(scheduled && { enabled: true, nextRunAt: { lte: now } }),
    OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
  }, data: { lockedUntil } });
  if (!claim.count) return "busy";

  let responseCode: number | null = null, latencyMs = 0, error: string | null = null;
  try {
    for (let attempt = 1; attempt <= job.retryCount + 1; attempt++) {
      const startedAt = new Date();
      const run = await db.jobRun.create({ data: { jobId: id, startedAt, attemptNumber: attempt, status: "running" } });
      let retry = false;
      responseCode = null;
      error = null;
      try {
        if (!allowedTarget(job.url)) throw new Error("Target is no longer approved.");
        const config = unseal(job.requestConfig);
        // A lost response does not prove a mutation failed. Auto-retry only reads.
        retry = ["GET", "HEAD"].includes(job.method);
        const response = await fetch(job.url, { method: job.method, headers: config.headers,
          body: retry ? undefined : config.body, redirect: "manual", cache: "no-store",
          signal: AbortSignal.timeout(job.timeoutSeconds * 1000),
        });
        responseCode = response.status;
        error = response.ok ? null : `Target returned HTTP ${response.status}`;
        retry &&= [408, 429].includes(response.status) || response.status >= 500;
        // The monitor measures time to response headers and never stores response payloads.
        await response.body?.cancel();
      } catch (cause) {
        error = !allowedTarget(job.url) ? "Target is no longer approved." :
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
