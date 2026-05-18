import {
  customerHistoryTypes,
  issueEvidenceKinds,
  issueEvidenceStatuses,
  issuePriorities,
  issueStatuses,
  issueTriageLanes,
  taskBuckets,
  taskStatuses,
  userRoles,
  type CustomerHistoryType,
  type IssueEvidenceKind,
  type IssueEvidenceStatus,
  type IssuePriority,
  type IssueStatus,
  type IssueTriageLane,
  type TaskBucket,
  type TaskStatus,
  type UserRole,
} from "@/lib/domain";

export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly field?: string,
  ) {
    super(message);
    this.name = "ValidationError";
  }
}

export type CreateIssueInput = {
  discordUrl: string;
  title?: string | null;
  summary?: string | null;
  rawDiscordText?: string | null;
  discordChannelName?: string | null;
  discordAuthorName?: string | null;
  customerName?: string | null;
  reportedAt?: Date;
  status?: IssueStatus;
  priority?: IssuePriority;
  ownerId?: string | null;
  productArea?: string | null;
  nextAction?: string | null;
  customerWaiting?: boolean;
};

export type NormalizedCreateIssueInput = {
  discordUrl: string;
  title: string;
  summary: string;
  status: IssueStatus;
  priority: IssuePriority;
  customerWaiting: boolean;
  rawDiscordText?: string | null;
  discordChannelName?: string | null;
  discordAuthorName?: string | null;
  customerName?: string | null;
  reportedAt?: Date;
  ownerId?: string | null;
  productArea?: string | null;
  nextAction?: string | null;
};

export type UpdateIssueInput = Partial<{
  title: string;
  summary: string;
  rawDiscordText: string | null;
  status: IssueStatus;
  priority: IssuePriority;
  ownerId: string | null;
  productArea: string | null;
  nextAction: string | null;
  customerWaiting: boolean;
  discordChannelName: string | null;
  discordAuthorName: string | null;
  customerName: string | null;
  triageLane: IssueTriageLane;
  triageConfidence: number | null;
  triageReason: string | null;
  triageRequestedAt: Date | null;
  triageReviewedAt: Date | null;
  triageReviewedById: string | null;
  customerUserId: string | null;
  deviceId: string | null;
  logWindowStart: Date | null;
  logWindowEnd: Date | null;
  timezone: string | null;
  appVersion: string | null;
  firmwareVersion: string | null;
  evidenceStatus: IssueEvidenceStatus;
  evidenceKind: IssueEvidenceKind | null;
  evidenceSummary: string | null;
  evidenceSources: unknown;
  evidenceRequestedAt: Date | null;
  evidenceProcessingAt: Date | null;
  evidenceReadyAt: Date | null;
  evidenceError: string | null;
}>;

export type CreateNoteInput = {
  body: string;
  issueId?: string | null;
};

export type PromoteNoteInput = {
  noteId: string;
  title?: string;
  bucket: TaskBucket;
  ownerId?: string | null;
  targetWeek?: string | null;
};

export type CreateTaskInput = {
  title: string;
  description?: string | null;
  issueId?: string | null;
  sourceNoteId?: string | null;
  ownerId?: string | null;
  bucket?: TaskBucket;
  status?: TaskStatus;
  targetWeek?: string | null;
};

export type UpdateTaskInput = Partial<{
  title: string;
  description: string | null;
  ownerId: string | null;
  bucket: TaskBucket;
  status: TaskStatus;
  targetWeek: string | null;
}>;

export type CustomerProfileUpsertInput = {
  externalCustomerId?: string | null;
  displayName: string;
  email?: string | null;
  discordUserId?: string | null;
  discordUsername?: string | null;
  notes?: string | null;
};

export type NormalizedCustomerProfileUpsertInput = {
  externalCustomerId: string | null;
  displayName: string;
  email: string | null;
  discordUserId: string | null;
  discordUsername: string | null;
  notes: string | null;
};

export type CreateCustomerHistoryEntryInput = {
  customerProfileId: string;
  type: CustomerHistoryType;
  occurredAt?: Date | string;
  title: string;
  notes?: string | null;
  linkedIssueId?: string | null;
};

export type NormalizedCreateCustomerHistoryEntryInput = {
  customerProfileId: string;
  type: CustomerHistoryType;
  occurredAt: Date;
  title: string;
  notes: string | null;
  linkedIssueId: string | null;
};

export function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim();
}

export function optionalText(value: unknown): string | null {
  const text = cleanText(value);
  return text.length > 0 ? text : null;
}

export function formText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function formOptionalText(formData: FormData, key: string): string | null {
  return optionalText(formData.get(key));
}

export function formBoolean(formData: FormData, key: string): boolean {
  return formData.getAll(key).some((value) => value === "on" || value === "true");
}

export function formOptionalDate(formData: FormData, key: string): Date | null {
  return optionalDate(formData.get(key), key);
}

export function assertMember<T extends string>(value: string, allowed: readonly T[], field: string): T {
  if (!allowed.includes(value as T)) {
    throw new ValidationError(`Invalid ${field}.`, field);
  }
  return value as T;
}

export function normalizeRole(value: string): UserRole {
  return assertMember(value, userRoles, "role");
}

export function normalizeCreateIssue(input: CreateIssueInput): NormalizedCreateIssueInput {
  const discordUrl = cleanText(input.discordUrl);

  if (!discordUrl) {
    throw new ValidationError("Discord URL is required.", "discordUrl");
  }

  assertHttpUrl(discordUrl, "discordUrl");

  const customer = cleanText(input.customerName);
  const author = cleanText(input.discordAuthorName);
  const fallbackSubject = customer || author || "Discord report";
  const title = cleanText(input.title) || fallbackSubject;
  const summary = cleanText(input.summary) || "No summary added yet.";
  const status = input.status ?? "new";
  const priority = input.priority ?? "medium";

  assertMember(status, issueStatuses, "status");
  assertMember(priority, issuePriorities, "priority");

  return {
    ...input,
    discordUrl,
    title,
    summary,
    rawDiscordText: optionalText(input.rawDiscordText),
    discordChannelName: optionalText(input.discordChannelName),
    discordAuthorName: optionalText(input.discordAuthorName),
    customerName: optionalText(input.customerName),
    ownerId: optionalText(input.ownerId),
    productArea: optionalText(input.productArea),
    nextAction: optionalText(input.nextAction),
    status,
    priority,
    customerWaiting: Boolean(input.customerWaiting),
  };
}

export function normalizeUpdateIssue(input: UpdateIssueInput): UpdateIssueInput {
  const patch: UpdateIssueInput = {};

  if (input.title !== undefined) patch.title = requiredText(input.title, "title");
  if (input.summary !== undefined) patch.summary = requiredText(input.summary, "summary");
  if (input.rawDiscordText !== undefined) patch.rawDiscordText = optionalText(input.rawDiscordText);
  if (input.status !== undefined) patch.status = assertMember(input.status, issueStatuses, "status");
  if (input.priority !== undefined) patch.priority = assertMember(input.priority, issuePriorities, "priority");
  if (input.ownerId !== undefined) patch.ownerId = optionalText(input.ownerId);
  if (input.productArea !== undefined) patch.productArea = optionalText(input.productArea);
  if (input.nextAction !== undefined) patch.nextAction = optionalText(input.nextAction);
  if (input.discordChannelName !== undefined) patch.discordChannelName = optionalText(input.discordChannelName);
  if (input.discordAuthorName !== undefined) patch.discordAuthorName = optionalText(input.discordAuthorName);
  if (input.customerName !== undefined) patch.customerName = optionalText(input.customerName);
  if (input.triageLane !== undefined) patch.triageLane = assertMember(input.triageLane, issueTriageLanes, "triageLane");
  if (input.triageConfidence !== undefined) patch.triageConfidence = optionalNumber(input.triageConfidence, "triageConfidence");
  if (input.triageReason !== undefined) patch.triageReason = optionalText(input.triageReason);
  if (input.triageRequestedAt !== undefined) patch.triageRequestedAt = optionalDate(input.triageRequestedAt, "triageRequestedAt");
  if (input.triageReviewedAt !== undefined) patch.triageReviewedAt = optionalDate(input.triageReviewedAt, "triageReviewedAt");
  if (input.triageReviewedById !== undefined) patch.triageReviewedById = optionalText(input.triageReviewedById);
  if (input.customerUserId !== undefined) patch.customerUserId = optionalText(input.customerUserId);
  if (input.deviceId !== undefined) patch.deviceId = optionalText(input.deviceId);
  if (input.logWindowStart !== undefined) patch.logWindowStart = optionalDate(input.logWindowStart, "logWindowStart");
  if (input.logWindowEnd !== undefined) patch.logWindowEnd = optionalDate(input.logWindowEnd, "logWindowEnd");
  if (input.timezone !== undefined) patch.timezone = optionalText(input.timezone);
  if (input.appVersion !== undefined) patch.appVersion = optionalText(input.appVersion);
  if (input.firmwareVersion !== undefined) patch.firmwareVersion = optionalText(input.firmwareVersion);
  if (input.evidenceStatus !== undefined) {
    patch.evidenceStatus = assertMember(input.evidenceStatus, issueEvidenceStatuses, "evidenceStatus");
  }
  if (input.evidenceKind !== undefined) {
    patch.evidenceKind =
      input.evidenceKind === null ? null : assertMember(input.evidenceKind, issueEvidenceKinds, "evidenceKind");
  }
  if (input.evidenceSummary !== undefined) patch.evidenceSummary = optionalText(input.evidenceSummary);
  if (input.evidenceSources !== undefined) patch.evidenceSources = input.evidenceSources;
  if (input.evidenceRequestedAt !== undefined) {
    patch.evidenceRequestedAt = optionalDate(input.evidenceRequestedAt, "evidenceRequestedAt");
  }
  if (input.evidenceProcessingAt !== undefined) {
    patch.evidenceProcessingAt = optionalDate(input.evidenceProcessingAt, "evidenceProcessingAt");
  }
  if (input.evidenceReadyAt !== undefined) patch.evidenceReadyAt = optionalDate(input.evidenceReadyAt, "evidenceReadyAt");
  if (input.evidenceError !== undefined) patch.evidenceError = optionalText(input.evidenceError);
  if (input.customerWaiting !== undefined) patch.customerWaiting = Boolean(input.customerWaiting);

  return patch;
}

export function normalizeCreateNote(input: CreateNoteInput): Required<CreateNoteInput> {
  return {
    body: requiredText(input.body, "body"),
    issueId: optionalText(input.issueId),
  };
}

export function normalizeCreateTask(input: CreateTaskInput): Required<CreateTaskInput> {
  const bucket = input.bucket ?? "future";
  const status = input.status ?? "todo";

  assertMember(bucket, taskBuckets, "bucket");
  assertMember(status, taskStatuses, "status");

  return {
    title: requiredText(input.title, "title"),
    description: optionalText(input.description),
    issueId: optionalText(input.issueId),
    sourceNoteId: optionalText(input.sourceNoteId),
    ownerId: optionalText(input.ownerId),
    bucket,
    status,
    targetWeek: optionalText(input.targetWeek),
  };
}

export function normalizeUpdateTask(input: UpdateTaskInput): UpdateTaskInput {
  const patch: UpdateTaskInput = {};

  if (input.title !== undefined) patch.title = requiredText(input.title, "title");
  if (input.description !== undefined) patch.description = optionalText(input.description);
  if (input.ownerId !== undefined) patch.ownerId = optionalText(input.ownerId);
  if (input.bucket !== undefined) patch.bucket = assertMember(input.bucket, taskBuckets, "bucket");
  if (input.status !== undefined) patch.status = assertMember(input.status, taskStatuses, "status");
  if (input.targetWeek !== undefined) patch.targetWeek = optionalText(input.targetWeek);

  return patch;
}

export function normalizeCustomerProfileUpsert(
  input: CustomerProfileUpsertInput,
): NormalizedCustomerProfileUpsertInput {
  const email = optionalText(input.email);

  return {
    externalCustomerId: optionalText(input.externalCustomerId),
    displayName: requiredText(input.displayName, "displayName"),
    email: email ? email.toLowerCase() : null,
    discordUserId: optionalText(input.discordUserId),
    discordUsername: optionalText(input.discordUsername),
    notes: optionalText(input.notes),
  };
}

export function normalizeCreateCustomerHistoryEntry(
  input: CreateCustomerHistoryEntryInput,
): NormalizedCreateCustomerHistoryEntryInput {
  const occurredAt = input.occurredAt ? parseDate(input.occurredAt, "occurredAt") : new Date();

  return {
    customerProfileId: requiredText(input.customerProfileId, "customerProfileId"),
    type: assertMember(input.type, customerHistoryTypes, "history type"),
    occurredAt,
    title: requiredText(input.title, "title"),
    notes: optionalText(input.notes),
    linkedIssueId: optionalText(input.linkedIssueId),
  };
}

export function requiredText(value: unknown, field: string): string {
  const text = cleanText(value);
  if (!text) {
    throw new ValidationError(`${field} is required.`, field);
  }
  return text;
}

export function assertHttpUrl(value: string, field: string): void {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error("Invalid protocol");
    }
  } catch {
    throw new ValidationError("Enter a valid URL.", field);
  }
}

function optionalNumber(value: unknown, field: string): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) {
    throw new ValidationError(`Invalid ${field}.`, field);
  }
  return parsed;
}

function optionalDate(value: unknown, field: string): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  if (!(value instanceof Date) && typeof value !== "string") {
    throw new ValidationError(`Invalid ${field}.`, field);
  }
  return parseDate(value, field);
}

function parseDate(value: Date | string, field: string): Date {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new ValidationError(`Invalid ${field}.`, field);
    }
    return value;
  }

  const text = requiredText(value, field);
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError(`Invalid ${field}.`, field);
  }
  return parsed;
}

export function titleFromBody(body: string): string {
  const firstLine = body.split(/\r?\n/).find(Boolean) ?? body;
  return firstLine.length > 90 ? `${firstLine.slice(0, 87)}...` : firstLine;
}
