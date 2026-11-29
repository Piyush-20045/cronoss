CREATE TABLE "Job" (
    "id" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "url" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'GET', "headers" JSONB, "body" TEXT,
    "intervalSeconds" INTEGER NOT NULL DEFAULT 300, "timeoutSeconds" INTEGER NOT NULL DEFAULT 30,
    "retryCount" INTEGER NOT NULL DEFAULT 2, "enabled" BOOLEAN NOT NULL DEFAULT true,
    "nextRunAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "lastRunAt" TIMESTAMP(3),
    "lastStatus" TEXT, "lastResponseCode" INTEGER, "lastLatencyMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "JobRun" (
    "id" TEXT PRIMARY KEY, "jobId" TEXT NOT NULL REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "finishedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL, "responseCode" INTEGER, "responseTimeMs" INTEGER,
    "attemptNumber" INTEGER NOT NULL DEFAULT 1, "errorMessage" TEXT
);
CREATE INDEX "Job_enabled_nextRunAt_idx" ON "Job"("enabled", "nextRunAt");
CREATE INDEX "JobRun_jobId_startedAt_idx" ON "JobRun"("jobId", "startedAt");
