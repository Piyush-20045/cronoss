import { db } from "@/lib/db";
import { failure, jobFields, withOwner } from "@/lib/job-api";
import { jobSchema } from "@/lib/jobs";
import { seal } from "@/lib/request-config";
import { resolveTarget, TargetError } from "@/lib/target";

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
    try { await resolveTarget(job.url); } catch (err) {
      if (err instanceof TargetError) return failure(err.message, 400);
      throw err;
    }
    const created = await db.$transaction(async tx => {
      // Serialize creates for this account so concurrent submissions cannot exceed its quota.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${ownerId}::text, 0))`;
      if (await tx.job.count({ where: { ownerId } }) >= 20) return null;
      return tx.job.create({ data: { ...job, ownerId, requestConfig: seal({ body, headers }) }, select: jobFields });
    });
    if (!created) return failure("Your workspace has reached its 20-job limit.", 409);
    return Response.json(created, { status: 201 });
  });
}
