import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { jobSchema } from "@/lib/jobs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  if (typeof body.enabled === "boolean" && Object.keys(body).length === 1) {
    const job = await db.job.update({ where: { id }, data: { enabled: body.enabled } });
    return NextResponse.json(job);
  }
  const parsed = jobSchema.partial().safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid job" }, { status: 400 });
  const job = await db.job.update({ where: { id }, data: parsed.data });
  return NextResponse.json(job);
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await db.job.delete({ where: { id } });
  return new Response(null, { status: 204 });
}
