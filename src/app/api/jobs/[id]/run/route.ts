import { NextResponse } from "next/server";
import { executeJob } from "@/lib/executor";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try { return NextResponse.json(await executeJob(id)); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Execution failed" }, { status: 404 }); }
}
