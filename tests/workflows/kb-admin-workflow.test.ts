import { describe, expect, test } from "vitest";

import { chunkKnowledgeText } from "@/lib/kb-admin";

describe("KB admin helpers", () => {
  test("keeps concise KB samples as one chunk", () => {
    const text = "Title: WiFi setup\nSupport guidance:\n- Check Nearby Devices permission.";

    expect(chunkKnowledgeText(text)).toEqual([text]);
  });

  test("splits long KB samples with overlap", () => {
    const text = Array.from({ length: 900 }, (_, index) => `word${index}`).join(" ");
    const chunks = chunkKnowledgeText(text);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0]).toContain("word0");
    expect(chunks[1]).toContain("word360");
  });
});
