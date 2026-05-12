-- CreateTable
CREATE TABLE "CustomerProfile" (
    "id" TEXT NOT NULL,
    "externalCustomerId" TEXT,
    "displayName" TEXT NOT NULL,
    "email" TEXT,
    "discordUserId" TEXT,
    "discordUsername" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CustomerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceHistoryEntry" (
    "id" TEXT NOT NULL,
    "customerProfileId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "linkedIssueId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ServiceHistoryEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CustomerProfile_externalCustomerId_key" ON "CustomerProfile"("externalCustomerId");
CREATE INDEX "CustomerProfile_displayName_idx" ON "CustomerProfile"("displayName");
CREATE INDEX "CustomerProfile_email_idx" ON "CustomerProfile"("email");
CREATE INDEX "CustomerProfile_discordUserId_idx" ON "CustomerProfile"("discordUserId");
CREATE INDEX "CustomerProfile_discordUsername_idx" ON "CustomerProfile"("discordUsername");
CREATE INDEX "ServiceHistoryEntry_customerProfileId_occurredAt_idx" ON "ServiceHistoryEntry"("customerProfileId", "occurredAt");
CREATE INDEX "ServiceHistoryEntry_type_idx" ON "ServiceHistoryEntry"("type");
CREATE INDEX "ServiceHistoryEntry_linkedIssueId_idx" ON "ServiceHistoryEntry"("linkedIssueId");
CREATE INDEX "ServiceHistoryEntry_createdById_idx" ON "ServiceHistoryEntry"("createdById");

-- AddForeignKey
ALTER TABLE "ServiceHistoryEntry" ADD CONSTRAINT "ServiceHistoryEntry_customerProfileId_fkey" FOREIGN KEY ("customerProfileId") REFERENCES "CustomerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ServiceHistoryEntry" ADD CONSTRAINT "ServiceHistoryEntry_linkedIssueId_fkey" FOREIGN KEY ("linkedIssueId") REFERENCES "Issue"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ServiceHistoryEntry" ADD CONSTRAINT "ServiceHistoryEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
