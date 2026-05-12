import { describe, expect } from "vitest";

import {
  adapter,
  expectIssueCore,
  workflowTest,
} from "../helpers/workflow-test-harness";
import { makeIssueInput } from "../helpers/test-data";

describe("issue workflow", () => {
  workflowTest("rejects issue creation without a Discord source URL", async () => {
    await expect(
      adapter().createIssue(
        makeIssueInput({
          discordUrl: "",
          title: "Missing source URL",
          summary: "This should not be accepted.",
        }),
      ),
    ).rejects.toThrow(/discord|url|source|required/i);
  });

  workflowTest("creates a Discord issue with required and source fields", async () => {
    const input = makeIssueInput({
      title: "Speaker crackles after firmware update",
      summary: "Discord report says audio crackles after the latest firmware.",
      discordAuthorName: "milu-owner",
      customerName: "Jenny",
      priority: "high",
      customerWaiting: true,
    });

    const issue = await adapter().createIssue(input);

    expect(issue.id).toEqual(expect.any(String));
    expectIssueCore(issue, {
      discordUrl: input.discordUrl,
      title: input.title,
      summary: input.summary,
      priority: "high",
      customerWaiting: true,
    });
    expect(issue.status).toMatch(/^(new|triaging)$/);
    expect(issue.discordAuthorName).toBe("milu-owner");
    expect(issue.customerName).toBe("Jenny");
  });

  workflowTest("updates issue triage fields without dropping source context", async () => {
    const created = await adapter().createIssue(
      makeIssueInput({
        title: "Pairing issue on first boot",
        summary: "Customer cannot pair after unboxing.",
        priority: "medium",
        customerWaiting: false,
      }),
    );

    const updated = await adapter().updateIssue(created.id, {
      status: "triaging",
      priority: "urgent",
      ownerId: "user-ada",
      productArea: "firmware",
      nextAction: "Pull device logs and reply in Discord.",
      customerWaiting: true,
    });

    expectIssueCore(updated, {
      id: created.id,
      discordUrl: created.discordUrl,
      title: created.title,
      summary: created.summary,
      status: "triaging",
      priority: "urgent",
      ownerId: "user-ada",
      productArea: "firmware",
      nextAction: "Pull device logs and reply in Discord.",
      customerWaiting: true,
    });
  });
});
