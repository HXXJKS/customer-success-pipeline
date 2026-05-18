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
      discordText: "Customer repro plus server log window: 2026-05-17 10:00-10:05 PT.",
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
      discordText: "Customer repro plus server log window: 2026-05-17 10:00-10:05 PT.",
      nextAction: "Pull device logs and reply in Discord.",
      customerWaiting: true,
    });
  });

  workflowTest("requires confirmation before permanently deleting an issue", async () => {
    const workflowAdapter = adapter();
    if (!workflowAdapter.getIssue) {
      throw new Error("Workflow adapter must expose getIssue for delete workflow coverage.");
    }

    const created = await workflowAdapter.createIssue(
      makeIssueInput({
        title: "Smoke test issue",
        summary: "Temporary issue that should be removable.",
      }),
    );

    await expect(workflowAdapter.deleteIssue(created.id, "nope")).rejects.toThrow(/delete|confirm/i);
    expect(await workflowAdapter.getIssue(created.id)).toMatchObject({ id: created.id });

    await workflowAdapter.deleteIssue(created.id, "DELETE");

    expect(await workflowAdapter.getIssue(created.id)).toBeNull();
    const issues = await workflowAdapter.listIssues({ status: "all" });
    expect(issues.some((issue) => issue.id === created.id)).toBe(false);
  });
});
