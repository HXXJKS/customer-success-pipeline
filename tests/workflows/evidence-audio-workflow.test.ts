import { describe, expect, it } from "vitest";

import {
  collectEvidenceAudioArtifacts,
  collectEvidenceConversationTurns,
  evidenceAudioSrc,
  evidenceConversationTurnAudioArtifact,
  redactedEvidenceSources,
} from "@/lib/evidence-audio";

describe("evidence audio artifacts", () => {
  it("collects playable turn audio and redacts embedded payloads from traceable source JSON", () => {
    const sources = [
      {
        type: "ssh_docker_logs_conversation_transcript",
        transcriptTurns: [
          {
            id: "turn-user-1",
            role: "user",
            sessionId: "session-abc",
            timestamp: "2026-05-16T07:06:41Z",
            transcript: "I didn't say anything about that.",
            audioArtifactId: "turn-user-1",
          },
          {
            id: "turn-assistant-1",
            role: "assistant",
            sessionId: "session-abc",
            timestamp: "2026-05-16T07:06:43Z",
            transcript: "Maybe I misheard.",
            audioUnavailableReason: "No stable Fish/TTS file path was logged.",
          },
        ],
        audioArtifacts: [
          {
            id: "turn-user-1",
            label: "User turn 1",
            role: "user",
            sessionId: "session-abc",
            timestamp: "2026-05-16T07:06:41Z",
            transcript: "I didn't say anything about that.",
            mimeType: "audio/wav",
            fileName: "turn-user-1.wav",
            dataBase64: "UklGRg==",
          },
        ],
      },
    ];

    const artifacts = collectEvidenceAudioArtifacts(sources);
    const turns = collectEvidenceConversationTurns(sources);

    expect(artifacts).toHaveLength(1);
    expect(turns).toHaveLength(2);
    expect(turns[1].audioUnavailableReason).toContain("Fish/TTS");
    expect(artifacts[0].label).toBe("User turn 1");
    expect(evidenceConversationTurnAudioArtifact(turns[0], artifacts)?.id).toBe("turn-user-1");
    expect(evidenceAudioSrc("issue-1", artifacts[0])).toBe("/api/issues/issue-1/evidence-audio/turn-user-1");
    expect(JSON.stringify(redactedEvidenceSources(sources))).not.toContain("UklGRg==");
    expect(JSON.stringify(redactedEvidenceSources(sources))).toContain("<redacted audio payload>");
  });
});
