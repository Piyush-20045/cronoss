import { db } from "@/lib/db";
import { executeJob } from "@/lib/executor";
import { cleanupHistory } from "@/lib/history-retention";

const runtime = globalThis as typeof globalThis & { cronossStarted?: boolean };

export function startScheduler() {
  if (runtime.cronossStarted || process.env.CRONOSS_SCHEDULER === "off" || process.env.NODE_ENV === "test") return;
  runtime.cronossStarted = true;
  console.info("Cronoss scheduler online: public HTTPS targets, 15s polling, run triggers recorded.");
  let polling = false;
  async function tick() {
    if (polling) return;
    polling = true;
    try {
      const now = new Date();
      const jobs = await db.job.findMany({ where: { enabled: true, ownerId: { not: null }, nextRunAt: { lte: now },
        OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }] },
        orderBy: { nextRunAt: "asc" }, take: 10, select: { id: true, ownerId: true } });
      const results = await Promise.allSettled(jobs.map(job => executeJob(job.id, job.ownerId!, true)));
      if (results.some(result => result.status === "rejected")) console.error("Cronoss: could not persist a job execution.");
    } catch {
      console.error("Cronoss: polling failed. Check DATABASE_URL and apply the migrations.");
    } finally { polling = false; }
  }
  void tick();
  setInterval(() => void tick(), 15_000).unref();
  let cleaning = false;
  async function maintain() {
    if (cleaning) return;
    cleaning = true;
    try { await cleanupHistory(); }
    catch { console.error("Cronoss: history cleanup failed; will retry in one hour."); }
    finally { cleaning = false; }
  }
  // Check hourly, but the persisted daily gate permits only one sweep per 24 hours.
  void maintain();
  setInterval(() => void maintain(), 60 * 60_000).unref();
}
