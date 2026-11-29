import { db } from "@/lib/db";
import { missing, withOwner } from "@/lib/job-api";

export function GET(_: Request, { params }: RouteContext<"/api/jobs/[id]/runs">) {
  return withOwner(async ownerId => {
    const job = await db.job.findUnique({ where: { id: (await params).id, ownerId },
      select: { runs: { take: 50, orderBy: { startedAt: "desc" } } },
    });
    return job ? Response.json(job.runs) : missing();
  });
}
