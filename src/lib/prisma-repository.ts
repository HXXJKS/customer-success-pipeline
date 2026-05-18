import type { CustomerProfile, Prisma, Tag, User } from "@prisma/client";
import {
  customerHistoryTypes,
  issueEvidenceKinds,
  issueEvidenceStatuses,
  issueAiSuggestionStatuses,
  issuePriorities,
  issueStatuses,
  issueTriageLanes,
  taskBuckets,
  taskStatuses,
  type ActivityEventRecord,
  type CustomerHistoryEntryRecord,
  type CustomerHistoryType,
  type CustomerProfileRecord,
  type DashboardStats,
  type IssueFilters,
  type IssueEvidenceKind,
  type IssueEvidenceStatus,
  type IssuePriority,
  type IssueRecord,
  type IssueAiSuggestionStatus,
  type IssueStatus,
  type IssueTriageLane,
  type NoteRecord,
  type TagRecord,
  type TaskBucket,
  type TaskRecord,
  type TaskStatus,
  type UserRecord,
} from "@/lib/domain";
import { prisma } from "@/lib/db";
import type {
  CreateActivityData,
  CreateIssueData,
  CreateNoteData,
  CreateTaskData,
  CreateUserData,
  TrackerRepository,
} from "@/lib/repository";
import { filterAndSortIssues } from "@/lib/services";
import type { UpdateIssueInput, UpdateTaskInput } from "@/lib/validation";

const noteInclude = {
  createdBy: true,
  issue: { select: { id: true, title: true } },
  promotedTask: { select: { id: true, title: true, bucket: true } },
} satisfies Prisma.NoteInclude;

const taskInclude = {
  owner: true,
  issue: { select: { id: true, title: true } },
  sourceNote: { select: { id: true, body: true } },
} satisfies Prisma.TaskInclude;

const issueInclude = {
  owner: true,
  createdBy: true,
  issueTags: { include: { tag: true } },
  notes: { include: noteInclude, orderBy: { createdAt: "desc" as const } },
  tasks: { include: taskInclude, orderBy: { createdAt: "desc" as const } },
  activityEvents: {
    include: { actor: true },
    orderBy: { createdAt: "desc" as const },
  },
} satisfies Prisma.IssueInclude;

const activityInclude = {
  actor: true,
} satisfies Prisma.ActivityEventInclude;

const customerProfileSummaryInclude = {
  serviceHistoryEntries: {
    select: { occurredAt: true },
    orderBy: { occurredAt: "desc" as const },
    take: 1,
  },
  _count: { select: { serviceHistoryEntries: true } },
} satisfies Prisma.CustomerProfileInclude;

const customerHistoryEntryInclude = {
  customerProfile: true,
  linkedIssue: { select: { id: true, title: true } },
  createdBy: true,
} satisfies Prisma.ServiceHistoryEntryInclude;

type PrismaIssue = Prisma.IssueGetPayload<{ include: typeof issueInclude }>;
type PrismaNote = Prisma.NoteGetPayload<{ include: typeof noteInclude }>;
type PrismaTask = Prisma.TaskGetPayload<{ include: typeof taskInclude }>;
type PrismaActivity = Prisma.ActivityEventGetPayload<{ include: typeof activityInclude }>;
type PrismaCustomerProfileSummary = Prisma.CustomerProfileGetPayload<{ include: typeof customerProfileSummaryInclude }>;
type PrismaCustomerHistoryEntry = Prisma.ServiceHistoryEntryGetPayload<{ include: typeof customerHistoryEntryInclude }>;

export function getRepository(): TrackerRepository {
  return prismaRepository;
}

export const prismaRepository: TrackerRepository = {
  async listUsers() {
    const users = await prisma.user.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }] });
    return users.map(mapUser);
  },

  async getUserById(id) {
    const user = await prisma.user.findUnique({ where: { id } });
    return user ? mapUser(user) : null;
  },

  async getUserWithPasswordByEmail(email) {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    return user ? { ...mapUser(user), passwordHash: user.passwordHash } : null;
  },

  async createUser(data: CreateUserData) {
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email.toLowerCase(),
        role: data.role,
        passwordHash: data.passwordHash,
      },
    });
    return mapUser(user);
  },

  async listTags() {
    const tags = await prisma.tag.findMany({ orderBy: { name: "asc" } });
    return tags.map(mapTag);
  },

  async createIssue(data: CreateIssueData) {
    const issue = await prisma.issue.create({
      data: {
        title: data.title,
        summary: data.summary,
        discordUrl: data.discordUrl,
        rawDiscordText: data.rawDiscordText,
        discordChannelName: data.discordChannelName,
        discordAuthorName: data.discordAuthorName,
        customerName: data.customerName,
        reportedAt: data.reportedAt,
        status: data.status,
        priority: data.priority,
        ownerId: data.ownerId,
        productArea: data.productArea,
        nextAction: data.nextAction,
        customerWaiting: data.customerWaiting,
        createdById: data.createdById,
      },
      include: issueInclude,
    });
    return mapIssue(issue);
  },

  async updateIssue(id: string, data: UpdateIssueInput) {
    const { evidenceSources, ...issueData } = data;
    const prismaData: Prisma.IssueUpdateInput = { ...issueData };
    if (evidenceSources !== undefined) {
      prismaData.evidenceSources = evidenceSources as Prisma.InputJsonValue;
    }

    const issue = await prisma.issue.update({
      where: { id },
      data: prismaData,
      include: issueInclude,
    });
    return mapIssue(issue);
  },

  async deleteIssue(id: string) {
    await prisma.issue.delete({ where: { id } });
  },

  async getIssue(id: string) {
    const issue = await prisma.issue.findUnique({ where: { id }, include: issueInclude });
    return issue ? mapIssue(issue) : null;
  },

  async listIssues(filters: IssueFilters = {}) {
    const issues = await prisma.issue.findMany({ include: issueInclude });
    return filterAndSortIssues(issues.map(mapIssue), filters);
  },

  async getNextIssueByAiSuggestionStatus(status: IssueAiSuggestionStatus) {
    const issue = await prisma.issue.findFirst({
      where: { aiSuggestionStatus: status },
      orderBy: [
        { aiSuggestionRequestedAt: "asc" },
        { createdAt: "asc" },
      ],
      include: issueInclude,
    });

    return issue ? mapIssue(issue) : null;
  },

  async createNote(data: CreateNoteData) {
    const note = await prisma.note.create({
      data: {
        body: data.body,
        issueId: data.issueId,
        createdById: data.createdById,
      },
      include: noteInclude,
    });
    return mapNote(note);
  },

  async updateNote(id, data) {
    const note = await prisma.note.update({
      where: { id },
      data,
      include: noteInclude,
    });
    return mapNote(note);
  },

  async getNote(id) {
    const note = await prisma.note.findUnique({ where: { id }, include: noteInclude });
    return note ? mapNote(note) : null;
  },

  async listNotes(kind = "all") {
    const where =
      kind === "standalone"
        ? { issueId: null }
        : kind === "linked"
          ? { issueId: { not: null } }
          : undefined;
    const notes = await prisma.note.findMany({
      where,
      include: noteInclude,
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return notes.map(mapNote);
  },

  async createTask(data: CreateTaskData) {
    const task = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        issueId: data.issueId,
        sourceNoteId: data.sourceNoteId,
        ownerId: data.ownerId,
        bucket: data.bucket,
        status: data.status,
        targetWeek: data.targetWeek,
        createdById: data.createdById,
      },
      include: taskInclude,
    });
    return mapTask(task);
  },

  async updateTask(id: string, data: UpdateTaskInput) {
    const task = await prisma.task.update({
      where: { id },
      data,
      include: taskInclude,
    });
    return mapTask(task);
  },

  async getTask(id) {
    const task = await prisma.task.findUnique({ where: { id }, include: taskInclude });
    return task ? mapTask(task) : null;
  },

  async listTasks() {
    const tasks = await prisma.task.findMany({
      include: taskInclude,
      orderBy: [{ bucket: "asc" }, { createdAt: "desc" }],
    });
    return tasks.map(mapTask);
  },

  async upsertCustomerProfile(data) {
    const profile = data.externalCustomerId
      ? await prisma.customerProfile.upsert({
          where: { externalCustomerId: data.externalCustomerId },
          update: {
            displayName: data.displayName,
            email: data.email,
            discordUserId: data.discordUserId,
            discordUsername: data.discordUsername,
            notes: data.notes,
          },
          create: data,
          include: customerProfileSummaryInclude,
        })
      : await prisma.customerProfile.create({
          data,
          include: customerProfileSummaryInclude,
        });

    return mapCustomerProfile(profile);
  },

  async getCustomerProfile(id) {
    const profile = await prisma.customerProfile.findUnique({
      where: { id },
      include: customerProfileSummaryInclude,
    });
    return profile ? mapCustomerProfile(profile) : null;
  },

  async listCustomerProfiles() {
    const profiles = await prisma.customerProfile.findMany({
      include: customerProfileSummaryInclude,
      orderBy: { createdAt: "desc" },
    });
    return profiles.map(mapCustomerProfile).sort(sortCustomerProfiles);
  },

  async createCustomerHistoryEntry(data) {
    const entry = await prisma.serviceHistoryEntry.create({
      data: {
        customerProfileId: data.customerProfileId,
        type: data.type,
        occurredAt: data.occurredAt,
        title: data.title,
        notes: data.notes,
        linkedIssueId: data.linkedIssueId,
        createdById: data.createdById,
      },
      include: customerHistoryEntryInclude,
    });
    return mapCustomerHistoryEntry(entry);
  },

  async listCustomerHistoryTimeline(customerProfileId) {
    const entries = await prisma.serviceHistoryEntry.findMany({
      where: { customerProfileId },
      include: customerHistoryEntryInclude,
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
    });
    return entries.map(mapCustomerHistoryEntry);
  },

  async createActivityEvent(data: CreateActivityData) {
    const event = await prisma.activityEvent.create({
      data: {
        issueId: data.issueId,
        actorId: data.actorId,
        type: data.type,
        summary: data.summary,
      },
      include: activityInclude,
    });
    return mapActivity(event);
  },

  async getDashboardStats(): Promise<DashboardStats> {
    const [issues, nextWeekTasks] = await Promise.all([
      prisma.issue.findMany({ select: { status: true, ownerId: true, customerWaiting: true, priority: true, updatedAt: true } }),
      prisma.task.count({ where: { bucket: "next_week", status: { not: "done" } } }),
    ]);
    const staleCutoff = Date.now() - 1000 * 60 * 60 * 24 * 4;

    return {
      newIssues: issues.filter((issue) => issue.status === "new").length,
      unownedIssues: issues.filter((issue) => !issue.ownerId && issue.status !== "closed").length,
      customerWaiting: issues.filter((issue) => issue.customerWaiting && issue.status !== "closed").length,
      highPriority: issues.filter((issue) => ["high", "urgent"].includes(issue.priority) && issue.status !== "closed").length,
      nextWeekTasks,
      staleIssues: issues.filter(
        (issue) => !["resolved", "closed"].includes(issue.status) && issue.updatedAt.getTime() < staleCutoff,
      ).length,
    };
  },

  async requestIssueAiSuggestion(id: string) {
    const issue = await prisma.issue.update({
      where: { id },
      data: {
        aiSuggestionStatus: "requested",
        aiSuggestionRequestCount: { increment: 1 },
        aiSuggestionRequestedAt: new Date(),
        aiSuggestionProcessingAt: null,
        aiSuggestionReadyAt: null,
        aiSuggestionError: null,
      },
      include: issueInclude,
    });

    return mapIssue(issue);
  },

  async setIssueAiSuggestionProcessing(id: string) {
    const issue = await prisma.issue.update({
      where: { id },
      data: {
        aiSuggestionStatus: "processing",
        aiSuggestionProcessingAt: new Date(),
        aiSuggestionError: null,
      },
      include: issueInclude,
    });

    return mapIssue(issue);
  },

  async setIssueAiSuggestionReady(id: string, suggestion: string) {
    const issue = await prisma.issue.update({
      where: { id },
      data: {
        aiSuggestionStatus: "ready",
        aiSuggestionReadyAt: new Date(),
        aiSuggestionText: suggestion,
        aiSuggestionError: null,
      },
      include: issueInclude,
    });

    return mapIssue(issue);
  },

  async setIssueAiSuggestionFailed(id: string, error: string) {
    const issue = await prisma.issue.update({
      where: { id },
      data: {
        aiSuggestionStatus: "failed",
        aiSuggestionError: error,
      },
      include: issueInclude,
    });

    return mapIssue(issue);
  },
};

function mapUser(user: User): UserRecord {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function mapTag(tag: Tag): TagRecord {
  return {
    id: tag.id,
    name: tag.name,
    color: tag.color,
  };
}

function mapIssue(issue: PrismaIssue): IssueRecord {
  return {
    id: issue.id,
    title: issue.title,
    summary: issue.summary,
    discordUrl: issue.discordUrl,
    rawDiscordText: issue.rawDiscordText,
    discordChannelName: issue.discordChannelName,
    discordAuthorName: issue.discordAuthorName,
    customerName: issue.customerName,
    reportedAt: issue.reportedAt,
    status: coerceIssueStatus(issue.status),
    priority: coerceIssuePriority(issue.priority),
    ownerId: issue.ownerId,
    productArea: issue.productArea,
    nextAction: issue.nextAction,
    customerWaiting: issue.customerWaiting,
    createdById: issue.createdById,
    createdAt: issue.createdAt,
    updatedAt: issue.updatedAt,
    owner: issue.owner ? mapUser(issue.owner) : null,
    createdBy: issue.createdBy ? mapUser(issue.createdBy) : null,
    aiSuggestionStatus: coerceIssueAiSuggestionStatus(issue.aiSuggestionStatus),
    aiSuggestionRequestCount: issue.aiSuggestionRequestCount,
    aiSuggestionRequestedAt: issue.aiSuggestionRequestedAt,
    aiSuggestionProcessingAt: issue.aiSuggestionProcessingAt,
    aiSuggestionReadyAt: issue.aiSuggestionReadyAt,
    aiSuggestionText: issue.aiSuggestionText,
    aiSuggestionError: issue.aiSuggestionError,
    triageLane: coerceIssueTriageLane(issue.triageLane),
    triageConfidence: issue.triageConfidence,
    triageReason: issue.triageReason,
    triageRequestedAt: issue.triageRequestedAt,
    triageReviewedAt: issue.triageReviewedAt,
    triageReviewedById: issue.triageReviewedById,
    customerUserId: issue.customerUserId,
    deviceId: issue.deviceId,
    logWindowStart: issue.logWindowStart,
    logWindowEnd: issue.logWindowEnd,
    timezone: issue.timezone,
    appVersion: issue.appVersion,
    firmwareVersion: issue.firmwareVersion,
    evidenceStatus: coerceIssueEvidenceStatus(issue.evidenceStatus),
    evidenceKind: coerceIssueEvidenceKind(issue.evidenceKind),
    evidenceSummary: issue.evidenceSummary,
    evidenceSources: issue.evidenceSources,
    evidenceRequestedAt: issue.evidenceRequestedAt,
    evidenceProcessingAt: issue.evidenceProcessingAt,
    evidenceReadyAt: issue.evidenceReadyAt,
    evidenceError: issue.evidenceError,
    tags: issue.issueTags?.map((issueTag) => mapTag(issueTag.tag)) ?? [],
    notes: issue.notes?.map(mapNote) ?? [],
    tasks: issue.tasks?.map(mapTask) ?? [],
    activityEvents: issue.activityEvents?.map(mapActivity) ?? [],
  };
}

function mapNote(note: PrismaNote): NoteRecord {
  return {
    id: note.id,
    body: note.body,
    issueId: note.issueId,
    createdById: note.createdById,
    promotedTaskId: note.promotedTaskId,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    createdBy: note.createdBy ? mapUser(note.createdBy) : null,
    issue: note.issue,
    promotedTask: note.promotedTask
      ? {
          id: note.promotedTask.id,
          title: note.promotedTask.title,
          bucket: coerceTaskBucket(note.promotedTask.bucket),
        }
      : null,
  };
}

function mapTask(task: PrismaTask): TaskRecord {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    issueId: task.issueId,
    sourceNoteId: task.sourceNoteId,
    ownerId: task.ownerId,
    bucket: coerceTaskBucket(task.bucket),
    status: coerceTaskStatus(task.status),
    targetWeek: task.targetWeek,
    createdById: task.createdById,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    owner: task.owner ? mapUser(task.owner) : null,
    issue: task.issue,
    sourceNote: task.sourceNote,
  };
}

function mapCustomerProfile(profile: PrismaCustomerProfileSummary): CustomerProfileRecord {
  return {
    id: profile.id,
    externalCustomerId: profile.externalCustomerId,
    displayName: profile.displayName,
    email: profile.email,
    discordUserId: profile.discordUserId,
    discordUsername: profile.discordUsername,
    notes: profile.notes,
    recentActivityAt: profile.serviceHistoryEntries[0]?.occurredAt ?? null,
    historyEntryCount: profile._count.serviceHistoryEntries,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

function mapCustomerProfileBase(profile: CustomerProfile): CustomerProfileRecord {
  return {
    id: profile.id,
    externalCustomerId: profile.externalCustomerId,
    displayName: profile.displayName,
    email: profile.email,
    discordUserId: profile.discordUserId,
    discordUsername: profile.discordUsername,
    notes: profile.notes,
    recentActivityAt: null,
    historyEntryCount: 0,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

function mapCustomerHistoryEntry(entry: PrismaCustomerHistoryEntry): CustomerHistoryEntryRecord {
  return {
    id: entry.id,
    customerProfileId: entry.customerProfileId,
    type: coerceCustomerHistoryType(entry.type),
    occurredAt: entry.occurredAt,
    title: entry.title,
    notes: entry.notes,
    linkedIssueId: entry.linkedIssueId,
    createdById: entry.createdById,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    customerProfile: entry.customerProfile ? mapCustomerProfileBase(entry.customerProfile) : null,
    linkedIssue: entry.linkedIssue,
    createdBy: entry.createdBy ? mapUser(entry.createdBy) : null,
  };
}

function mapActivity(event: PrismaActivity): ActivityEventRecord {
  return {
    id: event.id,
    issueId: event.issueId,
    actorId: event.actorId,
    type: event.type,
    summary: event.summary,
    createdAt: event.createdAt,
    actor: event.actor ? mapUser(event.actor) : null,
  };
}

function coerceIssueStatus(value: string): IssueStatus {
  return issueStatuses.includes(value as IssueStatus) ? (value as IssueStatus) : "new";
}

function coerceIssueAiSuggestionStatus(value: string): IssueAiSuggestionStatus {
  return issueAiSuggestionStatuses.includes(value as IssueAiSuggestionStatus)
    ? (value as IssueAiSuggestionStatus)
    : "not_requested";
}

function coerceIssueTriageLane(value: string): IssueTriageLane {
  return issueTriageLanes.includes(value as IssueTriageLane) ? (value as IssueTriageLane) : "unclassified";
}

function coerceIssueEvidenceStatus(value: string): IssueEvidenceStatus {
  return issueEvidenceStatuses.includes(value as IssueEvidenceStatus)
    ? (value as IssueEvidenceStatus)
    : "not_requested";
}

function coerceIssueEvidenceKind(value: string | null): IssueEvidenceKind | null {
  if (!value) return null;
  return issueEvidenceKinds.includes(value as IssueEvidenceKind) ? (value as IssueEvidenceKind) : null;
}

function coerceIssuePriority(value: string): IssuePriority {
  return issuePriorities.includes(value as IssuePriority) ? (value as IssuePriority) : "medium";
}

function coerceTaskBucket(value: string): TaskBucket {
  return taskBuckets.includes(value as TaskBucket) ? (value as TaskBucket) : "future";
}

function coerceTaskStatus(value: string): TaskStatus {
  return taskStatuses.includes(value as TaskStatus) ? (value as TaskStatus) : "todo";
}

function coerceCustomerHistoryType(value: string): CustomerHistoryType {
  return customerHistoryTypes.includes(value as CustomerHistoryType) ? (value as CustomerHistoryType) : "repair";
}

function sortCustomerProfiles(a: CustomerProfileRecord, b: CustomerProfileRecord): number {
  const aRecent = a.recentActivityAt?.getTime() ?? 0;
  const bRecent = b.recentActivityAt?.getTime() ?? 0;
  if (aRecent !== bRecent) return bRecent - aRecent;
  return b.createdAt.getTime() - a.createdAt.getTime();
}
