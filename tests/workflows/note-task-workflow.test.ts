import { describe, expect } from "vitest";

import {
  adapter,
  expectNoteCore,
  expectTaskCore,
  workflowTest,
} from "../helpers/workflow-test-harness";
import {
  makeIssueInput,
  makeNoteInput,
  makePromotionInput,
} from "../helpers/test-data";

describe("note and task workflow", () => {
  workflowTest("rejects blank note creation", async () => {
    await expect(
      adapter().createNote(
        makeNoteInput({
          body: "   ",
        }),
      ),
    ).rejects.toThrow(/note|body|required|blank|empty/i);
  });

  workflowTest("creates standalone and issue-linked notes", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "Voice command is ignored",
        summary: "Customer reports that the wake phrase works but command does not.",
      }),
    );

    const standalone = await adapter().createNote(
      makeNoteInput({
        body: "Collect examples of commands that are ignored.",
        issueId: null,
      }),
    );
    const linked = await adapter().createNote(
      makeNoteInput({
        body: "Ask customer whether this started after firmware update.",
        issueId: issue.id,
      }),
    );

    expect(standalone.id).toEqual(expect.any(String));
    expectNoteCore(standalone, {
      body: "Collect examples of commands that are ignored.",
      issueId: null,
      promotedTaskId: null,
    });
    expect(linked.id).toEqual(expect.any(String));
    expectNoteCore(linked, {
      body: "Ask customer whether this started after firmware update.",
      issueId: issue.id,
      promotedTaskId: null,
    });
  });

  workflowTest("promotes a standalone note into a future task while preserving the note", async () => {
    const note = await adapter().createNote(
      makeNoteInput({
        body: "Consider a better first-run troubleshooting checklist.",
        issueId: null,
      }),
    );

    const result = await adapter().promoteNoteToTask(
      note.id,
      makePromotionInput({
        title: "Draft first-run troubleshooting checklist",
        bucket: "future",
        ownerId: null,
        targetWeek: null,
      }),
    );

    expectTaskCore(result.task, {
      title: "Draft first-run troubleshooting checklist",
      description: note.body,
      bucket: "future",
      status: "todo",
      sourceNoteId: note.id,
      issueId: null,
      ownerId: null,
      targetWeek: null,
    });
    expectNoteCore(result.note, {
      id: note.id,
      body: note.body,
      issueId: null,
      promotedTaskId: result.task.id,
    });
  });

  workflowTest("promotes an issue-linked note into a next-week task linked to the issue", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "Charging LED never turns green",
        summary: "Discord report says charging reaches 100% but LED stays amber.",
      }),
    );
    const note = await adapter().createNote(
      makeNoteInput({
        body: "Compare LED state machine against charging completion event.",
        issueId: issue.id,
      }),
    );

    const result = await adapter().promoteNoteToTask(
      note.id,
      makePromotionInput({
        title: "Inspect charging LED state machine",
        bucket: "next_week",
        ownerId: "user-nikola",
        targetWeek: "2026-W21",
      }),
    );

    expectTaskCore(result.task, {
      title: "Inspect charging LED state machine",
      bucket: "next_week",
      status: "todo",
      sourceNoteId: note.id,
      issueId: issue.id,
      ownerId: "user-nikola",
      targetWeek: "2026-W21",
    });
    expectNoteCore(result.note, {
      id: note.id,
      issueId: issue.id,
      promotedTaskId: result.task.id,
    });
  });
});
