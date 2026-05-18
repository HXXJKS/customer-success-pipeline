import type {
  ActivityEventRecord,
  CustomerHistoryEntryRecord,
  CustomerProfileRecord,
  DashboardStats,
  IssueFilters,
  IssueAiSuggestionStatus,
  IssueRecord,
  NoteRecord,
  TagRecord,
  TaskRecord,
  UserRecord,
} from "@/lib/domain";
import type {
  NormalizedCreateCustomerHistoryEntryInput,
  NormalizedCustomerProfileUpsertInput,
  CreateIssueInput,
  CreateNoteInput,
  CreateTaskInput,
  UpdateIssueInput,
  UpdateTaskInput,
} from "@/lib/validation";

export type CreateIssueData = CreateIssueInput & {
  title: string;
  summary: string;
  status: IssueRecord["status"];
  priority: IssueRecord["priority"];
  customerWaiting: boolean;
  createdById: string;
};

export type CreateNoteData = Required<CreateNoteInput> & {
  createdById: string;
};

export type CreateTaskData = Required<CreateTaskInput> & {
  createdById: string;
};

export type CreateActivityData = {
  issueId?: string | null;
  actorId?: string | null;
  type: string;
  summary: string;
};

export type CreateUserData = {
  name: string;
  email: string;
  role: string;
  passwordHash?: string | null;
};

export type UpsertCustomerProfileData = NormalizedCustomerProfileUpsertInput;

export type CreateCustomerHistoryEntryData = NormalizedCreateCustomerHistoryEntryInput & {
  createdById?: string | null;
};

export interface TrackerRepository {
  listUsers(): Promise<UserRecord[]>;
  getUserById(id: string): Promise<UserRecord | null>;
  getUserWithPasswordByEmail(email: string): Promise<(UserRecord & { passwordHash: string | null }) | null>;
  createUser(data: CreateUserData): Promise<UserRecord>;
  listTags(): Promise<TagRecord[]>;
  createIssue(data: CreateIssueData): Promise<IssueRecord>;
  updateIssue(id: string, data: UpdateIssueInput): Promise<IssueRecord>;
  deleteIssue(id: string): Promise<void>;
  getIssue(id: string): Promise<IssueRecord | null>;
  listIssues(filters?: IssueFilters): Promise<IssueRecord[]>;
  getNextIssueByAiSuggestionStatus(status: IssueAiSuggestionStatus): Promise<IssueRecord | null>;
  createNote(data: CreateNoteData): Promise<NoteRecord>;
  updateNote(id: string, data: Partial<Pick<NoteRecord, "promotedTaskId">>): Promise<NoteRecord>;
  getNote(id: string): Promise<NoteRecord | null>;
  listNotes(kind?: "all" | "standalone" | "linked"): Promise<NoteRecord[]>;
  createTask(data: CreateTaskData): Promise<TaskRecord>;
  updateTask(id: string, data: UpdateTaskInput): Promise<TaskRecord>;
  getTask(id: string): Promise<TaskRecord | null>;
  listTasks(): Promise<TaskRecord[]>;
  upsertCustomerProfile(data: UpsertCustomerProfileData): Promise<CustomerProfileRecord>;
  getCustomerProfile(id: string): Promise<CustomerProfileRecord | null>;
  listCustomerProfiles(): Promise<CustomerProfileRecord[]>;
  createCustomerHistoryEntry(data: CreateCustomerHistoryEntryData): Promise<CustomerHistoryEntryRecord>;
  listCustomerHistoryTimeline(customerProfileId: string): Promise<CustomerHistoryEntryRecord[]>;
  createActivityEvent(data: CreateActivityData): Promise<ActivityEventRecord>;
  getDashboardStats(): Promise<DashboardStats>;
  requestIssueAiSuggestion(id: string): Promise<IssueRecord>;
  setIssueAiSuggestionProcessing(id: string): Promise<IssueRecord>;
  setIssueAiSuggestionReady(id: string, suggestion: string): Promise<IssueRecord>;
  setIssueAiSuggestionFailed(id: string, error: string): Promise<IssueRecord>;
}
