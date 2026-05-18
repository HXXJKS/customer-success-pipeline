import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { createKbEmbedding, embeddingToVectorLiteral, kbEmbeddingModel } from "@/lib/kb-embedding";
import { firstKbSource, type KbArticle } from "@/lib/kb-source";

const firstKbSourceId = "post_sales_product_support_kb";
const maxChunkWords = 420;
const chunkOverlapWords = 60;

export type KbDocumentSummary = {
  id: string;
  title: string;
  url: string | null;
  status: string;
  chunkCount: number;
  updatedAt: Date;
};

export type KbAdminState = {
  documents: KbDocumentSummary[];
  unavailableReason: string | null;
};

export type KbImportStats = {
  sourceName: string;
  documentsImported: number;
  chunksImported: number;
};

type KbDocumentRow = {
  id: string;
  title: string;
  url: string | null;
  status: string;
  chunkCount: bigint | number;
  updatedAt: Date;
};

export async function getKbAdminState(): Promise<KbAdminState> {
  try {
    const rows = await prisma.$queryRaw<KbDocumentRow[]>`
      SELECT
        kd."id",
        kd."title",
        kd."url",
        kd."status",
        kd."updatedAt",
        COUNT(kc."id") AS "chunkCount"
      FROM "KbDocument" kd
      LEFT JOIN "KbChunk" kc ON kc."documentId" = kd."id"
      GROUP BY kd."id"
      ORDER BY kd."updatedAt" DESC, kd."title" ASC
    `;

    return {
      documents: rows.map((row) => ({
        id: row.id,
        title: row.title,
        url: row.url,
        status: row.status,
        chunkCount: Number(row.chunkCount),
        updatedAt: row.updatedAt,
      })),
      unavailableReason: null,
    };
  } catch (error) {
    return {
      documents: [],
      unavailableReason: kbUnavailableMessage(error),
    };
  }
}

export async function importFirstKbSourceToDatabase(createdById?: string | null): Promise<KbImportStats> {
  await upsertKbSource(createdById);

  let chunksImported = 0;
  const articles = firstKbSource.articles.filter((article) => article.isNew);

  for (const article of articles) {
    const document = documentFromArticle(article);
    await upsertKbDocument(document);
    await prisma.$executeRaw`DELETE FROM "KbChunk" WHERE "documentId" = ${document.id}`;

    const chunks = chunkKnowledgeText(document.rawText);
    for (const [index, chunk] of chunks.entries()) {
      const embedding = await createKbEmbedding(chunk);
      const vector = embeddingToVectorLiteral(embedding);
      const metadata = JSON.stringify({
        sourceName: firstKbSource.name,
        sourceUrl: firstKbSource.url,
        articleTitle: article.title,
        articleUrl: article.url,
        articleTypes: article.types,
        isNew: article.isNew,
        keywords: article.keywords,
      });

      await prisma.$executeRaw`
        INSERT INTO "KbChunk" (
          "id",
          "documentId",
          "chunkIndex",
          "content",
          "metadata",
          "embeddingModel",
          "embedding",
          "contentHash"
        )
        VALUES (
          ${stableId("kbchunk", `${document.id}:${index}:${hashText(chunk)}`)},
          ${document.id},
          ${index},
          ${chunk},
          ${metadata}::jsonb,
          ${kbEmbeddingModel()},
          ${vector}::vector,
          ${hashText(chunk)}
        )
      `;
      chunksImported += 1;
    }
  }

  return {
    sourceName: firstKbSource.name,
    documentsImported: articles.length,
    chunksImported,
  };
}

function documentFromArticle(article: KbArticle) {
  const rawText = buildArticleText(article);
  return {
    id: stableId("kbdoc", article.url),
    sourceId: firstKbSourceId,
    externalId: `notion:${pageIdFromUrl(article.url)}`,
    title: article.title,
    url: article.url,
    rawText,
    status: "active",
    productAreas: article.types,
    isNew: article.isNew,
    contentHash: hashText(rawText),
    importedFrom: "notion-new-snapshot",
  };
}

function buildArticleText(article: KbArticle): string {
  return [
    `Title: ${article.title}`,
    `Source: ${article.url}`,
    `Types: ${article.types.join(", ")}`,
    `Keywords: ${article.keywords.join(", ")}`,
    "",
    "Freshness policy:",
    "- Use this article as current KB guidance, but treat older eval cases or historical tickets as background unless fresh logs, current code, or this KB confirm they still apply.",
    "",
    "Support guidance:",
    ...article.guidance.map((guidance) => `- ${guidance}`),
  ].join("\n");
}

export function chunkKnowledgeText(text: string): string[] {
  const words = text
    .split(/\s+/)
    .map((word) => word.trim())
    .filter(Boolean);

  if (words.length <= maxChunkWords) return [text.trim()];

  const chunks: string[] = [];
  for (let start = 0; start < words.length; start += maxChunkWords - chunkOverlapWords) {
    const chunk = words.slice(start, start + maxChunkWords).join(" ").trim();
    if (chunk) chunks.push(chunk);
  }

  return chunks;
}

async function upsertKbSource(createdById?: string | null) {
  await prisma.$executeRaw`
    INSERT INTO "KbSource" ("id", "name", "sourceUrl", "description", "createdById")
    VALUES (
      ${firstKbSourceId},
      ${firstKbSource.name},
      ${firstKbSource.url},
      ${"Seeded from the Notion support KB pages marked (New)."},
      ${createdById ?? null}
    )
    ON CONFLICT ("id") DO UPDATE SET
      "name" = EXCLUDED."name",
      "sourceUrl" = EXCLUDED."sourceUrl",
      "description" = EXCLUDED."description",
      "createdById" = COALESCE("KbSource"."createdById", EXCLUDED."createdById"),
      "updatedAt" = CURRENT_TIMESTAMP
  `;
}

async function upsertKbDocument(document: ReturnType<typeof documentFromArticle>) {
  await prisma.$executeRaw`
    INSERT INTO "KbDocument" (
      "id",
      "sourceId",
      "externalId",
      "title",
      "url",
      "rawText",
      "status",
      "productAreas",
      "isNew",
      "contentHash",
      "importedFrom"
    )
    VALUES (
      ${document.id},
      ${document.sourceId},
      ${document.externalId},
      ${document.title},
      ${document.url},
      ${document.rawText},
      ${document.status},
      ${textArraySql(document.productAreas)},
      ${document.isNew},
      ${document.contentHash},
      ${document.importedFrom}
    )
    ON CONFLICT ("externalId") DO UPDATE SET
      "title" = EXCLUDED."title",
      "url" = EXCLUDED."url",
      "rawText" = EXCLUDED."rawText",
      "status" = EXCLUDED."status",
      "productAreas" = EXCLUDED."productAreas",
      "isNew" = EXCLUDED."isNew",
      "contentHash" = EXCLUDED."contentHash",
      "importedFrom" = EXCLUDED."importedFrom",
      "updatedAt" = CURRENT_TIMESTAMP
  `;
}

function textArraySql(values: string[]): Prisma.Sql {
  if (values.length === 0) return Prisma.sql`ARRAY[]::TEXT[]`;
  return Prisma.sql`ARRAY[${Prisma.join(values)}]::TEXT[]`;
}

function stableId(prefix: string, input: string): string {
  return `${prefix}_${hashText(input).slice(0, 24)}`;
}

function hashText(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function pageIdFromUrl(url: string): string {
  return url.split("/").pop()?.replace(/[^a-zA-Z0-9]/g, "") || hashText(url).slice(0, 32);
}

function kbUnavailableMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "Unknown KB database error.";
  if (message.includes("KbDocument") || message.includes("KbChunk") || message.includes("does not exist")) {
    return "KB tables are not available yet. Run the pgvector migration on this database first.";
  }
  return message;
}
