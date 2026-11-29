import { executeJob } from "@/lib/executor";
import { failure, missing, withOwner } from "@/lib/job-api";

export function POST(_: Request, { params }: RouteContext<"/api/jobs/[id]/run">) {
  return withOwner(async ownerId => {
    const result = await executeJob((await params).id, ownerId, false);
    if (result === "missing") return missing();
    if (result === "busy") return failure("This job is already running.", 409);
    return Response.json(result);
  });
}
