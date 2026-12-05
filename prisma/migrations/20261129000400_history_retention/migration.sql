CREATE TABLE "MaintenanceTask" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "lastCompletedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "JobRun_startedAt_idx" ON "JobRun"("startedAt");
