import { db } from "@/lib/db";
import { missing, withOwner } from "@/lib/job-api";
import { hasShortHistory, HISTORY_WINDOW_MS } from "@/lib/history-policy";

export function GET(_: Request, { params }: RouteContext<"/api/jobs/[id]/runs">) {
  return withOwner(async ownerId => {
    const job = await db.job.findUnique({ where: { id: (await params).id, ownerId },
      select: { id: true, intervalSeconds: true, url: true },
    });
    if (!job) return missing();
    const runs = await db.jobRun.findMany({ where: { jobId: job.id,
      ...(hasShortHistory(job) && { startedAt: { gte: new Date(Date.now() - HISTORY_WINDOW_MS) } }),
    }, take: 50, orderBy: { startedAt: "desc" } });
    return Response.json(runs);
  });
}
