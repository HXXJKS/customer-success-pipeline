import {
  claimNextIssueAiSuggestionWorkflow,
  completeIssueAiSuggestionWorkflow,
  createCustomerHistoryEntryWorkflow,
  deleteIssueWorkflow,
  createIssueWorkflow,
  createNoteWorkflow,
  filterAndSortIssues,
  requestIssueAiSuggestionWorkflow,
  promoteNoteToTaskWorkflow,
  upsertCustomerProfileWorkflow,
  updateIssueWorkflow,
  updateTaskWorkflow,
} from "@/lib/services";
import {
  applyIssueTriageWorkflow,
  claimNextIssueEvidenceWorkflow,
  completeIssueEvidenceWorkflow,
  requestIssueEvidenceWorkflow,
  setIssueTriageLaneWorkflow,
} from "@/lib/triage";
import type {
  ActivityEventRecord,
  CustomerHistoryEntryRecord as AppCustomerHistoryEntryRecord,
  CustomerProfileRecord as AppCustomerProfileRecord,
  DashboardStats,
  IssueFilters,
  IssueRecord as AppIssueRecord,
  IssueAiSuggestionStatus,
  IssueEvidenceKind as AppIssueEvidenceKind,
  NoteRecord as AppNoteRecord,
  TagRecord,
  TaskRecord as AppTaskRecord,
  UserRecord,
} from "@/lib/domain";
import type {
  CreateActivityData,
  CreateCustomerHistoryEntryData,
  CreateIssueData,
  CreateNoteData,
  CreateTaskData,
  CreateUserData,
  TrackerRepository,
  UpsertCustomerProfileData,
} from "@/lib/repository";
import type {
  UpdateIssueInput as AppUpdateIssueInput,
  UpdateTaskInput as AppUpdateTaskInput,
} from "@/lib/validation";
import type {
  IssueCreateInput,
  IssueListQuery,
  IssueRecord,
  IssueEvidenceKind,
  IssueTriageLane,
  IssueUpdateInput,
  CustomerHistoryEntryCreateInput,
  CustomerHistoryEntryRecord,
  CustomerProfileRecord,
  CustomerProfileUpsertInput,
  NoteCreateInput,
  NoteRecord,
  PromoteNoteInput,
  PromoteNoteResult,
  TaskRecord,
  TaskUpdateInput,
  WorkflowAdapter,
} from "../helpers/workflow-contract";

const DEFAULT_ACTOR_ID = "user-test";

class MemoryTrackerRepository implements TrackerRepository {
  private sequence = 0;
  private issues = new Map<string, AppIssueRecord>();
  private notes = new Map<string, AppNoteRecord>();
  private tasks = new Map<string, AppTaskRecord>();
  private users = new Map<string, UserRecord>();
  private activityEvents = new Map<string, ActivityEventRecord>();
  private tags = new Map<string, TagRecord>();
  private customerProfiles = new Map<string, AppCustomerProfileRecord>();
  private customerHistoryEntries = new Map<string, AppCustomerHistoryEntryRecord>();

  reset(): void {
    this.sequence = 0;
    this.issues.clear();
    this.notes.clear();
    this.tasks.clear();
    this.users.clear();
    this.activityEvents.clear();
    this.tags.clear();
    this.customerProfiles.clear();
    this.customerHistoryEntries.clear();
  }

  async listUsers(): Promise<UserRecord[]> {
    return [...this.users.values()];
  }

  async getUserById(id: string): Promise<UserRecord | null> {
    return this.users.get(id) ?? null;
  }

  async getUserWithPasswordByEmail(
    email: string,
  ): Promise<(UserRecord & { passwordHash: string | null }) | null> {
    const user = [...this.users.values()].find((candidate) => candidate.email === email);
    return user ? { ...user, passwordHash: null } : null;
  }

  async createUser(data: CreateUserData): Promise<UserRecord> {
    const user: UserRecord = {
      id: this.nextId("user"),
      name: data.name,
      email: data.email,
      role: data.role,
      createdAt: this.nextDate(),
    };

    this.users.set(user.id, user);
    return user;
  }

  async listTags(): Promise<TagRecord[]> {
    return [...this.tags.values()];
  }

  async createIssue(data: CreateIssueData): Promise<AppIssueRecord> {
    const now = this.nextDate();
    const issue: AppIssueRecord = {
      id: this.nextId("issue"),
      title: data.title,
      summary: data.summary,
      discordUrl: data.discordUrl,
      rawDiscordText: data.rawDiscordText ?? null,
      discordChannelName: data.discordChannelName ?? null,
      discordAuthorName: data.discordAuthorName ?? null,
      customerName: data.customerName ?? null,
      reportedAt: data.reportedAt ?? now,
      status: data.status,
      priority: data.priority,
      ownerId: data.ownerId ?? null,
      productArea: data.productArea ?? null,
      nextAction: data.nextAction ?? null,
      customerWaiting: data.customerWaiting,
      aiSuggestionStatus: "not_requested",
      aiSuggestionRequestCount: 0,
      aiSuggestionRequestedAt: null,
      aiSuggestionProcessingAt: null,
      aiSuggestionReadyAt: null,
      aiSuggestionText: null,
      aiSuggestionError: null,
      triageLane: "unclassified",
      triageConfidence: null,
      triageReason: null,
      triageRequestedAt: null,
      triageReviewedAt: null,
      triageReviewedById: null,
      customerUserId: null,
      deviceId: null,
      logWindowStart: null,
      logWindowEnd: null,
      timezone: null,
      appVersion: null,
      firmwareVersion: null,
      evidenceStatus: "not_requested",
      evidenceKind: null,
      evidenceSummary: null,
      evidenceSources: [],
      evidenceRequestedAt: null,
      evidenceProcessingAt: null,
      evidenceReadyAt: null,
      evidenceError: null,
      createdById: data.createdById,
      createdAt: now,
      updatedAt: now,
    };

    this.issues.set(issue.id, issue);
    return issue;
  }

  async updateIssue(
    id: string,
    data: AppUpdateIssueInput,
  ): Promise<AppIssueRecord> {
    const issue = this.requireIssue(id);
    const updated = {
      ...issue,
      ...data,
      updatedAt: this.nextDate(),
    };

    this.issues.set(id, updated);
    return updated;
  }

  async deleteIssue(id: string): Promise<void> {
    this.requireIssue(id);
    this.issues.delete(id);

    for (const [noteId, note] of this.notes) {
      if (note.issueId === id) {
        this.notes.set(noteId, { ...note, issueId: null, updatedAt: this.nextDate() });
      }
    }

    for (const [taskId, task] of this.tasks) {
      if (task.issueId === id) {
        this.tasks.set(taskId, { ...task, issueId: null, updatedAt: this.nextDate() });
      }
    }

    for (const [entryId, entry] of this.customerHistoryEntries) {
      if (entry.linkedIssueId === id) {
        this.customerHistoryEntries.set(entryId, { ...entry, linkedIssueId: null, updatedAt: this.nextDate() });
      }
    }

    for (const [eventId, event] of this.activityEvents) {
      if (event.issueId === id) this.activityEvents.delete(eventId);
    }
  }

  async getIssue(id: string): Promise<AppIssueRecord | null> {
    return this.issues.get(id) ?? null;
  }

  async listIssues(filters: IssueFilters = {}): Promise<AppIssueRecord[]> {
    return filterAndSortIssues([...this.issues.values()], filters);
  }

  async getNextIssueByAiSuggestionStatus(status: IssueAiSuggestionStatus) {
    const issues = [...this.issues.values()]
      .filter((issue) => issue.aiSuggestionStatus === status)
      .sort((a, b) => {
        const aRequested = a.aiSuggestionRequestedAt?.getTime() ?? 0;
        const bRequested = b.aiSuggestionRequestedAt?.getTime() ?? 0;
        if (aRequested !== bRequested) return aRequested - bRequested;
        return a.createdAt.getTime() - b.createdAt.getTime();
      });

    return issues[0] ?? null;
  }

  async createNote(data: CreateNoteData): Promise<AppNoteRecord> {
    if (data.issueId) {
      this.requireIssue(data.issueId);
    }

    const now = this.nextDate();
    const note: AppNoteRecord = {
      id: this.nextId("note"),
      body: data.body,
      issueId: data.issueId,
      createdById: data.createdById,
      promotedTaskId: null,
      createdAt: now,
      updatedAt: now,
    };

    this.notes.set(note.id, note);
    return note;
  }

  async updateNote(
    id: string,
    data: Partial<Pick<AppNoteRecord, "promotedTaskId">>,
  ): Promise<AppNoteRecord> {
    const note = this.requireNote(id);
    const updated = {
      ...note,
      ...data,
      updatedAt: this.nextDate(),
    };

    this.notes.set(id, updated);
    return updated;
  }

  async getNote(id: string): Promise<AppNoteRecord | null> {
    return this.notes.get(id) ?? null;
  }

  async listNotes(kind: "all" | "standalone" | "linked" = "all"): Promise<AppNoteRecord[]> {
    const notes = [...this.notes.values()].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );

    if (kind === "standalone") return notes.filter((note) => !note.issueId);
    if (kind === "linked") return notes.filter((note) => Boolean(note.issueId));
    return notes;
  }

  async createTask(data: CreateTaskData): Promise<AppTaskRecord> {
    if (data.issueId) {
      this.requireIssue(data.issueId);
    }
    if (data.sourceNoteId) {
      this.requireNote(data.sourceNoteId);
    }

    const now = this.nextDate();
    const task: AppTaskRecord = {
      id: this.nextId("task"),
      title: data.title,
      description: data.description,
      issueId: data.issueId,
      sourceNoteId: data.sourceNoteId,
      ownerId: data.ownerId,
      bucket: data.bucket,
      status: data.status,
      targetWeek: data.targetWeek,
      createdById: data.createdById,
      createdAt: now,
      updatedAt: now,
    };

    this.tasks.set(task.id, task);
    return task;
  }

  async updateTask(
    id: string,
    data: AppUpdateTaskInput,
  ): Promise<AppTaskRecord> {
    const task = this.requireTask(id);
    const updated = {
      ...task,
      ...data,
      updatedAt: this.nextDate(),
    };

    this.tasks.set(id, updated);
    return updated;
  }

  async getTask(id: string): Promise<AppTaskRecord | null> {
    return this.tasks.get(id) ?? null;
  }

  async listTasks(): Promise<AppTaskRecord[]> {
    return [...this.tasks.values()].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }

  async upsertCustomerProfile(
    data: UpsertCustomerProfileData,
  ): Promise<AppCustomerProfileRecord> {
    const existing = data.externalCustomerId
      ? [...this.customerProfiles.values()].find(
          (profile) => profile.externalCustomerId === data.externalCustomerId,
        )
      : null;
    const now = this.nextDate();
    const profile: AppCustomerProfileRecord = {
      id: existing?.id ?? this.nextId("customer"),
      externalCustomerId: data.externalCustomerId,
      displayName: data.displayName,
      email: data.email,
      discordUserId: data.discordUserId,
      discordUsername: data.discordUsername,
      notes: data.notes,
      recentActivityAt: existing?.recentActivityAt ?? null,
      historyEntryCount: existing?.historyEntryCount ?? 0,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    this.customerProfiles.set(profile.id, profile);
    return this.withCustomerHistorySummary(profile);
  }

  async getCustomerProfile(id: string): Promise<AppCustomerProfileRecord | null> {
    const profile = this.customerProfiles.get(id);
    return profile ? this.withCustomerHistorySummary(profile) : null;
  }

  async listCustomerProfiles(): Promise<AppCustomerProfileRecord[]> {
    return [...this.customerProfiles.values()]
      .map((profile) => this.withCustomerHistorySummary(profile))
      .sort(sortCustomerProfilesForHistory);
  }

  async createCustomerHistoryEntry(
    data: CreateCustomerHistoryEntryData,
  ): Promise<AppCustomerHistoryEntryRecord> {
    this.requireCustomerProfile(data.customerProfileId);
    if (data.linkedIssueId) {
      this.requireIssue(data.linkedIssueId);
    }

    const now = this.nextDate();
    const entry: AppCustomerHistoryEntryRecord = {
      id: this.nextId("history"),
      customerProfileId: data.customerProfileId,
      type: data.type,
      occurredAt: data.occurredAt,
      title: data.title,
      notes: data.notes,
      linkedIssueId: data.linkedIssueId,
      createdById: data.createdById ?? null,
      createdAt: now,
      updatedAt: now,
    };

    this.customerHistoryEntries.set(entry.id, entry);
    return entry;
  }

  async listCustomerHistoryTimeline(
    customerProfileId: string,
  ): Promise<AppCustomerHistoryEntryRecord[]> {
    this.requireCustomerProfile(customerProfileId);
    return [...this.customerHistoryEntries.values()]
      .filter((entry) => entry.customerProfileId === customerProfileId)
      .sort(
        (a, b) =>
          b.occurredAt.getTime() - a.occurredAt.getTime() ||
          b.createdAt.getTime() - a.createdAt.getTime(),
      );
  }

  async createActivityEvent(data: CreateActivityData): Promise<ActivityEventRecord> {
    const event: ActivityEventRecord = {
      id: this.nextId("event"),
      issueId: data.issueId ?? null,
      actorId: data.actorId ?? null,
      type: data.type,
      summary: data.summary,
      createdAt: this.nextDate(),
    };

    this.activityEvents.set(event.id, event);
    return event;
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const issues = [...this.issues.values()];
    const tasks = [...this.tasks.values()];

    return {
      newIssues: issues.filter((issue) => issue.status === "new").length,
      unownedIssues: issues.filter((issue) => !issue.ownerId).length,
      customerWaiting: issues.filter((issue) => issue.customerWaiting).length,
      highPriority: issues.filter((issue) =>
        issue.priority === "high" || issue.priority === "urgent",
      ).length,
      nextWeekTasks: tasks.filter((task) => task.bucket === "next_week").length,
      staleIssues: 0,
    };
  }

  async requestIssueAiSuggestion(id: string): Promise<AppIssueRecord> {
    const issue = this.requireIssue(id);
    const now = this.nextDate();
    const updated: AppIssueRecord = {
      ...issue,
      aiSuggestionStatus: "requested",
      aiSuggestionRequestCount: issue.aiSuggestionRequestCount + 1,
      aiSuggestionRequestedAt: now,
      aiSuggestionProcessingAt: null,
      aiSuggestionReadyAt: null,
      aiSuggestionError: null,
      updatedAt: now,
    };
    this.issues.set(id, updated);
    return updated;
  }

  async setIssueAiSuggestionProcessing(id: string): Promise<AppIssueRecord> {
    const issue = this.requireIssue(id);
    const now = this.nextDate();
    const updated: AppIssueRecord = {
      ...issue,
      aiSuggestionStatus: "processing",
      aiSuggestionProcessingAt: now,
      aiSuggestionError: null,
      updatedAt: now,
    };
    this.issues.set(id, updated);
    return updated;
  }

  async setIssueAiSuggestionReady(id: string, suggestion: string): Promise<AppIssueRecord> {
    const issue = this.requireIssue(id);
    const now = this.nextDate();
    const updated: AppIssueRecord = {
      ...issue,
      aiSuggestionStatus: "ready",
      aiSuggestionReadyAt: now,
      aiSuggestionText: suggestion,
      aiSuggestionError: null,
      updatedAt: now,
    };
    this.issues.set(id, updated);
    return updated;
  }

  async setIssueAiSuggestionFailed(id: string, error: string): Promise<AppIssueRecord> {
    const issue = this.requireIssue(id);
    const now = this.nextDate();
    const updated: AppIssueRecord = {
      ...issue,
      aiSuggestionStatus: "failed",
      aiSuggestionError: error,
      updatedAt: now,
    };
    this.issues.set(id, updated);
    return updated;
  }

  private requireIssue(id: string): AppIssueRecord {
    const issue = this.issues.get(id);
    if (!issue) throw new Error(`Issue ${id} not found.`);
    return issue;
  }

  private requireNote(id: string): AppNoteRecord {
    const note = this.notes.get(id);
    if (!note) throw new Error(`Note ${id} not found.`);
    return note;
  }

  private requireTask(id: string): AppTaskRecord {
    const task = this.tasks.get(id);
    if (!task) throw new Error(`Task ${id} not found.`);
    return task;
  }

  private requireCustomerProfile(id: string): AppCustomerProfileRecord {
    const profile = this.customerProfiles.get(id);
    if (!profile) throw new Error(`Customer profile ${id} not found.`);
    return profile;
  }

  private withCustomerHistorySummary(
    profile: AppCustomerProfileRecord,
  ): AppCustomerProfileRecord {
    const entries = [...this.customerHistoryEntries.values()].filter(
      (entry) => entry.customerProfileId === profile.id,
    );
    const recentActivityAt =
      entries.length > 0
        ? entries.reduce(
            (latest, entry) =>
              entry.occurredAt.getTime() > latest.getTime()
                ? entry.occurredAt
                : latest,
            entries[0].occurredAt,
          )
        : null;

    return {
      ...profile,
      recentActivityAt,
      historyEntryCount: entries.length,
    };
  }

  private nextId(prefix: string): string {
    this.sequence += 1;
    return `${prefix}-${this.sequence}`;
  }

  private nextDate(): Date {
    this.sequence += 1;
    return new Date(Date.UTC(2026, 4, 8, 12, 0, this.sequence));
  }
}

const repo = new MemoryTrackerRepository();

const workflowAdapter: WorkflowAdapter = {
  name: "app-services-memory-repository",
  reset() {
    repo.reset();
  },
  async createIssue(input: IssueCreateInput): Promise<IssueRecord> {
    const actorId = input.createdBy ?? DEFAULT_ACTOR_ID;
    const issue = await createIssueWorkflow(
      repo,
      {
        discordUrl: input.discordUrl,
        title: input.title,
        summary: input.summary,
        rawDiscordText: input.discordText,
        discordChannelName: input.discordChannelName,
        discordAuthorName: input.discordAuthorName,
        customerName: input.customerName,
        reportedAt: input.reportedAt ? new Date(input.reportedAt) : undefined,
        status: input.status,
        priority: input.priority,
        ownerId: input.ownerId,
        productArea: input.productArea,
        nextAction: input.nextAction,
        customerWaiting: input.customerWaiting,
      },
      actorId,
    );

    return toIssueContract(issue);
  },
  async updateIssue(id: string, input: IssueUpdateInput): Promise<IssueRecord> {
    const issue = await updateIssueWorkflow(
      repo,
      id,
      {
        ...input,
        rawDiscordText: input.discordText,
        logWindowStart: input.logWindowStart ? new Date(input.logWindowStart) : undefined,
        logWindowEnd: input.logWindowEnd ? new Date(input.logWindowEnd) : undefined,
      },
      DEFAULT_ACTOR_ID,
    );
    return toIssueContract(issue);
  },
  async deleteIssue(id: string, confirmation = "DELETE"): Promise<void> {
    await deleteIssueWorkflow(repo, id, confirmation);
  },
  async getIssue(id: string): Promise<IssueRecord | null> {
    const issue = await repo.getIssue(id);
    return issue ? toIssueContract(issue) : null;
  },
  async listIssues(query: IssueListQuery = {}): Promise<IssueRecord[]> {
    const issues = await repo.listIssues(toIssueFilters(query));
    return issues.map(toIssueContract);
  },
  async requestIssueAiSuggestion(issueId: string): Promise<IssueRecord> {
    const issue = await requestIssueAiSuggestionWorkflow(repo, issueId, DEFAULT_ACTOR_ID);
    return toIssueContract(issue);
  },
  async claimNextIssueAiSuggestion() {
    const claim = await claimNextIssueAiSuggestionWorkflow(repo);
    return claim
      ? {
          issue: toIssueContract(claim.issue),
          kbFoundation: claim.kbFoundation,
        }
      : null;
  },
  async completeIssueAiSuggestion(
    issueId: string,
    suggestionText: string,
  ): Promise<IssueRecord> {
    const issue = await completeIssueAiSuggestionWorkflow(repo, issueId, suggestionText);
    return toIssueContract(issue);
  },
  async processNextIssueAiSuggestion(): Promise<IssueRecord | null> {
    const claim = await claimNextIssueAiSuggestionWorkflow(repo);
    return claim ? toIssueContract(claim.issue) : null;
  },
  async classifyIssueTriage(issueId: string) {
    const result = await applyIssueTriageWorkflow(repo, issueId, DEFAULT_ACTOR_ID);
    return {
      issue: toIssueContract(result.issue),
      lane: result.classification.lane,
      requestedAiSuggestion: result.requestedAiSuggestion,
    };
  },
  async setIssueTriageLane(
    issueId: string,
    lane: IssueTriageLane,
  ): Promise<IssueRecord> {
    const issue = await setIssueTriageLaneWorkflow(repo, issueId, lane, DEFAULT_ACTOR_ID);
    return toIssueContract(issue);
  },
  async requestIssueEvidence(
    issueId: string,
    kind: IssueEvidenceKind,
  ): Promise<IssueRecord> {
    const issue = await requestIssueEvidenceWorkflow(
      repo,
      issueId,
      kind as AppIssueEvidenceKind,
      DEFAULT_ACTOR_ID,
    );
    return toIssueContract(issue);
  },
  async claimNextIssueEvidence() {
    const claim = await claimNextIssueEvidenceWorkflow(repo);
    return claim
      ? {
          issue: toIssueContract(claim.issue),
          evidenceKind: claim.evidenceKind,
        }
      : null;
  },
  async completeIssueEvidence(
    issueId: string,
    evidenceSummary: string,
    evidenceSources?: unknown,
  ): Promise<IssueRecord> {
    const issue = await completeIssueEvidenceWorkflow(repo, issueId, {
      evidenceSummary,
      evidenceSources,
    });
    return toIssueContract(issue);
  },
  async createNote(input: NoteCreateInput): Promise<NoteRecord> {
    const note = await createNoteWorkflow(
      repo,
      {
        body: input.body,
        issueId: input.issueId,
      },
      input.createdBy ?? DEFAULT_ACTOR_ID,
    );

    return toNoteContract(note);
  },
  async getNote(id: string): Promise<NoteRecord | null> {
    const note = await repo.getNote(id);
    return note ? toNoteContract(note) : null;
  },
  async promoteNoteToTask(
    noteId: string,
    input: PromoteNoteInput,
  ): Promise<PromoteNoteResult> {
    const task = await promoteNoteToTaskWorkflow(
      repo,
      {
        noteId,
        title: input.title,
        bucket: input.bucket,
        ownerId: input.ownerId,
        targetWeek: input.targetWeek,
      },
      input.createdBy ?? DEFAULT_ACTOR_ID,
    );
    const note = await repo.getNote(noteId);

    if (!note) {
      throw new Error(`Promoted note ${noteId} disappeared.`);
    }

    return {
      note: toNoteContract(note),
      task: toTaskContract(task),
    };
  },
  async getTask(id: string): Promise<TaskRecord | null> {
    const task = await repo.getTask(id);
    return task ? toTaskContract(task) : null;
  },
  async updateTask(id: string, input: TaskUpdateInput): Promise<TaskRecord> {
    const task = await updateTaskWorkflow(repo, id, input, DEFAULT_ACTOR_ID);
    return toTaskContract(task);
  },
  async upsertCustomerProfile(
    input: CustomerProfileUpsertInput,
  ): Promise<CustomerProfileRecord> {
    const profile = await upsertCustomerProfileWorkflow(repo, input);
    return toCustomerProfileContract(profile);
  },
  async listCustomerProfiles(): Promise<CustomerProfileRecord[]> {
    const profiles = await repo.listCustomerProfiles();
    return profiles.map(toCustomerProfileContract);
  },
  async createCustomerHistoryEntry(
    input: CustomerHistoryEntryCreateInput,
  ): Promise<CustomerHistoryEntryRecord> {
    const entry = await createCustomerHistoryEntryWorkflow(
      repo,
      {
        customerProfileId: input.customerProfileId,
        type: input.type,
        occurredAt: input.occurredAt,
        title: input.title,
        notes: input.notes,
        linkedIssueId: input.linkedIssueId,
      },
      input.createdBy ?? DEFAULT_ACTOR_ID,
    );
    return toCustomerHistoryEntryContract(entry);
  },
  async listCustomerHistoryTimeline(
    customerProfileId: string,
  ): Promise<CustomerHistoryEntryRecord[]> {
    const entries = await repo.listCustomerHistoryTimeline(customerProfileId);
    return entries.map(toCustomerHistoryEntryContract);
  },
};

export default workflowAdapter;

function toIssueFilters(query: IssueListQuery): IssueFilters {
  return {
    search: query.search,
    status: Array.isArray(query.status) ? query.status[0] : query.status,
    priority: Array.isArray(query.priority) ? query.priority[0] : query.priority,
    ownerId: query.ownerId === null ? "unowned" : query.ownerId,
    productArea: query.productArea,
    aiSuggestionStatus: query.aiSuggestionStatus,
    triageLane: query.triageLane,
    evidenceStatus: query.evidenceStatus,
    sortBy: query.sortBy,
    customerWaiting:
      query.customerWaiting === undefined
        ? undefined
        : query.customerWaiting
          ? "true"
          : "false",
  };
}

function toIssueContract(issue: AppIssueRecord): IssueRecord {
  return {
    id: issue.id,
    discordUrl: issue.discordUrl,
    discordText: issue.rawDiscordText ?? undefined,
    title: issue.title,
    summary: issue.summary,
    discordChannelName: issue.discordChannelName ?? undefined,
    discordAuthorName: issue.discordAuthorName ?? undefined,
    customerName: issue.customerName ?? undefined,
    reportedAt: issue.reportedAt.toISOString(),
    status: issue.status,
    priority: issue.priority,
    ownerId: issue.ownerId,
    productArea: issue.productArea ?? undefined,
    nextAction: issue.nextAction ?? undefined,
    aiSuggestionStatus: issue.aiSuggestionStatus,
    aiSuggestionRequestCount: issue.aiSuggestionRequestCount,
    aiSuggestionRequestedAt: issue.aiSuggestionRequestedAt?.toISOString(),
    aiSuggestionProcessingAt: issue.aiSuggestionProcessingAt?.toISOString(),
    aiSuggestionReadyAt: issue.aiSuggestionReadyAt?.toISOString(),
    aiSuggestionText: issue.aiSuggestionText,
    aiSuggestionError: issue.aiSuggestionError,
    triageLane: issue.triageLane,
    triageConfidence: issue.triageConfidence,
    triageReason: issue.triageReason,
    triageRequestedAt: issue.triageRequestedAt?.toISOString(),
    triageReviewedAt: issue.triageReviewedAt?.toISOString(),
    triageReviewedById: issue.triageReviewedById,
    customerUserId: issue.customerUserId,
    deviceId: issue.deviceId,
    logWindowStart: issue.logWindowStart?.toISOString(),
    logWindowEnd: issue.logWindowEnd?.toISOString(),
    timezone: issue.timezone,
    appVersion: issue.appVersion,
    firmwareVersion: issue.firmwareVersion,
    evidenceStatus: issue.evidenceStatus,
    evidenceKind: issue.evidenceKind,
    evidenceSummary: issue.evidenceSummary,
    evidenceSources: issue.evidenceSources,
    evidenceRequestedAt: issue.evidenceRequestedAt?.toISOString(),
    evidenceProcessingAt: issue.evidenceProcessingAt?.toISOString(),
    evidenceReadyAt: issue.evidenceReadyAt?.toISOString(),
    evidenceError: issue.evidenceError,
    customerWaiting: issue.customerWaiting,
    createdBy: issue.createdById,
    createdAt: issue.createdAt.toISOString(),
    updatedAt: issue.updatedAt.toISOString(),
  };
}

function toNoteContract(note: AppNoteRecord): NoteRecord {
  return {
    id: note.id,
    body: note.body,
    issueId: note.issueId,
    createdBy: note.createdById,
    promotedTaskId: note.promotedTaskId,
    createdAt: note.createdAt.toISOString(),
    updatedAt: note.updatedAt.toISOString(),
  };
}

function toTaskContract(task: AppTaskRecord): TaskRecord {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? undefined,
    issueId: task.issueId,
    sourceNoteId: task.sourceNoteId,
    ownerId: task.ownerId,
    bucket: task.bucket,
    status: task.status,
    targetWeek: task.targetWeek,
    createdBy: task.createdById,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

function toCustomerProfileContract(
  profile: AppCustomerProfileRecord,
): CustomerProfileRecord {
  return {
    id: profile.id,
    externalCustomerId: profile.externalCustomerId,
    displayName: profile.displayName,
    email: profile.email,
    discordUserId: profile.discordUserId,
    discordUsername: profile.discordUsername,
    notes: profile.notes,
    recentActivityAt: profile.recentActivityAt?.toISOString() ?? null,
    historyEntryCount: profile.historyEntryCount,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

function toCustomerHistoryEntryContract(
  entry: AppCustomerHistoryEntryRecord,
): CustomerHistoryEntryRecord {
  return {
    id: entry.id,
    customerProfileId: entry.customerProfileId,
    type: entry.type,
    occurredAt: entry.occurredAt.toISOString(),
    title: entry.title,
    notes: entry.notes,
    linkedIssueId: entry.linkedIssueId,
    createdBy: entry.createdById ?? undefined,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

function sortCustomerProfilesForHistory(
  a: AppCustomerProfileRecord,
  b: AppCustomerProfileRecord,
): number {
  const aRecent = a.recentActivityAt?.getTime() ?? 0;
  const bRecent = b.recentActivityAt?.getTime() ?? 0;
  if (aRecent !== bRecent) return bRecent - aRecent;
  return b.createdAt.getTime() - a.createdAt.getTime();
}
