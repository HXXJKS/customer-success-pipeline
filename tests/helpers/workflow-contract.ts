export type IssueStatus =
  | "new"
  | "triaging"
  | "waiting"
  | "planned"
  | "resolved"
  | "closed";

export type Priority = "low" | "medium" | "high" | "urgent";

export type TaskBucket = "this_week" | "next_week" | "future" | "watching";

export type TaskStatus = "todo" | "in_progress" | "done" | "deferred";

export type CustomerHistoryType = "repair" | "return" | "replacement";

export type IssueAiSuggestionStatus =
  | "not_requested"
  | "requested"
  | "processing"
  | "ready"
  | "failed";

export type IssueTriageLane =
  | "unclassified"
  | "kb_answerable"
  | "needs_clarification"
  | "evidence_lookup"
  | "infra_candidate"
  | "heavy_infra"
  | "app_only"
  | "human_review";

export type IssueEvidenceStatus =
  | "not_requested"
  | "needs_identifiers"
  | "queued"
  | "processing"
  | "ready"
  | "failed"
  | "not_needed";

export type IssueEvidenceKind =
  | "user_device"
  | "firestore"
  | "reminder_alarm"
  | "gcs"
  | "cloud_run"
  | "ssh"
  | "ssh_device_history";

export interface IssueCreateInput {
  discordUrl: string;
  discordText?: string;
  title: string;
  summary: string;
  discordChannelName?: string;
  discordAuthorName?: string;
  customerName?: string;
  reportedAt?: string;
  status?: IssueStatus;
  priority?: Priority;
  ownerId?: string | null;
  productArea?: string;
  nextAction?: string;
  customerWaiting?: boolean;
  createdBy?: string;
}

export interface IssueRecord extends IssueCreateInput {
  id: string;
  status: IssueStatus;
  priority: Priority;
  ownerId?: string | null;
  customerWaiting: boolean;
  aiSuggestionStatus: IssueAiSuggestionStatus;
  aiSuggestionRequestCount: number;
  aiSuggestionRequestedAt?: string | null;
  aiSuggestionProcessingAt?: string | null;
  aiSuggestionReadyAt?: string | null;
  aiSuggestionText?: string | null;
  aiSuggestionError?: string | null;
  triageLane: IssueTriageLane;
  triageConfidence?: number | null;
  triageReason?: string | null;
  triageRequestedAt?: string | null;
  triageReviewedAt?: string | null;
  triageReviewedById?: string | null;
  customerUserId?: string | null;
  deviceId?: string | null;
  logWindowStart?: string | null;
  logWindowEnd?: string | null;
  timezone?: string | null;
  appVersion?: string | null;
  firmwareVersion?: string | null;
  evidenceStatus: IssueEvidenceStatus;
  evidenceKind?: IssueEvidenceKind | null;
  evidenceSummary?: string | null;
  evidenceSources?: unknown;
  evidenceRequestedAt?: string | null;
  evidenceProcessingAt?: string | null;
  evidenceReadyAt?: string | null;
  evidenceError?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface IssueUpdateInput {
  title?: string;
  summary?: string;
  discordText?: string | null;
  status?: IssueStatus;
  priority?: Priority;
  ownerId?: string | null;
  productArea?: string;
  nextAction?: string;
  customerWaiting?: boolean;
  customerUserId?: string | null;
  deviceId?: string | null;
  logWindowStart?: string | null;
  logWindowEnd?: string | null;
  timezone?: string | null;
  appVersion?: string | null;
  firmwareVersion?: string | null;
}

export interface IssueListQuery {
  search?: string;
  status?: IssueStatus | IssueStatus[] | "all";
  priority?: Priority | Priority[] | "all";
  ownerId?: string | null;
  productArea?: string;
  customerWaiting?: boolean;
  aiSuggestionStatus?: IssueAiSuggestionStatus;
  triageLane?: IssueTriageLane;
  evidenceStatus?: IssueEvidenceStatus;
  sortBy?: "default" | "status";
}

export interface NoteCreateInput {
  body: string;
  issueId?: string | null;
  createdBy?: string;
}

export interface NoteRecord extends NoteCreateInput {
  id: string;
  issueId?: string | null;
  promotedTaskId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PromoteNoteInput {
  title?: string;
  description?: string;
  bucket: Extract<TaskBucket, "next_week" | "future">;
  ownerId?: string | null;
  targetWeek?: string | null;
  createdBy?: string;
}

export interface TaskRecord {
  id: string;
  title: string;
  description?: string;
  issueId?: string | null;
  sourceNoteId?: string | null;
  ownerId?: string | null;
  bucket: TaskBucket;
  status: TaskStatus;
  targetWeek?: string | null;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TaskUpdateInput {
  bucket?: TaskBucket;
  status?: TaskStatus;
  ownerId?: string | null;
  targetWeek?: string | null;
}

export interface PromoteNoteResult {
  note: NoteRecord;
  task: TaskRecord;
}

export interface CustomerProfileUpsertInput {
  externalCustomerId?: string | null;
  displayName: string;
  email?: string | null;
  discordUserId?: string | null;
  discordUsername?: string | null;
  notes?: string | null;
}

export interface CustomerProfileRecord extends CustomerProfileUpsertInput {
  id: string;
  externalCustomerId?: string | null;
  email?: string | null;
  discordUserId?: string | null;
  discordUsername?: string | null;
  notes?: string | null;
  recentActivityAt?: string | null;
  historyEntryCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomerHistoryEntryCreateInput {
  customerProfileId: string;
  type: CustomerHistoryType;
  occurredAt: string;
  title: string;
  notes?: string | null;
  linkedIssueId?: string | null;
  createdBy?: string;
}

export interface CustomerHistoryEntryRecord
  extends CustomerHistoryEntryCreateInput {
  id: string;
  notes?: string | null;
  linkedIssueId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkflowAdapter {
  name?: string;
  reset(): Promise<void> | void;
  createIssue(input: IssueCreateInput): Promise<IssueRecord>;
  updateIssue(id: string, input: IssueUpdateInput): Promise<IssueRecord>;
  deleteIssue(id: string, confirmation?: string): Promise<void>;
  getIssue?(id: string): Promise<IssueRecord | null>;
  listIssues(query?: IssueListQuery): Promise<IssueRecord[]>;
  createNote(input: NoteCreateInput): Promise<NoteRecord>;
  getNote?(id: string): Promise<NoteRecord | null>;
  promoteNoteToTask(
    noteId: string,
    input: PromoteNoteInput,
  ): Promise<PromoteNoteResult>;
  getTask?(id: string): Promise<TaskRecord | null>;
  updateTask(id: string, input: TaskUpdateInput): Promise<TaskRecord>;
  upsertCustomerProfile?(
    input: CustomerProfileUpsertInput,
  ): Promise<CustomerProfileRecord>;
  listCustomerProfiles?(): Promise<CustomerProfileRecord[]>;
  createCustomerHistoryEntry?(
    input: CustomerHistoryEntryCreateInput,
  ): Promise<CustomerHistoryEntryRecord>;
  listCustomerHistoryTimeline?(
    customerProfileId: string,
  ): Promise<CustomerHistoryEntryRecord[]>;
  requestIssueAiSuggestion?(issueId: string): Promise<IssueRecord>;
  claimNextIssueAiSuggestion?(): Promise<{
    issue: IssueRecord;
    kbFoundation: {
      sourceName: string;
      sourceUrl: string;
      articles: Array<{
        title: string;
        url: string;
        types: string[];
        isNew: boolean;
        guidance: string[];
      }>;
      extractionInstruction: string;
    };
  } | null>;
  completeIssueAiSuggestion?(
    issueId: string,
    suggestionText: string,
  ): Promise<IssueRecord>;
  processNextIssueAiSuggestion?(): Promise<IssueRecord | null>;
  classifyIssueTriage?(issueId: string): Promise<{
    issue: IssueRecord;
    lane: IssueTriageLane;
    requestedAiSuggestion: boolean;
  }>;
  setIssueTriageLane?(
    issueId: string,
    lane: IssueTriageLane,
  ): Promise<IssueRecord>;
  requestIssueEvidence?(
    issueId: string,
    kind: IssueEvidenceKind,
  ): Promise<IssueRecord>;
  claimNextIssueEvidence?(): Promise<{
    issue: IssueRecord;
    evidenceKind: IssueEvidenceKind;
  } | null>;
  completeIssueEvidence?(
    issueId: string,
    evidenceSummary: string,
    evidenceSources?: unknown,
  ): Promise<IssueRecord>;
}
