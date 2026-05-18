import { describe, expect, it } from "vitest";

import { evidenceInstructions } from "@/lib/evidence-instructions";

describe("triage evidence instructions", () => {
  it("gives ssh automation device-first sifter guidance for random speaking tickets", () => {
    const instructions = evidenceInstructions("ssh", {
      title: "[Plushie] Plushie starts talking randomly / interrupts conversations",
      summary: "Geisha/Cazador plushie chimes in at random times with unsolicited dialogue.",
      rawDiscordText: "Milu started randomly talking when someone else was speaking without pressing Talk button.",
      nextAction: "Run server log triage for the device.",
    });

    expect(instructions).toContain("deviceId/MAC as the primary filter");
    expect(instructions).toContain("sifter");
    expect(instructions).toContain("current-server-1");
    expect(instructions).toContain("reproduction-first");
    expect(instructions).toContain("Reproduction verdict");
    expect(instructions).toContain("random speaking");
    expect(instructions).toContain("ASR/VAD");
    expect(instructions).toContain("scheduler/reminder/alarm only as a rule-out");
    expect(instructions).toContain("bounded replay");
    expect(instructions).toContain("User ASR/transcript");
    expect(instructions).toContain("Assistant/LLM response");
    expect(instructions).toContain("Fish/TTS playback");
    expect(instructions).toContain("transcriptTurns");
    expect(instructions).toContain("audioArtifacts");
    expect(instructions).toContain("audioUnavailableReason");
    expect(instructions).toContain("已归档ASR音频文件");
    expect(instructions).toContain("data/asr_archive");
  });

  it("gives backup given-device-status instructions for 48h device session discovery", () => {
    const instructions = evidenceInstructions("ssh_device_history", {
      title: "[Plushie] Plushie starts talking randomly",
      summary: "Strict timing did not find enough messages.",
      rawDiscordText: "Last Reported Date: 2026-05-16",
      nextAction: "Use Given Device Status backup mode.",
      reportedAt: new Date("2026-05-16T12:00:00.000Z"),
      deviceId: "90:e5:b1:a9:7f:90",
      customerUserId: null,
      timezone: "America/Los_Angeles",
    });

    expect(instructions).toContain("Given Device Status");
    expect(instructions).toContain("48 hours before reportedAt");
    expect(instructions).toContain("2026-05-14T12:00:00.000Z");
    expect(instructions).toContain("2026-05-16T12:00:00.000Z");
    expect(instructions).toContain("sessionCandidates");
    expect(instructions).toContain("selectedSessions");
    expect(instructions).toContain("transcriptTurns");
    expect(instructions).toContain("audioArtifacts");
  });

  it("gives specialized reminder alarm evidence instructions", () => {
    const instructions = evidenceInstructions("reminder_alarm", {
      title: "[Plushie] IRL time not syncing",
      summary: "Alarms do not go off on time and recurring reminders often do not trigger.",
      rawDiscordText: "Plushie thinks the wrong current time.",
      nextAction: "Run reminder/alarm triage.",
      reportedAt: new Date("2026-05-17T17:46:36.008Z"),
      deviceId: "90:e5:b1:d6:f8:54",
      customerUserId: "+18304211119",
      timezone: "America/Chicago",
    });

    expect(instructions).toContain("specialized reminder/alarm troubleshooting flow");
    expect(instructions).toContain("users/{customerUserId}/reminders");
    expect(instructions).toContain("exact customer-local set time");
    expect(instructions).toContain("past trigger history");
    expect(instructions).toContain("report upper bound");
    expect(instructions).toContain("went off at 10pm");
    expect(instructions).toContain("at or before the customer message");
    expect(instructions).toContain("updated after the source message timestamp");
    expect(instructions).toContain("narrowed time range");
    expect(instructions).toContain("hit rate");
    expect(instructions).toContain("likely matching reminder/alarm");
    expect(instructions).toContain("deliveryChannel");
    expect(instructions).toContain("targets");
    expect(instructions).toContain("Only query Cloud Run scheduler logs");
    expect(instructions).toContain("Only query staging server logs");
    expect(instructions).toContain("scan-due-alarms-staging");
    expect(instructions).toContain("current-server-1");
    expect(instructions).toContain("/srv/staging/current/main/xiaozhi-server/tmp/server*.log");
    expect(instructions).toContain("retained-log file path");
    expect(instructions).toContain("timestamp-window match count");
    expect(instructions).toContain("Verify the staging host/log timezone");
    expect(instructions).toContain("do not double-convert");
    expect(instructions).toContain("audio/transcript/playback");
    expect(instructions).toContain("reminder_alarm_reproduction");
    expect(instructions).toContain("triggerHistory");
    expect(instructions).toContain("hitRates");
    expect(instructions).toContain("likelyMatches");
    expect(instructions).toContain("deepeningDecision");
    expect(instructions).toContain("Reminder/alarm verdict");
    expect(instructions).toContain("America/Chicago");
  });
});
