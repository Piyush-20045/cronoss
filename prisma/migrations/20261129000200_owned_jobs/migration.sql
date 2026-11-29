-- Never auto-assign the old shared workspace to the first user to sign in.
ALTER TABLE "Job" ADD COLUMN "ownerId" TEXT, ADD COLUMN "lockedUntil" TIMESTAMP(3), ADD COLUMN "requestConfig" TEXT;
UPDATE "Job" SET "enabled" = false WHERE "ownerId" IS NULL;
CREATE INDEX "Job_ownerId_createdAt_idx" ON "Job"("ownerId", "createdAt");
