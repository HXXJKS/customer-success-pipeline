CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE "KbSource" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sourceUrl" TEXT,
  "description" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "KbSource_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KbDocument" (
  "id" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "externalId" TEXT,
  "title" TEXT NOT NULL,
  "url" TEXT,
  "rawText" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'active',
  "productAreas" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "isNew" BOOLEAN NOT NULL DEFAULT false,
  "contentHash" TEXT NOT NULL,
  "importedFrom" TEXT NOT NULL DEFAULT 'manual',
  "sourceReviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "KbDocument_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KbChunk" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "chunkIndex" INTEGER NOT NULL,
  "content" TEXT NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "embeddingModel" TEXT NOT NULL,
  "embedding" vector(1536) NOT NULL,
  "contentHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "KbChunk_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "KbDocument_externalId_key" ON "KbDocument"("externalId");
CREATE INDEX "KbSource_createdById_idx" ON "KbSource"("createdById");
CREATE INDEX "KbDocument_sourceId_idx" ON "KbDocument"("sourceId");
CREATE INDEX "KbDocument_status_idx" ON "KbDocument"("status");
CREATE INDEX "KbDocument_isNew_idx" ON "KbDocument"("isNew");
CREATE UNIQUE INDEX "KbChunk_documentId_chunkIndex_key" ON "KbChunk"("documentId", "chunkIndex");
CREATE INDEX "KbChunk_documentId_idx" ON "KbChunk"("documentId");
CREATE INDEX "KbChunk_embedding_hnsw_idx" ON "KbChunk" USING hnsw ("embedding" vector_cosine_ops);

ALTER TABLE "KbSource"
  ADD CONSTRAINT "KbSource_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "KbDocument"
  ADD CONSTRAINT "KbDocument_sourceId_fkey"
  FOREIGN KEY ("sourceId") REFERENCES "KbSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "KbChunk"
  ADD CONSTRAINT "KbChunk_documentId_fkey"
  FOREIGN KEY ("documentId") REFERENCES "KbDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
