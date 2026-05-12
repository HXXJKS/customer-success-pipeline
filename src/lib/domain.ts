export const issueStatuses = ["new", "triaging", "waiting", "planned", "resolved", "closed"] as const;
export type IssueStatus = (typeof issueStatuses)[number];

export const issueAiSuggestionStatuses = [
  "not_requested",
  "requested",
  "processing",
  "ready",
  "failed",
] as const;
export type IssueAiSuggestionStatus = (typeof issueAiSuggestionStatuses)[number];

export const issuePriorities = ["low", "medium", "high", "urgent"] as const;
export type IssuePriority = (typeof issuePriorities)[number];

export const taskBuckets = ["this_week", "next_week", "future", "watching"] as const;
export type TaskBucket = (typeof taskBuckets)[number];

export const taskStatuses = ["todo", "in_progress", "done", "deferred"] as const;
export type TaskStatus = (typeof taskStatuses)[number];

export const customerHistoryTypes = ["repair", "return", "replacement"] as const;
export type CustomerHistoryType = (typeof customerHistoryTypes)[number];

export const userRoles = ["admin", "member"] as const;
export type UserRole = (typeof userRoles)[number];

export const productAreaOptions = [
  "app",
  "device",
  "firmware",
  "support",
  "billing",
  "operations",
  "other",
] as const;

export type ProductArea = (typeof productAreaOptions)[number];

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  role: UserRole | string;
  createdAt: Date;
};

export type TagRecord = {
  id: string;
  name: string;
  color: string;
};

export type IssueRecord = {
  id: string;
  title: string;
  summary: string;
  discordUrl: string;
  rawDiscordText: string | null;
  discordChannelName: string | null;
  discordAuthorName: string | null;
  customerName: string | null;
  reportedAt: Date;
  status: IssueStatus;
  priority: IssuePriority;
  ownerId: string | null;
  productArea: string | null;
  nextAction: string | null;
  customerWaiting: boolean;
  aiSuggestionStatus: IssueAiSuggestionStatus;
  aiSuggestionRequestCount: number;
  aiSuggestionRequestedAt: Date | null;
  aiSuggestionProcessingAt: Date | null;
  aiSuggestionReadyAt: Date | null;
  aiSuggestionText: string | null;
  aiSuggestionError: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  owner?: UserRecord | null;
  createdBy?: UserRecord | null;
  tags?: TagRecord[];
  notes?: NoteRecord[];
  tasks?: TaskRecord[];
  activityEvents?: ActivityEventRecord[];
};

export type NoteRecord = {
  id: string;
  body: string;
  issueId: string | null;
  createdById: string;
  promotedTaskId: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: UserRecord | null;
  issue?: Pick<IssueRecord, "id" | "title"> | null;
  promotedTask?: Pick<TaskRecord, "id" | "title" | "bucket"> | null;
};

export type TaskRecord = {
  id: string;
  title: string;
  description: string | null;
  issueId: string | null;
  sourceNoteId: string | null;
  ownerId: string | null;
  bucket: TaskBucket;
  status: TaskStatus;
  targetWeek: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  owner?: UserRecord | null;
  issue?: Pick<IssueRecord, "id" | "title"> | null;
  sourceNote?: Pick<NoteRecord, "id" | "body"> | null;
};

export type CustomerProfileRecord = {
  id: string;
  externalCustomerId: string | null;
  displayName: string;
  email: string | null;
  discordUserId: string | null;
  discordUsername: string | null;
  notes: string | null;
  recentActivityAt?: Date | null;
  historyEntryCount?: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CustomerHistoryEntryRecord = {
  id: string;
  customerProfileId: string;
  type: CustomerHistoryType;
  occurredAt: Date;
  title: string;
  notes: string | null;
  linkedIssueId: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
  customerProfile?: CustomerProfileRecord | null;
  linkedIssue?: Pick<IssueRecord, "id" | "title"> | null;
  createdBy?: UserRecord | null;
};

export type ActivityEventRecord = {
  id: string;
  issueId: string | null;
  actorId: string | null;
  type: string;
  summary: string;
  createdAt: Date;
  actor?: UserRecord | null;
};

export type IssueFilters = {
  search?: string;
  status?: IssueStatus | "all";
  priority?: IssuePriority | "all";
  aiSuggestionStatus?: IssueAiSuggestionStatus | "all";
  ownerId?: string | "all" | "unowned";
  productArea?: string | "all";
  customerWaiting?: "all" | "true" | "false";
};

export type DashboardStats = {
  newIssues: number;
  unownedIssues: number;
  customerWaiting: number;
  highPriority: number;
  nextWeekTasks: number;
  staleIssues: number;
};

export const issueStatusLabels: Record<IssueStatus, string> = {
  new: "New",
  triaging: "Triaging",
  waiting: "Waiting",
  planned: "Planned",
  resolved: "Resolved",
  closed: "Closed",
};

export const issuePriorityLabels: Record<IssuePriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const taskBucketLabels: Record<TaskBucket, string> = {
  this_week: "This Week",
  next_week: "Next Week",
  future: "Future",
  watching: "Watching",
};

export const taskStatusLabels: Record<TaskStatus, string> = {
  todo: "Todo",
  in_progress: "In Progress",
  done: "Done",
  deferred: "Deferred",
};

export const customerHistoryTypeLabels: Record<CustomerHistoryType, string> = {
  repair: "Repair",
  return: "Return",
  replacement: "Replacement",
};

export const priorityRank: Record<IssuePriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};
