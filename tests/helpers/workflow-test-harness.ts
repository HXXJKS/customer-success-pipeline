import { beforeEach, expect, test } from "vitest";

import { loadWorkflowAdapter } from "./load-workflow-adapter";
import type {
  IssueRecord,
  NoteRecord,
  TaskRecord,
  WorkflowAdapter,
} from "./workflow-contract";

const adapterResult = await loadWorkflowAdapter();

export const workflowAdapter = adapterResult.adapter;
export const workflowAdapterSource = adapterResult.source;
export const workflowAdapterReason = adapterResult.reason;
export const workflowTest = workflowAdapter ? test : test.skip;

if (!workflowAdapter) {
  console.warn(
    `[discord-collector-tests] ${workflowAdapterReason} Workflow tests skipped until the app adapter exists.`,
  );
}

beforeEach(async () => {
  if (workflowAdapter) {
    await workflowAdapter.reset();
  }
});

export function adapter(): WorkflowAdapter {
  if (!workflowAdapter) {
    throw new Error("Workflow adapter is not loaded.");
  }

  return workflowAdapter;
}

export function expectIssueCore(
  issue: IssueRecord,
  expected: Partial<IssueRecord>,
): void {
  if (expected.id !== undefined) expect(issue.id).toBe(expected.id);
  if (expected.discordUrl !== undefined) {
    expect(issue.discordUrl).toBe(expected.discordUrl);
  }
  if (expected.title !== undefined) expect(issue.title).toBe(expected.title);
  if (expected.summary !== undefined) expect(issue.summary).toBe(expected.summary);
  if (expected.discordText !== undefined) expect(issue.discordText).toBe(expected.discordText);
  if (expected.status !== undefined) expect(issue.status).toBe(expected.status);
  if (expected.priority !== undefined) {
    expect(issue.priority).toBe(expected.priority);
  }
  if (expected.ownerId !== undefined) expect(issue.ownerId).toBe(expected.ownerId);
  if (expected.productArea !== undefined) {
    expect(issue.productArea).toBe(expected.productArea);
  }
  if (expected.nextAction !== undefined) {
    expect(issue.nextAction).toBe(expected.nextAction);
  }
  if (expected.customerWaiting !== undefined) {
    expect(issue.customerWaiting).toBe(expected.customerWaiting);
  }
}

export function expectNoteCore(
  note: NoteRecord,
  expected: Partial<NoteRecord>,
): void {
  if (expected.id !== undefined) expect(note.id).toBe(expected.id);
  if (expected.body !== undefined) expect(note.body).toBe(expected.body);
  if (expected.issueId !== undefined) expect(note.issueId).toBe(expected.issueId);
  if (expected.promotedTaskId !== undefined) {
    expect(note.promotedTaskId).toBe(expected.promotedTaskId);
  }
}

export function expectTaskCore(
  task: TaskRecord,
  expected: Partial<TaskRecord>,
): void {
  if (expected.id !== undefined) expect(task.id).toBe(expected.id);
  if (expected.title !== undefined) expect(task.title).toBe(expected.title);
  if (expected.description !== undefined) {
    expect(task.description).toBe(expected.description);
  }
  if (expected.issueId !== undefined) expect(task.issueId).toBe(expected.issueId);
  if (expected.sourceNoteId !== undefined) {
    expect(task.sourceNoteId).toBe(expected.sourceNoteId);
  }
  if (expected.ownerId !== undefined) expect(task.ownerId).toBe(expected.ownerId);
  if (expected.bucket !== undefined) expect(task.bucket).toBe(expected.bucket);
  if (expected.status !== undefined) expect(task.status).toBe(expected.status);
  if (expected.targetWeek !== undefined) {
    expect(task.targetWeek).toBe(expected.targetWeek);
  }
}
