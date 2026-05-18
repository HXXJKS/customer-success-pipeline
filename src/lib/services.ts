import {
  issueStatuses,
  priorityRank,
  type CustomerHistoryEntryRecord,
  type CustomerProfileRecord,
  type IssueFilters,
  type IssueRecord,
  type TaskRecord,
} from "@/lib/domain";
import type { TrackerRepository } from "@/lib/repository";
import {
  normalizeCreateIssue,
  normalizeCreateCustomerHistoryEntry,
  normalizeCreateNote,
  normalizeCreateTask,
  normalizeCustomerProfileUpsert,
  normalizeUpdateIssue,
  normalizeUpdateTask,
  type CreateCustomerHistoryEntryInput,
  titleFromBody,
  type CustomerProfileUpsertInput,
  type CreateIssueInput,
  type CreateNoteInput,
  type CreateTaskInput,
  type PromoteNoteInput,
  type UpdateIssueInput,
  type UpdateTaskInput,
  ValidationError,
} from "@/lib/validation";
import type { KbFoundation } from "@/lib/kb-source";
import { retrieveKbFoundationForIssue } from "@/lib/kb-retrieval";

export type IssueAiSuggestionClaim = {
  issue: IssueRecord;
  kbFoundation: KbFoundation;
};

export async function createIssueWorkflow(
  repo: TrackerRepository,
  input: CreateIssueInput,
  actorId: string,
): Promise<IssueRecord> {
  const normalized = normalizeCreateIssue(input);
  const issue = await repo.createIssue({ ...normalized, createdById: actorId });

  await repo.createActivityEvent({
    issueId: issue.id,
    actorId,
    type: "issue_created",
    summary: "Issue created from Discord source.",
  });

  return issue;
}

export async function updateIssueWorkflow(
  repo: TrackerRepository,
  issueId: string,
  input: UpdateIssueInput,
  actorId: string,
): Promise<IssueRecord> {
  const existing = await repo.getIssue(issueId);
  if (!existing) {
    throw new ValidationError("Issue not found.", "issueId");
  }

  const patch = normalizeUpdateIssue(input);
  const issue = await repo.updateIssue(issueId, patch);
  const changes = describeIssueChanges(existing, patch);

  if (changes.length > 0) {
    await repo.createActivityEvent({
      issueId,
      actorId,
      type: "issue_updated",
      summary: changes.join(", "),
    });
  }

  return issue;
}

export async function deleteIssueWorkflow(
  repo: TrackerRepository,
  issueId: string,
  confirmation: string,
): Promise<void> {
  const issue = await repo.getIssue(issueId);
  if (!issue) {
    throw new ValidationError("Issue not found.", "issueId");
  }

  if (confirmation !== "DELETE") {
    throw new ValidationError("Type DELETE to confirm issue deletion.", "confirmDelete");
  }

  await repo.deleteIssue(issueId);
}

export async function createNoteWorkflow(
  repo: TrackerRepository,
  input: CreateNoteInput,
  actorId: string,
) {
  const normalized = normalizeCreateNote(input);
  const note = await repo.createNote({ ...normalized, createdById: actorId });

  if (note.issueId) {
    await repo.createActivityEvent({
      issueId: note.issueId,
      actorId,
      type: "note_added",
      summary: "Internal note added.",
    });
  }

  return note;
}

export async function createTaskWorkflow(
  repo: TrackerRepository,
  input: CreateTaskInput,
  actorId: string,
): Promise<TaskRecord> {
  const normalized = normalizeCreateTask(input);
  const task = await repo.createTask({ ...normalized, createdById: actorId });

  if (task.issueId) {
    await repo.createActivityEvent({
      issueId: task.issueId,
      actorId,
      type: "task_created",
      summary: `Task created: ${task.title}`,
    });
  }

  return task;
}

export async function promoteNoteToTaskWorkflow(
  repo: TrackerRepository,
  input: PromoteNoteInput,
  actorId: string,
): Promise<TaskRecord> {
  const note = await repo.getNote(input.noteId);
  if (!note) {
    throw new ValidationError("Note not found.", "noteId");
  }

  if (note.promotedTaskId) {
    throw new ValidationError("This note has already been promoted.", "noteId");
  }

  const task = await createTaskWorkflow(
    repo,
    {
      title: input.title?.trim() || titleFromBody(note.body),
      description: note.body,
      issueId: note.issueId,
      sourceNoteId: note.id,
      ownerId: input.ownerId ?? null,
      bucket: input.bucket,
      status: "todo",
      targetWeek: input.targetWeek ?? null,
    },
    actorId,
  );

  await repo.updateNote(note.id, { promotedTaskId: task.id });

  if (note.issueId) {
    await repo.createActivityEvent({
      issueId: note.issueId,
      actorId,
      type: "note_promoted",
      summary: `Note promoted to ${task.bucket.replace("_", " ")} task.`,
    });
  }

  return task;
}

export async function updateTaskWorkflow(
  repo: TrackerRepository,
  taskId: string,
  input: UpdateTaskInput,
  actorId: string,
): Promise<TaskRecord> {
  const patch = normalizeUpdateTask(input);
  const task = await repo.updateTask(taskId, patch);

  if (task.issueId) {
    await repo.createActivityEvent({
      issueId: task.issueId,
      actorId,
      type: "task_updated",
      summary: `Task updated: ${task.title}`,
    });
  }

  return task;
}

export async function upsertCustomerProfileWorkflow(
  repo: TrackerRepository,
  input: CustomerProfileUpsertInput,
): Promise<CustomerProfileRecord> {
  const normalized = normalizeCustomerProfileUpsert(input);
  return repo.upsertCustomerProfile(normalized);
}

export async function createCustomerHistoryEntryWorkflow(
  repo: TrackerRepository,
  input: CreateCustomerHistoryEntryInput,
  actorId?: string | null,
): Promise<CustomerHistoryEntryRecord> {
  const normalized = normalizeCreateCustomerHistoryEntry(input);
  const profile = await repo.getCustomerProfile(normalized.customerProfileId);
  if (!profile) {
    throw new ValidationError("Customer profile not found.", "customerProfileId");
  }

  if (normalized.linkedIssueId) {
    const issue = await repo.getIssue(normalized.linkedIssueId);
    if (!issue) {
      throw new ValidationError("Linked issue not found.", "linkedIssueId");
    }
  }

  return repo.createCustomerHistoryEntry({
    ...normalized,
    createdById: actorId ?? null,
  });
}

export async function requestIssueAiSuggestionWorkflow(
  repo: TrackerRepository,
  issueId: string,
  actorId?: string,
): Promise<IssueRecord> {
  const issue = await repo.getIssue(issueId);
  if (!issue) {
    throw new ValidationError("Issue not found.", "issueId");
  }

  if (issue.aiSuggestionStatus === "requested" || issue.aiSuggestionStatus === "processing") {
    return issue;
  }

  const updated = await repo.requestIssueAiSuggestion(issueId);
  if (actorId) {
    await repo.createActivityEvent({
      issueId,
      actorId,
      type: "issue_ai_suggestion_requested",
      summary: `AI suggestion requested (count ${updated.aiSuggestionRequestCount}).`,
    });
  }

  return updated;
}

export async function setIssueAiSuggestionProcessingWorkflow(
  repo: TrackerRepository,
  issueId: string,
): Promise<IssueRecord> {
  return repo.setIssueAiSuggestionProcessing(issueId);
}

export async function setIssueAiSuggestionReadyWorkflow(
  repo: TrackerRepository,
  issueId: string,
  suggestion: string,
): Promise<IssueRecord> {
  const issue = await repo.setIssueAiSuggestionReady(issueId, suggestion);

  if (issue.aiSuggestionText) {
    await repo.createActivityEvent({
      issueId,
      type: "issue_ai_suggestion_ready",
      summary: "AI suggestion generated and stored.",
    });
  }

  return issue;
}

export async function setIssueAiSuggestionFailedWorkflow(
  repo: TrackerRepository,
  issueId: string,
  error: string,
): Promise<IssueRecord> {
  const issue = await repo.setIssueAiSuggestionFailed(issueId, error);

  await repo.createActivityEvent({
    issueId,
    type: "issue_ai_suggestion_failed",
    summary: `AI suggestion failed: ${error}`,
  });

  return issue;
}

export async function claimNextIssueAiSuggestionWorkflow(
  repo: TrackerRepository,
): Promise<IssueAiSuggestionClaim | null> {
  const issue = await repo.getNextIssueByAiSuggestionStatus("requested");

  if (!issue) {
    return null;
  }

  const processingIssue = await setIssueAiSuggestionProcessingWorkflow(repo, issue.id);

  return {
    issue: processingIssue,
    kbFoundation: await retrieveKbFoundationForIssue(processingIssue),
  };
}

export async function completeIssueAiSuggestionWorkflow(
  repo: TrackerRepository,
  issueId: string,
  suggestion: string,
): Promise<IssueRecord> {
  const issue = await repo.getIssue(issueId);
  if (!issue) {
    throw new ValidationError("Issue not found.", "issueId");
  }

  const cleaned = suggestion.trim();
  if (!cleaned) {
    throw new ValidationError("Suggestion text is required.", "suggestionText");
  }

  return setIssueAiSuggestionReadyWorkflow(repo, issueId, cleaned);
}

export function filterAndSortIssues(issues: IssueRecord[], filters: IssueFilters = {}): IssueRecord[] {
  return issues
    .filter((issue) => issueMatchesFilters(issue, filters))
    .sort((a, b) => sortIssuesForInbox(a, b, filters));
}

export function issueMatchesFilters(issue: IssueRecord, filters: IssueFilters): boolean {
  if (filters.status && filters.status !== "all" && issue.status !== filters.status) return false;
  if (
    filters.aiSuggestionStatus &&
    filters.aiSuggestionStatus !== "all" &&
    issue.aiSuggestionStatus !== filters.aiSuggestionStatus
  )
    return false;
  if (filters.triageLane && filters.triageLane !== "all" && issue.triageLane !== filters.triageLane) return false;
  if (
    filters.evidenceStatus &&
    filters.evidenceStatus !== "all" &&
    issue.evidenceStatus !== filters.evidenceStatus
  )
    return false;
  if (filters.priority && filters.priority !== "all" && issue.priority !== filters.priority) return false;
  if (filters.ownerId && filters.ownerId !== "all") {
    if (filters.ownerId === "unowned" && issue.ownerId) return false;
    if (filters.ownerId !== "unowned" && issue.ownerId !== filters.ownerId) return false;
  }
  if (filters.productArea && filters.productArea !== "all" && issue.productArea !== filters.productArea) return false;
  if (filters.customerWaiting && filters.customerWaiting !== "all") {
    if (String(issue.customerWaiting) !== filters.customerWaiting) return false;
  }
  if (filters.search) {
    const haystack = [
      issue.title,
      issue.summary,
      issue.rawDiscordText ?? "",
      issue.customerName ?? "",
      issue.discordAuthorName ?? "",
      issue.discordChannelName ?? "",
      issue.nextAction ?? "",
      issue.triageReason ?? "",
      issue.evidenceSummary ?? "",
      issue.deviceId ?? "",
      issue.customerUserId ?? "",
    ]
      .join(" ")
      .toLowerCase();

    if (!haystack.includes(filters.search.toLowerCase().trim())) return false;
  }

  return true;
}

export function sortIssuesForInbox(a: IssueRecord, b: IssueRecord, filters: IssueFilters = {}): number {
  if (filters.sortBy === "status") {
    const statusDiff = issueStatuses.indexOf(a.status) - issueStatuses.indexOf(b.status);
    if (statusDiff !== 0) return statusDiff;
  }

  const priorityDiff = priorityRank[b.priority] - priorityRank[a.priority];
  if (priorityDiff !== 0) return priorityDiff;

  if (a.customerWaiting !== b.customerWaiting) {
    return a.customerWaiting ? -1 : 1;
  }

  return b.createdAt.getTime() - a.createdAt.getTime();
}

function describeIssueChanges(existing: IssueRecord, patch: UpdateIssueInput): string[] {
  const changes: string[] = [];
  if (patch.status && patch.status !== existing.status) changes.push(`status changed to ${patch.status}`);
  if (patch.priority && patch.priority !== existing.priority) changes.push(`priority changed to ${patch.priority}`);
  if (patch.ownerId !== undefined && patch.ownerId !== existing.ownerId) changes.push("owner changed");
  if (patch.rawDiscordText !== undefined && patch.rawDiscordText !== existing.rawDiscordText) {
    changes.push("triage dump updated");
  }
  if (patch.customerWaiting !== undefined && patch.customerWaiting !== existing.customerWaiting) {
    changes.push(patch.customerWaiting ? "customer marked waiting" : "customer waiting cleared");
  }
  if (patch.nextAction !== undefined && patch.nextAction !== existing.nextAction) changes.push("next action updated");
  if (patch.triageLane !== undefined && patch.triageLane !== existing.triageLane) {
    changes.push(`triage lane changed to ${patch.triageLane}`);
  }
  if (patch.evidenceStatus !== undefined && patch.evidenceStatus !== existing.evidenceStatus) {
    changes.push(`evidence status changed to ${patch.evidenceStatus}`);
  }
  if (patch.evidenceKind !== undefined && patch.evidenceKind !== existing.evidenceKind) {
    changes.push(`evidence kind changed to ${patch.evidenceKind ?? "none"}`);
  }
  if (patch.customerUserId !== undefined && patch.customerUserId !== existing.customerUserId) changes.push("customer user id updated");
  if (patch.deviceId !== undefined && patch.deviceId !== existing.deviceId) changes.push("device id updated");
  if (patch.logWindowStart !== undefined && patch.logWindowStart?.getTime() !== existing.logWindowStart?.getTime()) {
    changes.push("log window start updated");
  }
  if (patch.logWindowEnd !== undefined && patch.logWindowEnd?.getTime() !== existing.logWindowEnd?.getTime()) {
    changes.push("log window end updated");
  }
  return changes;
}
