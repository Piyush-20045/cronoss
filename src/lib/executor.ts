import { db } from "@/lib/db";
import { nextRunFrom } from "@/lib/jobs";

const RETRYABLE_CODES = new Set([408, 429]);

function isRetryable(error: unknown, responseCode?: number) {
  return Boolean(error) || (responseCode !== undefined && (RETRYABLE_CODES.has(responseCode) || responseCode >= 500));
}

export async function executeJob(jobId: string) {
  const job = await db.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error("Job not found");

  let lastError: string | undefined;
  let finalCode: number | undefined;
  let finalLatency: number | undefined;
  let finalStatus = "failed";

  for (let attempt = 1; attempt <= job.retryCount + 1; attempt++) {
    const startedAt = new Date();
    const run = await db.jobRun.create({ data: { jobId, status: "running", attemptNumber: attempt, startedAt } });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), job.timeoutSeconds * 1000);

    try {
      const response = await fetch(job.url, {
        method: job.method,
        headers: (job.headers as Record<string, string> | null) ?? {},
        body: ["GET", "HEAD"].includes(job.method) ? undefined : job.body ?? undefined,
        signal: controller.signal,
      });
      const latency = Date.now() - startedAt.getTime();
      finalCode = response.status;
      finalLatency = latency;
      finalStatus = response.ok ? "success" : "failed";
      lastError = response.ok ? undefined : `Target returned HTTP ${response.status}`;
      await db.jobRun.update({ where: { id: run.id }, data: { status: finalStatus, responseCode: response.status, responseTimeMs: latency, finishedAt: new Date(), errorMessage: lastError } });

      if (response.ok || !isRetryable(undefined, response.status) || attempt > job.retryCount) break;
    } catch (error) {
      finalLatency = Date.now() - startedAt.getTime();
      lastError = error instanceof Error ? error.name === "AbortError" ? `Request timed out after ${job.timeoutSeconds}s` : error.message : "Request failed";
      await db.jobRun.update({ where: { id: run.id }, data: { status: "failed", responseTimeMs: finalLatency, finishedAt: new Date(), errorMessage: lastError } });
      if (!isRetryable(error) || attempt > job.retryCount) break;
    } finally {
      clearTimeout(timeout);
    }

    await new Promise((resolve) => setTimeout(resolve, Math.min(30000, 1000 * 2 ** (attempt - 1))));
  }

  const finishedAt = new Date();
  await db.job.update({
    where: { id: jobId },
    data: { lastRunAt: finishedAt, lastStatus: finalStatus, lastResponseCode: finalCode, lastLatencyMs: finalLatency, nextRunAt: nextRunFrom(finishedAt, job.intervalSeconds) },
  });

  return { status: finalStatus, responseCode: finalCode, latencyMs: finalLatency, error: lastError };
}
