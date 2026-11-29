import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

// Opt-in: migrate a disposable TEST_DATABASE_URL first. All created rows have a unique owner.
test("ownership, lease, retry history and scheduling against Postgres", { skip: !process.env.TEST_DATABASE_URL }, async t => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const { db } = await import("../src/lib/db");
  const { executeJob } = await import("../src/lib/executor");
  const ownerId = `test-${randomUUID()}`;
  const url = "https://cronoss-test.invalid/health";
  t.after(async () => { await db.job.deleteMany({ where: { ownerId } }); await db.$disconnect(); });
  const job = await db.job.create({ data: { ownerId, name: "health", url, retryCount: 1 } });
  let requests = 0;
  const send = async () => ++requests === 1 ? 503 : 200;
  assert.equal(await executeJob(job.id, "not-owner", false, send), "missing");
  const results = await Promise.all([executeJob(job.id, ownerId, true, send), executeJob(job.id, ownerId, true, send)]);
  assert.ok(results.includes("busy"));
  assert.ok(results.some(r => typeof r === "object" && r.status === "success"));
  const updated = await db.job.findUniqueOrThrow({ where: { id: job.id }, include: { runs: { orderBy: { attemptNumber: "asc" } } } });
  assert.deepEqual(updated.runs.map(r => r.responseCode), [503, 200]);
  assert.deepEqual(updated.runs.map(r => r.trigger), ["scheduled", "scheduled"]);
  assert.equal(updated.lockedUntil, null);
  assert.ok(updated.nextRunAt > updated.lastRunAt!);
  await db.job.update({ where: { id: job.id }, data: { enabled: false, nextRunAt: new Date(0) } });
  assert.equal(await executeJob(job.id, ownerId, true), "busy");
  assert.equal(await executeJob(job.id, ownerId, false, send), "cooldown");
  assert.equal(requests, 2);
  await db.job.update({ where: { id: job.id }, data: { lastRunAt: new Date(0) } });
  await executeJob(job.id, ownerId, false, send);
  assert.equal((await db.jobRun.findFirstOrThrow({ where: { jobId: job.id }, orderBy: { startedAt: "desc" } })).trigger, "manual");
});
