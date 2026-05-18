import type { AiEvalCase, Prisma, User } from "@prisma/client";
import strictEvalFixture from "../../tests/fixtures/ai-suggestion-evals/strict-cases.json";
import { prisma } from "@/lib/db";

export const aiEvalConsensusStatuses = [
  "unchecked",
  "aligned",
  "partial",
  "conflict",
  "kb_page_not_landed",
  "kb_unfinished",
  "kb_gap",
  "needs_review",
] as const;
export type AiEvalConsensusStatus = (typeof aiEvalConsensusStatuses)[number];

export const aiEvalDispositions = ["active", "handled", "handled_by_app"] as const;
export type AiEvalDisposition = (typeof aiEvalDispositions)[number];

export type AiEvalCaseRecord = {
  id: string;
  sourceNotionTicketId: string;
  sourceNotionUrl: string;
  scope: string;
  category: string;
  title: string;
  summary: string;
  rawCustomerText: string;
  platformLabels: string[];
  priority: string;
  fixtureStatus: string;
  sourceLinks: Prisma.JsonValue;
  expected: Prisma.JsonValue;
  triageDump: string | null;
  rootCause: string | null;
  resolution: string | null;
  kbConsensusStatus: AiEvalConsensusStatus;
  kbConsensusNotes: string | null;
  disposition: AiEvalDisposition;
  sourceOfTruth: boolean;
  importedById: string | null;
  reviewedById: string | null;
  importedAt: Date;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  reviewedBy?: Pick<User, "id" | "name" | "email"> | null;
};

export type AiEvalStats = {
  total: number;
  sourceOfTruth: number;
  needsReview: number;
  unchecked: number;
  active: number;
  evicted: number;
  byScope: Record<string, number>;
};

type StrictEvalFixture = {
  cases: Array<{
    id: string;
    sourceNotionTicketId: string;
    sourceNotionUrl: string;
    scope: string;
    category: string;
    issue: {
      title: string;
      summary: string;
      rawCustomerText: string;
      platformLabels: string[];
      priority: string;
      status: string;
    };
    sourceLinks: Prisma.JsonObject;
    expected: Prisma.JsonObject;
  }>;
};

const evalCaseInclude = {
  reviewedBy: { select: { id: true, name: true, email: true } },
} satisfies Prisma.AiEvalCaseInclude;

export async function listAiEvalCases(): Promise<AiEvalCaseRecord[]> {
  const cases = await prisma.aiEvalCase.findMany({
    where: { disposition: { not: "handled_by_app" } },
    include: evalCaseInclude,
  });

  return cases.map(mapAiEvalCase).sort(sortAiEvalCases);
}

export async function getAiEvalStats(): Promise<AiEvalStats> {
  const cases = await prisma.aiEvalCase.findMany({
    select: { scope: true, sourceOfTruth: true, kbConsensusStatus: true, disposition: true },
  });

  return {
    total: cases.length,
    sourceOfTruth: cases.filter((item) => item.sourceOfTruth).length,
    needsReview: cases.filter((item) => item.disposition === "active" && (item.kbConsensusStatus === "needs_review" || item.kbConsensusStatus === "conflict")).length,
    unchecked: cases.filter((item) => item.disposition === "active" && item.kbConsensusStatus === "unchecked").length,
    active: cases.filter((item) => item.disposition === "active").length,
    evicted: cases.filter((item) => item.disposition !== "active").length,
    byScope: cases.reduce<Record<string, number>>((acc, item) => {
      acc[item.scope] = (acc[item.scope] ?? 0) + 1;
      return acc;
    }, {}),
  };
}

export async function importStrictAiEvalCases(importedById?: string | null): Promise<number> {
  const fixture = strictEvalFixture as StrictEvalFixture;
  const eligibleCases = fixture.cases.filter((item) => item.issue.status === "resolved");
  const excludedIds = fixture.cases.filter((item) => item.issue.status !== "resolved").map((item) => item.id);

  await prisma.$transaction(
    [
      prisma.aiEvalCase.deleteMany({
        where: { id: { in: excludedIds } },
      }),
      ...eligibleCases.map((item) =>
        prisma.aiEvalCase.upsert({
          where: { id: item.id },
          create: {
            id: item.id,
            sourceNotionTicketId: item.sourceNotionTicketId,
            sourceNotionUrl: item.sourceNotionUrl,
            scope: item.scope,
            category: item.category,
            title: item.issue.title,
            summary: item.issue.summary,
            rawCustomerText: item.issue.rawCustomerText,
            platformLabels: item.issue.platformLabels,
            priority: item.issue.priority,
            fixtureStatus: item.issue.status,
            sourceLinks: item.sourceLinks,
            expected: item.expected,
            importedById,
          },
          update: {
            sourceNotionTicketId: item.sourceNotionTicketId,
            sourceNotionUrl: item.sourceNotionUrl,
            scope: item.scope,
            category: item.category,
            title: item.issue.title,
            summary: item.issue.summary,
            rawCustomerText: item.issue.rawCustomerText,
            platformLabels: item.issue.platformLabels,
            priority: item.issue.priority,
            fixtureStatus: item.issue.status,
            sourceLinks: item.sourceLinks,
            expected: item.expected,
          },
        }),
      ),
    ],
  );

  return eligibleCases.length;
}

export async function updateAiEvalCaseReview(
  id: string,
  input: {
    rootCause?: string | null;
    resolution?: string | null;
    triageDump?: string | null;
    kbConsensusStatus?: string | null;
    kbConsensusNotes?: string | null;
    disposition?: string | null;
    sourceOfTruth?: boolean;
  },
  reviewedById: string,
): Promise<AiEvalCaseRecord> {
  const updated = await prisma.aiEvalCase.update({
    where: { id },
    data: {
      rootCause: cleanOptionalText(input.rootCause),
      resolution: cleanOptionalText(input.resolution),
      triageDump: cleanOptionalText(input.triageDump),
      kbConsensusStatus: coerceConsensusStatus(input.kbConsensusStatus),
      kbConsensusNotes: cleanOptionalText(input.kbConsensusNotes),
      disposition: coerceDisposition(input.disposition),
      sourceOfTruth: Boolean(input.sourceOfTruth),
      reviewedById,
      reviewedAt: new Date(),
    },
    include: evalCaseInclude,
  });

  return mapAiEvalCase(updated);
}

export function coerceConsensusStatus(value?: string | null): AiEvalConsensusStatus {
  return aiEvalConsensusStatuses.includes(value as AiEvalConsensusStatus)
    ? (value as AiEvalConsensusStatus)
    : "unchecked";
}

export function coerceDisposition(value?: string | null): AiEvalDisposition {
  return aiEvalDispositions.includes(value as AiEvalDisposition) ? (value as AiEvalDisposition) : "active";
}

function mapAiEvalCase(item: AiEvalCase & { reviewedBy?: Pick<User, "id" | "name" | "email"> | null }): AiEvalCaseRecord {
  return {
    id: item.id,
    sourceNotionTicketId: item.sourceNotionTicketId,
    sourceNotionUrl: item.sourceNotionUrl,
    scope: item.scope,
    category: item.category,
    title: item.title,
    summary: item.summary,
    rawCustomerText: item.rawCustomerText,
    platformLabels: item.platformLabels,
    priority: item.priority,
    fixtureStatus: item.fixtureStatus,
    sourceLinks: item.sourceLinks,
    expected: item.expected,
    triageDump: item.triageDump,
    rootCause: item.rootCause,
    resolution: item.resolution,
    kbConsensusStatus: coerceConsensusStatus(item.kbConsensusStatus),
    kbConsensusNotes: item.kbConsensusNotes,
    disposition: coerceDisposition(item.disposition),
    sourceOfTruth: item.sourceOfTruth,
    importedById: item.importedById,
    reviewedById: item.reviewedById,
    importedAt: item.importedAt,
    reviewedAt: item.reviewedAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    reviewedBy: item.reviewedBy ?? null,
  };
}

function sortAiEvalCases(a: AiEvalCaseRecord, b: AiEvalCaseRecord): number {
  if (a.disposition !== b.disposition) return a.disposition === "active" ? -1 : 1;
  if (a.sourceOfTruth !== b.sourceOfTruth) return a.sourceOfTruth ? -1 : 1;
  const aTicket = Number(a.sourceNotionTicketId);
  const bTicket = Number(b.sourceNotionTicketId);
  if (Number.isFinite(aTicket) && Number.isFinite(bTicket) && aTicket !== bTicket) return bTicket - aTicket;
  return a.title.localeCompare(b.title);
}

function cleanOptionalText(value?: string | null): string | null {
  const cleaned = value?.trim();
  return cleaned ? cleaned : null;
}
