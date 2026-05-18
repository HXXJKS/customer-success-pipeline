import { createHash } from "node:crypto";

const embeddingDimensions = 1536;
const localEmbeddingModel = "local-keyword-hash-v1";

type OpenAiEmbeddingResponse = {
  data?: Array<{
    embedding?: number[];
  }>;
  error?: {
    message?: string;
  };
};

export function kbEmbeddingModel(): string {
  if (kbEmbeddingProvider() === "local") return localEmbeddingModel;
  return process.env.KB_EMBEDDING_MODEL?.trim() || "text-embedding-3-small";
}

export async function createKbEmbedding(input: string): Promise<number[]> {
  if (kbEmbeddingProvider() === "local") {
    return createLocalKeywordEmbedding(input);
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is required when KB_EMBEDDING_PROVIDER is set to openai.");
  }

  const response = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: kbEmbeddingModel(),
      input,
      dimensions: embeddingDimensions,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as OpenAiEmbeddingResponse;

  if (!response.ok) {
    throw new Error(payload.error?.message ?? `OpenAI embeddings request failed with ${response.status}.`);
  }

  const embedding = payload.data?.[0]?.embedding;
  if (!embedding || embedding.length !== embeddingDimensions) {
    throw new Error(`Expected a ${embeddingDimensions}-dimension KB embedding.`);
  }

  return embedding;
}

export function kbEmbeddingProvider(): "local" | "openai" {
  const provider = process.env.KB_EMBEDDING_PROVIDER?.trim().toLowerCase();
  if (provider === "openai") return "openai";
  if (provider === "local") return "local";
  return process.env.OPENAI_API_KEY?.trim() ? "openai" : "local";
}

export function embeddingToVectorLiteral(embedding: number[]): string {
  if (embedding.length !== embeddingDimensions || embedding.some((value) => !Number.isFinite(value))) {
    throw new Error(`KB embedding must be ${embeddingDimensions} finite numbers.`);
  }

  return `[${embedding.join(",")}]`;
}

function createLocalKeywordEmbedding(input: string): number[] {
  const vector = Array.from({ length: embeddingDimensions }, () => 0);
  const tokens = expandTokens(tokenize(input));

  for (const token of tokens) {
    addTokenWeight(vector, token, 1);
  }

  for (let index = 0; index < tokens.length - 1; index += 1) {
    addTokenWeight(vector, `${tokens[index]}_${tokens[index + 1]}`, 1.35);
  }

  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  if (magnitude === 0) return vector;
  return vector.map((value) => Number((value / magnitude).toFixed(8)));
}

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/wi[\s-]?fi/g, "wifi")
    .replace(/2\.4\s*ghz/g, "2_4ghz")
    .split(/[^a-z0-9_]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !stopWords.has(token));
}

function expandTokens(tokens: string[]): string[] {
  const expanded = [...tokens];
  for (const token of tokens) {
    const synonyms = tokenSynonyms[token];
    if (synonyms) expanded.push(...synonyms);
  }
  return expanded;
}

function addTokenWeight(vector: number[], token: string, weight: number): void {
  const hash = createHash("sha256").update(token).digest();
  const index = hash.readUInt32BE(0) % embeddingDimensions;
  const sign = hash[4] % 2 === 0 ? 1 : -1;
  vector[index] += sign * weight;
}

const stopWords = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "but",
  "by",
  "for",
  "from",
  "if",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "the",
  "then",
  "to",
  "with",
]);

const tokenSynonyms: Record<string, string[]> = {
  alarm: ["reminder", "schedule", "trigger"],
  alarms: ["reminder", "schedule", "trigger"],
  android: ["phone", "mobile", "permission", "nearby"],
  animation: ["ota", "firmware", "update"],
  ble: ["bluetooth", "nearby", "setup"],
  blinking: ["eyes", "audio", "voice", "respond"],
  bluetooth: ["ble", "nearby", "permission", "setup"],
  configuration: ["setup", "wifi"],
  connect: ["connection", "setup"],
  connected: ["connection", "wifi"],
  doop: ["audio", "error", "sound"],
  eyes: ["blinking", "audio", "voice"],
  firmware: ["ota", "animation", "update"],
  mute: ["audio", "sound", "volume"],
  muted: ["audio", "sound", "volume"],
  nearby: ["android", "bluetooth", "permission"],
  ota: ["firmware", "animation", "update"],
  permission: ["android", "bluetooth", "nearby"],
  reminder: ["alarm", "schedule", "trigger"],
  reminders: ["alarm", "schedule", "trigger"],
  respond: ["response", "voice", "audio"],
  response: ["respond", "voice", "audio"],
  setup: ["configuration", "wifi", "bluetooth"],
  sound: ["audio", "voice", "volume"],
  update: ["ota", "firmware", "animation"],
  voice: ["audio", "respond", "sound"],
  wifi: ["setup", "connection", "2_4ghz"],
};
