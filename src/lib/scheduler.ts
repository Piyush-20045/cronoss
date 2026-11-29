import { db } from "@/lib/db";
import { executeJob } from "@/lib/executor";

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
}
