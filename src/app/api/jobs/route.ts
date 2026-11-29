import { db } from "@/lib/db";
import { failure, invalidTarget, jobFields, withOwner } from "@/lib/job-api";
import { jobSchema } from "@/lib/jobs";
import { seal } from "@/lib/request-config";
import { allowedTarget } from "@/lib/target";

export function GET() {
  return withOwner(async ownerId => Response.json(await db.job.findMany({
    where: { ownerId }, select: jobFields, orderBy: { createdAt: "desc" },
  })));
}

export function POST(request: Request) {
  return withOwner(async ownerId => {
    const parsed = jobSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(parsed.error.issues[0].message, 400);
    const { body, headers, ...job } = parsed.data;
    if (!allowedTarget(job.url)) return invalidTarget();
    const created = await db.job.create({
      data: { ...job, ownerId, requestConfig: seal({ body, headers }) }, select: jobFields,
    });
    return Response.json(created, { status: 201 });
  });
}
