import type { Prisma } from "@prisma/client";

import type { IssueRecord } from "@/lib/domain";
import { prisma } from "@/lib/db";
import { createKbEmbedding, embeddingToVectorLiteral } from "@/lib/kb-embedding";
import { buildKbFoundationForIssue, firstKbSource, type KbFoundation } from "@/lib/kb-source";

const defaultLimit = 6;
const defaultMinSimilarity = 0.18;

type KbChunkMatchRow = {
  chunkId: string;
  title: string;
  url: string | null;
  content: string;
  metadata: Prisma.JsonValue;
  productAreas: string[];
  isNew: boolean;
  similarity: number | string;
};

export async function retrieveKbFoundationForIssue(issue: IssueRecord): Promise<KbFoundation> {
  if (!process.env.DATABASE_URL) {
    return buildKbFoundationForIssue(issue);
  }

  try {
    const query = buildIssueRetrievalQuery(issue);
    const embedding = await createKbEmbedding(query);
    const matches = await searchKbChunks(embedding);

    if (matches.length === 0) {
      return buildKbFoundationForIssue(issue);
    }

    return {
      sourceName: "Retrieved Customer Success Knowledge Base",
      sourceUrl: firstKbSource.url,
      articles: matches.map((match) => ({
        title: match.title,
        url: match.url ?? firstKbSource.url,
        types: match.productAreas,
        isNew: match.isNew,
        guidance: [
          match.content,
          `Retrieval similarity: ${Number(match.similarity).toFixed(3)}`,
        ],
      })),
      extractionInstruction:
        "Use these retrieved KB chunks as supporting evidence for a structured troubleshooting suggestion. Treat issue facts as primary truth, cite the relevant KB title, preserve uncertainty, ask for missing facts, and do not invent causes, policies, logs, refunds, replacements, outages, or engineering conclusions. If a KB or eval source looks older than the current issue, treat it as background until current KB, current code, or fresh logs confirm it still applies.",
    };
  } catch (error) {
    console.warn("[kb-retrieval] Falling back to static KB source.", error);
    return buildKbFoundationForIssue(issue);
  }
}

async function searchKbChunks(embedding: number[]) {
  const vector = embeddingToVectorLiteral(embedding);
  const limit = Number(process.env.KB_RETRIEVAL_LIMIT ?? defaultLimit);
  const minSimilarity = Number(process.env.KB_RETRIEVAL_MIN_SIMILARITY ?? defaultMinSimilarity);

  const rows = await prisma.$queryRaw<KbChunkMatchRow[]>`
    SELECT
      kc."id" AS "chunkId",
      kd."title",
      kd."url",
      kc."content",
      kc."metadata",
      kd."productAreas",
      kd."isNew",
      (1 - (kc."embedding" <=> ${vector}::vector))::float AS "similarity"
    FROM "KbChunk" kc
    JOIN "KbDocument" kd ON kd."id" = kc."documentId"
    WHERE kd."status" = 'active'
    ORDER BY kc."embedding" <=> ${vector}::vector
    LIMIT ${limit}
  `;

  return rows.filter((row) => Number(row.similarity) >= minSimilarity);
}

function buildIssueRetrievalQuery(issue: IssueRecord): string {
  return [
    `Title: ${issue.title}`,
    `Summary: ${issue.summary}`,
    issue.rawDiscordText ? `Raw customer text: ${issue.rawDiscordText}` : null,
    issue.productArea ? `Product area: ${issue.productArea}` : null,
    issue.discordChannelName ? `Discord channel: ${issue.discordChannelName}` : null,
    issue.discordAuthorName ? `Reporter: ${issue.discordAuthorName}` : null,
    issue.customerName ? `Customer: ${issue.customerName}` : null,
    issue.nextAction ? `Current next action: ${issue.nextAction}` : null,
    issue.customerWaiting ? "Customer is waiting." : null,
  ]
    .filter((part): part is string => Boolean(part))
    .join("\n");
}
