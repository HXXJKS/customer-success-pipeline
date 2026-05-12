-- AlterTable
ALTER TABLE "Issue" ADD COLUMN "aiSuggestionStatus" TEXT NOT NULL DEFAULT 'not_requested';
ALTER TABLE "Issue" ADD COLUMN "aiSuggestionRequestCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Issue" ADD COLUMN "aiSuggestionRequestedAt" TIMESTAMP(3);
ALTER TABLE "Issue" ADD COLUMN "aiSuggestionProcessingAt" TIMESTAMP(3);
ALTER TABLE "Issue" ADD COLUMN "aiSuggestionReadyAt" TIMESTAMP(3);
ALTER TABLE "Issue" ADD COLUMN "aiSuggestionText" TEXT;
ALTER TABLE "Issue" ADD COLUMN "aiSuggestionError" TEXT;

-- CreateIndex
CREATE INDEX "Issue_aiSuggestionStatus_idx" ON "Issue"("aiSuggestionStatus");
