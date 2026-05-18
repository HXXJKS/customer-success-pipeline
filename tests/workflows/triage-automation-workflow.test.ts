import { describe, expect } from "vitest";

import { adapter, workflowTest } from "../helpers/workflow-test-harness";
import { makeIssueInput } from "../helpers/test-data";

describe("triage automation workflow", () => {
  workflowTest("classifies KB-shaped tickets into the cheap suggestion lane", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "Android WiFi setup loop",
        summary: "Customer says BabyMilu never appears in the setup list on Android.",
        discordText: "I tried my home WiFi three times. It goes back to setup.",
        productArea: "device",
      }),
    );
    const issueAdapter = adapter();
    if (!issueAdapter.classifyIssueTriage) {
      throw new Error("Adapter does not expose classifyIssueTriage.");
    }

    const result = await issueAdapter.classifyIssueTriage(issue.id);

    expect(result.lane).toBe("kb_answerable");
    expect(result.requestedAiSuggestion).toBe(true);
    expect(result.issue.triageLane).toBe("kb_answerable");
    expect(result.issue.aiSuggestionStatus).toBe("requested");
    expect(result.issue.nextAction).toContain("KB suggestion");
  });

  workflowTest("blocks heavy server triage until identifiers are present", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "Reminder did not fire",
        summary: "User says yesterday's reminder never fired.",
        discordText: "No phone number, device ID, or timestamp window was provided.",
        productArea: "server",
      }),
    );
    const issueAdapter = adapter();
    if (!issueAdapter.requestIssueEvidence || !issueAdapter.claimNextIssueEvidence) {
      throw new Error("Adapter does not expose evidence workflow methods.");
    }

    const requested = await issueAdapter.requestIssueEvidence(issue.id, "ssh");
    expect(requested.triageLane).toBe("evidence_lookup");
    expect(requested.evidenceStatus).toBe("needs_identifiers");
    expect(requested.evidenceKind).toBe("reminder_alarm");
    expect(requested.nextAction).toContain("customer user ID");

    const claim = await issueAdapter.claimNextIssueEvidence();
    expect(claim).toBeNull();
  });

  workflowTest("auto-queues specialized reminder alarm evidence when user and device are known", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "[Plushie] IRL time not syncing",
        summary: "Alarms still do not go off on time and recurring reminders often do not trigger.",
        discordText: "Plushie thinks the wrong current time and alarms are not firing.",
        productArea: "device",
      }),
    );
    const issueAdapter = adapter();
    if (!issueAdapter.updateIssue || !issueAdapter.classifyIssueTriage || !issueAdapter.claimNextIssueEvidence) {
      throw new Error("Adapter does not expose reminder/alarm triage methods.");
    }

    await issueAdapter.updateIssue(issue.id, {
      customerUserId: "+18304211119",
      deviceId: "90:e5:b1:d6:f8:54",
      timezone: "America/Chicago",
    });

    const result = await issueAdapter.classifyIssueTriage(issue.id);

    expect(result.lane).toBe("heavy_infra");
    expect(result.issue.evidenceKind).toBe("reminder_alarm");
    expect(result.issue.evidenceStatus).toBe("queued");
    expect(result.issue.nextAction).toContain("hit rate");

    const claim = await issueAdapter.claimNextIssueEvidence();
    expect(claim?.evidenceKind).toBe("reminder_alarm");
    expect(claim?.issue.evidenceStatus).toBe("processing");
  });

  workflowTest("queues schedule-only reminder alarm history with user id before device id is known", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "[Reminder] Phone alarm not showing",
        summary: "User says app reminders are inconsistent and wants to know which ones triggered.",
        discordText: "No device MAC yet, but the phone/user path is known.",
        productArea: "app",
      }),
    );
    const issueAdapter = adapter();
    if (!issueAdapter.updateIssue || !issueAdapter.classifyIssueTriage || !issueAdapter.claimNextIssueEvidence) {
      throw new Error("Adapter does not expose reminder/alarm triage methods.");
    }

    await issueAdapter.updateIssue(issue.id, {
      customerUserId: "+14244588253",
      timezone: "America/Los_Angeles",
    });

    const result = await issueAdapter.classifyIssueTriage(issue.id);
    expect(result.lane).toBe("evidence_lookup");
    expect(result.issue.evidenceKind).toBe("reminder_alarm");
    expect(result.issue.evidenceStatus).toBe("queued");
    expect(result.issue.nextAction).toContain("schedule-first");

    const claim = await issueAdapter.claimNextIssueEvidence();
    expect(claim?.evidenceKind).toBe("reminder_alarm");
    expect(claim?.issue.deviceId).toBeNull();
  });

  workflowTest("queues given-device-status backup mode with only device id and reported date", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "Plushie started talking randomly",
        summary: "Strict timing is unclear, but the device id is available.",
        discordText: "Imported from Notion with Last Reported Date: 2026-05-16.",
        productArea: "device",
        reportedAt: "2026-05-16T12:00:00.000Z",
      }),
    );
    const issueAdapter = adapter();
    if (!issueAdapter.updateIssue || !issueAdapter.requestIssueEvidence || !issueAdapter.claimNextIssueEvidence) {
      throw new Error("Adapter does not expose evidence workflow methods.");
    }

    await issueAdapter.updateIssue(issue.id, {
      deviceId: "90:e5:b1:a9:7f:90",
    });

    const requested = await issueAdapter.requestIssueEvidence(issue.id, "ssh_device_history");
    expect(requested.triageLane).toBe("heavy_infra");
    expect(requested.evidenceStatus).toBe("queued");
    expect(requested.nextAction).toContain("Given Device Status");

    const claim = await issueAdapter.claimNextIssueEvidence();
    expect(claim?.evidenceKind).toBe("ssh_device_history");
    expect(claim?.issue.reportedAt).toBe("2026-05-16T12:00:00.000Z");
  });

  workflowTest("queues and completes evidence lookup once identifiers are available", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "Cloud reminder mismatch",
        summary: "Reminder fired at the wrong time for a known device.",
        discordText: "Customer provided the phone path and device MAC.",
        productArea: "server",
      }),
    );
    const issueAdapter = adapter();
    if (
      !issueAdapter.updateIssue ||
      !issueAdapter.requestIssueEvidence ||
      !issueAdapter.claimNextIssueEvidence ||
      !issueAdapter.completeIssueEvidence
    ) {
      throw new Error("Adapter does not expose evidence workflow methods.");
    }

    await issueAdapter.updateIssue(issue.id, {
      customerUserId: "+14244588253",
      deviceId: "90:e5:b1:a8:ac:90",
      logWindowStart: "2026-05-16T10:00:00.000Z",
      logWindowEnd: "2026-05-16T10:20:00.000Z",
    });
    const queued = await issueAdapter.requestIssueEvidence(issue.id, "firestore");
    expect(queued.evidenceStatus).toBe("queued");

    const claim = await issueAdapter.claimNextIssueEvidence();
    expect(claim?.evidenceKind).toBe("firestore");
    expect(claim?.issue.evidenceStatus).toBe("processing");

    const completed = await issueAdapter.completeIssueEvidence(
      issue.id,
      "Firestore metadata was readable; reminders subcollection exists; no payload values included.",
      [{ type: "firestore", path: "users/+14244588253", fieldsOnly: true }],
    );
    expect(completed.evidenceStatus).toBe("ready");
    expect(completed.evidenceSummary).toContain("Firestore metadata");
    expect(completed.evidenceSources).toEqual([
      { type: "firestore", path: "users/+14244588253", fieldsOnly: true },
    ]);
  });
});
