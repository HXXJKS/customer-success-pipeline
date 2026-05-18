ALTER TABLE "AiEvalCase"
  ADD COLUMN "disposition" TEXT NOT NULL DEFAULT 'active';

CREATE INDEX "AiEvalCase_disposition_idx" ON "AiEvalCase"("disposition");
