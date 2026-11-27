import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { jobSchema } from "@/lib/jobs";

export async function GET() {
  const jobs = await db.job.findMany({ orderBy: { createdAt: "desc" }, include: { runs: { orderBy: { startedAt: "desc" }, take: 1 } } });
  return NextResponse.json(jobs);
}

export async function POST(request: Request) {
  const parsed = jobSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid job" }, { status: 400 });
  const job = await db.job.create({ data: { ...parsed.data, nextRunAt: new Date() } });
  return NextResponse.json(job, { status: 201 });
}
