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
  process.env.CRONOSS_ALLOWED_TARGETS = url;
  t.after(async () => { await db.job.deleteMany({ where: { ownerId } }); await db.$disconnect(); });
  const job = await db.job.create({ data: { ownerId, name: "health", url, retryCount: 1 } });
  let requests = 0;
  t.mock.method(globalThis, "fetch", async (_url: string, opts: RequestInit) => {
    assert.equal(opts.redirect, "manual");
    return new Response(null, { status: ++requests === 1 ? 503 : 200 });
  });
  assert.equal(await executeJob(job.id, "not-owner", false), "missing");
  const results = await Promise.all([executeJob(job.id, ownerId, true), executeJob(job.id, ownerId, true)]);
  assert.ok(results.includes("busy"));
  assert.ok(results.some(r => typeof r === "object" && r.status === "success"));
  const updated = await db.job.findUniqueOrThrow({ where: { id: job.id }, include: { runs: { orderBy: { attemptNumber: "asc" } } } });
  assert.deepEqual(updated.runs.map(r => r.responseCode), [503, 200]);
  assert.equal(updated.lockedUntil, null);
  assert.ok(updated.nextRunAt > updated.lastRunAt!);
  await db.job.update({ where: { id: job.id }, data: { enabled: false, nextRunAt: new Date(0) } });
  assert.equal(await executeJob(job.id, ownerId, true), "busy");
  process.env.CRONOSS_ALLOWED_TARGETS = "";
  const blocked = await executeJob(job.id, ownerId, false);
  assert.ok(typeof blocked === "object" && blocked.status === "failed");
  assert.equal(requests, 2);
});
