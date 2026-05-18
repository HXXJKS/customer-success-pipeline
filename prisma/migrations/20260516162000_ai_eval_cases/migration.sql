CREATE TABLE "AiEvalCase" (
  "id" TEXT NOT NULL,
  "sourceNotionTicketId" TEXT NOT NULL,
  "sourceNotionUrl" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "rawCustomerText" TEXT NOT NULL,
  "platformLabels" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "priority" TEXT NOT NULL,
  "fixtureStatus" TEXT NOT NULL,
  "sourceLinks" JSONB NOT NULL DEFAULT '{}',
  "expected" JSONB NOT NULL DEFAULT '{}',
  "rootCause" TEXT,
  "resolution" TEXT,
  "kbConsensusStatus" TEXT NOT NULL DEFAULT 'unchecked',
  "kbConsensusNotes" TEXT,
  "sourceOfTruth" BOOLEAN NOT NULL DEFAULT false,
  "importedById" TEXT,
  "reviewedById" TEXT,
  "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "AiEvalCase_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiEvalCase_sourceNotionTicketId_idx" ON "AiEvalCase"("sourceNotionTicketId");
CREATE INDEX "AiEvalCase_scope_idx" ON "AiEvalCase"("scope");
CREATE INDEX "AiEvalCase_category_idx" ON "AiEvalCase"("category");
CREATE INDEX "AiEvalCase_fixtureStatus_idx" ON "AiEvalCase"("fixtureStatus");
CREATE INDEX "AiEvalCase_kbConsensusStatus_idx" ON "AiEvalCase"("kbConsensusStatus");
CREATE INDEX "AiEvalCase_sourceOfTruth_idx" ON "AiEvalCase"("sourceOfTruth");

ALTER TABLE "AiEvalCase"
  ADD CONSTRAINT "AiEvalCase_importedById_fkey"
  FOREIGN KEY ("importedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AiEvalCase"
  ADD CONSTRAINT "AiEvalCase_reviewedById_fkey"
  FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
