import { z } from "zod";
import { db } from "@/lib/db";
import { failure, jobFields, missing, withOwner } from "@/lib/job-api";
import { jobSchema } from "@/lib/jobs";

type Context = RouteContext<"/api/jobs/[id]">;
const changes = jobSchema.pick({ name: true, intervalSeconds: true, retryCount: true, timeoutSeconds: true })
  .partial().extend({ enabled: z.boolean().optional() }).strict();

export function GET(_: Request, { params }: Context) {
  return withOwner(async ownerId => {
    const job = await db.job.findUnique({ where: { id: (await params).id, ownerId }, select: jobFields });
    return job ? Response.json(job) : missing();
  });
}

export function PATCH(request: Request, { params }: Context) {
  return withOwner(async ownerId => {
    const parsed = changes.safeParse(await request.json().catch(() => null));
    if (!parsed.success || !Object.keys(parsed.data).length) return failure("Provide a valid schedule or enabled state.", 400);
    const data = parsed.data;
    const result = await db.job.updateMany({ where: { id: (await params).id, ownerId }, data: {
      ...data, nextRunAt: data.enabled === true ? new Date() : data.intervalSeconds ? new Date(Date.now() + data.intervalSeconds * 1000) : undefined,
    } });
    return result.count ? Response.json({ updated: true }) : missing();
  });
}

export function DELETE(_: Request, { params }: Context) {
  return withOwner(async ownerId => {
    const result = await db.job.deleteMany({ where: { id: (await params).id, ownerId } });
    return result.count ? new Response(null, { status: 204 }) : missing();
  });
}
