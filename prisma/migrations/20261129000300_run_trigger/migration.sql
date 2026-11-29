-- Existing attempts did not record their trigger; don't infer it from their timestamp.
ALTER TABLE "JobRun" ADD COLUMN "trigger" TEXT;
