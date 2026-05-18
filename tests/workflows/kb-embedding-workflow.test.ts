import { describe, expect, test } from "vitest";

import { createKbEmbedding, embeddingToVectorLiteral, kbEmbeddingModel } from "@/lib/kb-embedding";

describe("KB embedding helpers", () => {
  test("creates deterministic local embeddings without an API key", async () => {
    const originalProvider = process.env.KB_EMBEDDING_PROVIDER;
    const originalKey = process.env.OPENAI_API_KEY;
    process.env.KB_EMBEDDING_PROVIDER = "local";
    delete process.env.OPENAI_API_KEY;

    try {
      const first = await createKbEmbedding("Android WiFi setup loop Bluetooth permission");
      const second = await createKbEmbedding("Android WiFi setup loop Bluetooth permission");

      expect(kbEmbeddingModel()).toBe("local-keyword-hash-v1");
      expect(first).toHaveLength(1536);
      expect(second).toEqual(first);
      expect(embeddingToVectorLiteral(first)).toMatch(/^\[.*\]$/);
    } finally {
      if (originalProvider === undefined) {
        delete process.env.KB_EMBEDDING_PROVIDER;
      } else {
        process.env.KB_EMBEDDING_PROVIDER = originalProvider;
      }
      if (originalKey === undefined) {
        delete process.env.OPENAI_API_KEY;
      } else {
        process.env.OPENAI_API_KEY = originalKey;
      }
    }
  });
});
