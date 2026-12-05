import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hasShortHistory, HISTORY_WINDOW_MS } from "../src/lib/history-policy";

test("frequent tasks get a short history, Supabase and daily tasks do not", () => {
  assert.equal(hasShortHistory({ url: "https://app.onrender.com/ping", intervalSeconds: 600 }), true);
  assert.equal(hasShortHistory({ url: "https://example.com/task", intervalSeconds: 900 }), true);
  assert.equal(hasShortHistory({ url: "https://example.com/task", intervalSeconds: 86400 }), false);
  assert.equal(hasShortHistory({ url: "https://project.SUPABASE.co/rest/v1/rpc/cronoss_ping", intervalSeconds: 60 }), false);
  assert.equal(hasShortHistory({ url: "https://example.com/supabase.co", intervalSeconds: 60 }), true);
});

test("daily sweeps delete only expired completed frequent-task attempts", { skip: !process.env.TEST_DATABASE_URL }, async t => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const { db } = await import("../src/lib/db");
  const { cleanupHistory } = await import("../src/lib/history-retention");
  const ownerId = `retention-${randomUUID()}`;
  t.after(async () => {
    await db.job.deleteMany({ where: { ownerId } });
    await db.maintenanceTask.deleteMany({ where: { key: "frequent-job-history" } });
    await db.$disconnect();
  });
  const now = new Date("2040-06-10T12:00:00Z");
  const cutoff = new Date(now.getTime() - HISTORY_WINDOW_MS);
  const old = new Date(cutoff.getTime() - 1000);
  const job = await db.job.create({ data: { ownerId, name: "frequent", url: "https://example.com/ping", intervalSeconds: 600, lastStatus: "success", enabled: false } });
  const makeRun = (jobId: string, startedAt: Date, status = "success") => db.jobRun.create({ data: {
    jobId, startedAt, status, finishedAt: status === "running" ? null : startedAt,
  } });
  const expired = await makeRun(job.id, old);
  const failed = await makeRun(job.id, old, "failed");
  await db.jobRun.createMany({ data: Array.from({ length: 1001 }, () => ({
    jobId: job.id, startedAt: old, finishedAt: old, status: "success",
  })) });
  const boundary = await makeRun(job.id, cutoff);
  const active = await makeRun(job.id, old, "running");
  const daily = await db.job.create({ data: { ownerId, name: "daily", url: "https://example.com/task", intervalSeconds: 86400 } });
  const dailyRun = await makeRun(daily.id, old);
  const supabase = await db.job.create({ data: { ownerId, name: "database", url: "https://project.SUPABASE.co/rest/v1/rpc/cronoss_ping", intervalSeconds: 600 } });
  const supabaseRun = await makeRun(supabase.id, old);
  await db.maintenanceTask.deleteMany({ where: { key: "frequent-job-history" } });

  const results = await Promise.all([cleanupHistory(now), cleanupHistory(now)]);
  assert.equal(results.reduce((sum, count) => sum + count, 0), 1003);
  assert.equal(await db.jobRun.count({ where: { id: { in: [expired.id, failed.id] } } }), 0);
  assert.equal(await db.jobRun.count({ where: { id: { in: [boundary.id, active.id, dailyRun.id, supabaseRun.id] } } }), 4);
  assert.equal((await db.job.findUniqueOrThrow({ where: { id: job.id } })).lastStatus, "success");
  // A fresh client/process still sees the persisted gate: no second cleanup before 24h.
  assert.equal(await cleanupHistory(new Date(now.getTime() + 23 * 3600_000)), 0);
  assert.ok(await db.jobRun.findUnique({ where: { id: boundary.id } }));
  assert.equal(await cleanupHistory(new Date(now.getTime() + 24 * 3600_000)), 1);
  assert.equal(await db.jobRun.findUnique({ where: { id: boundary.id } }), null);
});
