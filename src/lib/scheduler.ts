import { db } from "@/lib/db";
import { executeJob } from "@/lib/executor";

let started = false;

export function startScheduler() {
  if (started || process.env.NODE_ENV === "test") return;
  started = true;

  const tick = async () => {
    const jobs = await db.job.findMany({ where: { enabled: true, nextRunAt: { lte: new Date() } }, take: 10 });
    await Promise.allSettled(jobs.map((job) => executeJob(job.id)));
  };

  void tick();
  setInterval(() => void tick(), 15000);
}
