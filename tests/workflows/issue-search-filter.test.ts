import { describe, expect } from "vitest";

import { adapter, workflowTest } from "../helpers/workflow-test-harness";
import { makeIssueInput } from "../helpers/test-data";

describe("issue search and filtering", () => {
  workflowTest("searches issues by title, summary, raw dump, next action, customer, and Discord author", async () => {
    const titleMatch = await adapter().createIssue(
      makeIssueInput({
        title: "Microphone clipping in Discord call",
        summary: "General audio quality issue.",
        customerName: "Alex",
        discordAuthorName: "voice-fan",
      }),
    );
    const summaryMatch = await adapter().createIssue(
      makeIssueInput({
        title: "Wake word delay",
        summary: "Customer mentions a purple charging screen in the report.",
        customerName: "Blair",
        discordAuthorName: "latency-fan",
      }),
    );
    const customerMatch = await adapter().createIssue(
      makeIssueInput({
        title: "Firmware update stalled",
        summary: "Progress indicator remained at 12%.",
        customerName: "Casey Battery Lab",
        discordAuthorName: "firmware-fan",
      }),
    );
    const authorMatch = await adapter().createIssue(
      makeIssueInput({
        title: "Button press ignored",
        summary: "Short press sometimes does nothing.",
        customerName: "Devon",
        discordAuthorName: "casey-discord-reporter",
      }),
    );
    const rawDumpMatch = await adapter().createIssue(
      makeIssueInput({
        title: "Reminder issue",
        summary: "Needs triage.",
        discordText: "Server log window mentions scheduler-token-779.",
      }),
    );
    const nextActionMatch = await adapter().createIssue(
      makeIssueInput({
        title: "Alarm issue",
        summary: "Needs triage.",
        nextAction: "Check timezone-offset-path before replying.",
      }),
    );

    await expectSearch("microphone", titleMatch.id);
    await expectSearch("purple charging", summaryMatch.id);
    await expectSearch("Battery Lab", customerMatch.id);
    await expectSearch("casey-discord", authorMatch.id);
    await expectSearch("scheduler-token-779", rawDumpMatch.id);
    await expectSearch("timezone-offset-path", nextActionMatch.id);
  });

  workflowTest("combines status, owner, priority, and customer-waiting filters", async () => {
    const match = await adapter().createIssue(
      makeIssueInput({
        title: "Customer waiting for urgent firmware answer",
        status: "triaging",
        priority: "urgent",
        ownerId: "user-owner-a",
        customerWaiting: true,
      }),
    );
    await adapter().createIssue(
      makeIssueInput({
        title: "Same owner but lower priority",
        status: "triaging",
        priority: "low",
        ownerId: "user-owner-a",
        customerWaiting: true,
      }),
    );
    await adapter().createIssue(
      makeIssueInput({
        title: "Urgent but wrong owner",
        status: "triaging",
        priority: "urgent",
        ownerId: "user-owner-b",
        customerWaiting: true,
      }),
    );
    await adapter().createIssue(
      makeIssueInput({
        title: "Urgent but not waiting",
        status: "triaging",
        priority: "urgent",
        ownerId: "user-owner-a",
        customerWaiting: false,
      }),
    );

    const results = await adapter().listIssues({
      status: "triaging",
      priority: "urgent",
      ownerId: "user-owner-a",
      customerWaiting: true,
    });

    expect(results.map((issue) => issue.id)).toEqual([match.id]);
  });

  workflowTest("orders the default inbox by priority, waiting state, and recency", async () => {
    const lowWaiting = await adapter().createIssue(
      makeIssueInput({
        title: "Low priority but customer is waiting",
        priority: "low",
        customerWaiting: true,
      }),
    );
    const highNotWaiting = await adapter().createIssue(
      makeIssueInput({
        title: "High priority, not waiting",
        priority: "high",
        customerWaiting: false,
      }),
    );
    const urgentWaiting = await adapter().createIssue(
      makeIssueInput({
        title: "Urgent and waiting",
        priority: "urgent",
        customerWaiting: true,
      }),
    );

    const results = await adapter().listIssues();
    const ids = results.map((issue) => issue.id);

    expect(ids.indexOf(urgentWaiting.id)).toBeLessThan(
      ids.indexOf(highNotWaiting.id),
    );
    expect(ids.indexOf(highNotWaiting.id)).toBeLessThan(
      ids.indexOf(lowWaiting.id),
    );
  });

  workflowTest("moves updated issues between status filters", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "Status transition should refresh filters",
        status: "new",
      }),
    );

    await adapter().updateIssue(issue.id, { status: "waiting" });

    const newIssues = await adapter().listIssues({ status: "new" });
    const waitingIssues = await adapter().listIssues({ status: "waiting" });

    expect(newIssues.map((item) => item.id)).not.toContain(issue.id);
    expect(waitingIssues.map((item) => item.id)).toContain(issue.id);
  });

  workflowTest("can sort the inbox by issue state", async () => {
    const resolved = await adapter().createIssue(
      makeIssueInput({
        title: "Resolved state",
        status: "resolved",
        priority: "urgent",
      }),
    );
    const newIssue = await adapter().createIssue(
      makeIssueInput({
        title: "New state",
        status: "new",
        priority: "low",
      }),
    );
    const waiting = await adapter().createIssue(
      makeIssueInput({
        title: "Waiting state",
        status: "waiting",
        priority: "high",
      }),
    );

    const results = await adapter().listIssues({ status: "all", sortBy: "status" });
    const ids = results.map((issue) => issue.id);

    expect(ids.indexOf(newIssue.id)).toBeLessThan(ids.indexOf(waiting.id));
    expect(ids.indexOf(waiting.id)).toBeLessThan(ids.indexOf(resolved.id));
  });
});

async function expectSearch(search: string, expectedIssueId: string): Promise<void> {
  const results = await adapter().listIssues({ search });

  expect(results.map((issue) => issue.id)).toContain(expectedIssueId);
}
