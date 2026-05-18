export type EvidenceAudioRole = "assistant" | "fish" | "system" | "user" | string;

export type EvidenceAudioArtifact = {
  id: string;
  label: string;
  role?: EvidenceAudioRole;
  sessionId?: string;
  turnIndex?: number;
  timestamp?: string;
  transcript?: string;
  mimeType?: string;
  fileName?: string;
  sizeBytes?: number;
  sourcePath?: string;
  dataBase64?: string;
  dataUrl?: string;
  url?: string;
  downloadUrl?: string;
  unavailableReason?: string;
};

export type EvidenceConversationTurn = {
  id: string;
  role?: EvidenceAudioRole;
  speaker?: string;
  sessionId?: string;
  turnIndex?: number;
  timestamp?: string;
  eventType?: string;
  transcript?: string;
  sourceLine?: string;
  audioArtifactId?: string;
  audioArtifact?: EvidenceAudioArtifact;
  audioUnavailableReason?: string;
};

const AUDIO_ARRAY_KEYS = new Set(["audioArtifacts", "audio", "audioTurns"]);
const AUDIO_DATA_KEYS = new Set(["data", "dataBase64", "dataUrl", "audioBase64"]);
const TURN_ARRAY_KEYS = new Set(["conversationTurns", "conversationReplay", "reproductionTurns", "transcriptTurns"]);

export function collectEvidenceAudioArtifacts(value: unknown): EvidenceAudioArtifact[] {
  const artifacts: EvidenceAudioArtifact[] = [];
  collectArtifacts(value, artifacts);
  return artifacts;
}

export function collectEvidenceConversationTurns(value: unknown): EvidenceConversationTurn[] {
  const turns: EvidenceConversationTurn[] = [];
  collectConversationTurns(value, turns);
  return dedupeConversationTurns(turns);
}

export function evidenceConversationTurnAudioArtifact(
  turn: EvidenceConversationTurn,
  artifacts: EvidenceAudioArtifact[],
): EvidenceAudioArtifact | null {
  if (turn.audioArtifact) return turn.audioArtifact;
  if (turn.audioArtifactId) {
    const matched = artifacts.find((artifact) => artifact.id === turn.audioArtifactId);
    if (matched) return matched;
  }
  return null;
}

export function findEvidenceAudioArtifact(value: unknown, artifactId: string): EvidenceAudioArtifact | null {
  return collectEvidenceAudioArtifacts(value).find((artifact) => artifact.id === artifactId) ?? null;
}

export function redactedEvidenceSources(value: unknown): unknown {
  return redact(value);
}

export function evidenceAudioSrc(issueId: string, artifact: EvidenceAudioArtifact): string | null {
  if (artifact.downloadUrl) return artifact.downloadUrl;
  if (artifact.url) return artifact.url;
  if (artifact.dataBase64 || artifact.dataUrl) {
    return `/api/issues/${encodeURIComponent(issueId)}/evidence-audio/${encodeURIComponent(artifact.id)}`;
  }
  return null;
}

export function audioArtifactMimeType(artifact: EvidenceAudioArtifact): string {
  if (artifact.mimeType) return artifact.mimeType;
  const fileName = artifact.fileName ?? artifact.sourcePath ?? "";
  if (/\.mp3$/i.test(fileName)) return "audio/mpeg";
  if (/\.wav$/i.test(fileName)) return "audio/wav";
  if (/\.ogg$/i.test(fileName)) return "audio/ogg";
  if (/\.opus$/i.test(fileName)) return "audio/opus";
  return "application/octet-stream";
}

function collectArtifacts(value: unknown, artifacts: EvidenceAudioArtifact[]): void {
  if (Array.isArray(value)) {
    for (const item of value) collectArtifacts(item, artifacts);
    return;
  }

  if (!isRecord(value)) return;

  if (isAudioArtifact(value)) {
    artifacts.push(normalizeArtifact(value));
  }

  for (const [key, child] of Object.entries(value)) {
    if (AUDIO_ARRAY_KEYS.has(key) && Array.isArray(child)) {
      for (const item of child) {
        if (isRecord(item) && isAudioArtifact(item)) {
          artifacts.push(normalizeArtifact(item));
        }
      }
    } else if (Array.isArray(child) || isRecord(child)) {
      collectArtifacts(child, artifacts);
    }
  }
}

function isAudioArtifact(value: Record<string, unknown>): boolean {
  const hasId = typeof value.id === "string" && value.id.trim().length > 0;
  const hasAudioSignal =
    typeof value.dataBase64 === "string" ||
    typeof value.dataUrl === "string" ||
    typeof value.url === "string" ||
    typeof value.downloadUrl === "string" ||
    typeof value.sourcePath === "string" ||
    typeof value.mimeType === "string" ||
    value.kind === "audio" ||
    value.type === "audio" ||
    value.type === "evidence_audio";
  return hasId && hasAudioSignal;
}

function normalizeArtifact(value: Record<string, unknown>): EvidenceAudioArtifact {
  const id = stringValue(value.id) ?? "audio";
  return {
    id,
    label: stringValue(value.label) ?? stringValue(value.fileName) ?? id,
    role: stringValue(value.role),
    sessionId: stringValue(value.sessionId),
    turnIndex: numberValue(value.turnIndex),
    timestamp: stringValue(value.timestamp),
    transcript: stringValue(value.transcript),
    mimeType: stringValue(value.mimeType),
    fileName: stringValue(value.fileName),
    sizeBytes: numberValue(value.sizeBytes),
    sourcePath: stringValue(value.sourcePath),
    dataBase64: stringValue(value.dataBase64),
    dataUrl: stringValue(value.dataUrl),
    url: stringValue(value.url),
    downloadUrl: stringValue(value.downloadUrl),
    unavailableReason: stringValue(value.unavailableReason),
  };
}

function collectConversationTurns(value: unknown, turns: EvidenceConversationTurn[]): void {
  if (Array.isArray(value)) {
    for (const item of value) collectConversationTurns(item, turns);
    return;
  }

  if (!isRecord(value)) return;

  if (isConversationTurn(value)) {
    turns.push(normalizeConversationTurn(value, turns.length));
  }

  for (const [key, child] of Object.entries(value)) {
    if (TURN_ARRAY_KEYS.has(key) && Array.isArray(child)) {
      for (const item of child) {
        if (isRecord(item) && isConversationTurn(item)) {
          turns.push(normalizeConversationTurn(item, turns.length));
        }
      }
    } else if (Array.isArray(child) || isRecord(child)) {
      collectConversationTurns(child, turns);
    }
  }
}

function isConversationTurn(value: Record<string, unknown>): boolean {
  const hasTranscript =
    typeof value.transcript === "string" ||
    typeof value.text === "string" ||
    typeof value.content === "string";
  const hasTurnSignal =
    typeof value.eventType === "string" ||
    typeof value.speaker === "string" ||
    typeof value.audioArtifactId === "string" ||
    isRecord(value.audioArtifact) ||
    typeof value.sourceLine === "string" ||
    typeof value.line === "string" ||
    value.kind === "conversation_turn" ||
    value.type === "conversation_turn" ||
    value.type === "transcript_turn";
  const isStandaloneAudioArtifact = isAudioArtifact(value) && !hasTurnSignal;
  return !isStandaloneAudioArtifact && (hasTranscript || hasTurnSignal);
}

function normalizeConversationTurn(value: Record<string, unknown>, index: number): EvidenceConversationTurn {
  const audioArtifact = isRecord(value.audioArtifact) && isAudioArtifact(value.audioArtifact)
    ? normalizeArtifact(value.audioArtifact)
    : undefined;
  const timestamp = stringValue(value.timestamp) ?? stringValue(value.time);
  const turnIndex = numberValue(value.turnIndex) ?? numberValue(value.index);
  const fallbackId = [
    stringValue(value.sessionId),
    turnIndex !== undefined ? `turn-${turnIndex}` : undefined,
    timestamp,
    stringValue(value.role) ?? stringValue(value.speaker),
  ]
    .filter(Boolean)
    .join("-");

  return {
    id: stringValue(value.id) ?? (fallbackId || `conversation-turn-${index + 1}`),
    role: stringValue(value.role),
    speaker: stringValue(value.speaker),
    sessionId: stringValue(value.sessionId),
    turnIndex,
    timestamp,
    eventType: stringValue(value.eventType) ?? stringValue(value.type) ?? stringValue(value.kind),
    transcript: stringValue(value.transcript) ?? stringValue(value.text) ?? stringValue(value.content),
    sourceLine: stringValue(value.sourceLine) ?? stringValue(value.line),
    audioArtifactId: stringValue(value.audioArtifactId),
    audioArtifact,
    audioUnavailableReason: stringValue(value.audioUnavailableReason) ?? stringValue(value.unavailableReason),
  };
}

function dedupeConversationTurns(turns: EvidenceConversationTurn[]): EvidenceConversationTurn[] {
  const seen = new Set<string>();
  const unique: EvidenceConversationTurn[] = [];
  for (const turn of turns) {
    const key = [
      turn.id,
      turn.sessionId,
      turn.turnIndex,
      turn.timestamp,
      turn.role,
      turn.speaker,
      turn.transcript,
    ].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(turn);
  }
  return unique;
}

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => redact(item));
  if (!isRecord(value)) return value;

  const output: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (AUDIO_DATA_KEYS.has(key)) {
      output[key] = child ? "<redacted audio payload>" : child;
    } else if (key === "audioArtifacts" && Array.isArray(child)) {
      output[key] = child.map((item) => {
        const redacted = redact(item);
        return isRecord(item) && isRecord(redacted)
          ? {
              ...redacted,
              hasEmbeddedAudio: Boolean(item.dataBase64 || item.dataUrl),
            }
          : redacted;
      });
    } else {
      output[key] = redact(child);
    }
  }
  return output;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
