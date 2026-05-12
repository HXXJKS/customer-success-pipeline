import { describe, expect } from "vitest";

import {
  adapter,
  expectTaskCore,
  workflowTest,
} from "../helpers/workflow-test-harness";
import { makeNoteInput, makePromotionInput } from "../helpers/test-data";

describe("planning task workflow", () => {
  workflowTest("updates a promoted task bucket and planning fields", async () => {
    const note = await adapter().createNote(
      makeNoteInput({
        body: "Plan a clearer owner handoff for customer-waiting reports.",
      }),
    );
    const promoted = await adapter().promoteNoteToTask(
      note.id,
      makePromotionInput({
        title: "Improve owner handoff for waiting customers",
        bucket: "future",
        ownerId: null,
        targetWeek: null,
      }),
    );

    const updated = await adapter().updateTask(promoted.task.id, {
      bucket: "this_week",
      status: "in_progress",
      ownerId: "user-grace",
      targetWeek: "2026-W20",
    });

    expectTaskCore(updated, {
      id: promoted.task.id,
      title: promoted.task.title,
      sourceNoteId: note.id,
      bucket: "this_week",
      status: "in_progress",
      ownerId: "user-grace",
      targetWeek: "2026-W20",
    });
  });

  workflowTest("rejects unsupported task buckets", async () => {
    const note = await adapter().createNote(
      makeNoteInput({
        body: "This task should stay in one of the v1 planning buckets.",
      }),
    );
    const promoted = await adapter().promoteNoteToTask(
      note.id,
      makePromotionInput({
        bucket: "next_week",
      }),
    );

    await expect(
      adapter().updateTask(promoted.task.id, {
        bucket: "someday" as never,
      }),
    ).rejects.toThrow(/bucket|this_week|next_week|future|watching|invalid/i);
  });
});
