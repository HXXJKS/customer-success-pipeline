"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireUser, signIn, signOut } from "@/lib/auth";
import type {
  CustomerHistoryType,
  IssueEvidenceKind,
  IssuePriority,
  IssueStatus,
  IssueTriageLane,
  TaskBucket,
  TaskStatus,
} from "@/lib/domain";
import { importStrictAiEvalCases, updateAiEvalCaseReview } from "@/lib/ai-evals";
import { getRepository } from "@/lib/prisma-repository";
import { importFirstKbSourceToDatabase } from "@/lib/kb-admin";
import { notionPreviewToCreateIssueInput, parseNotionPreviewForm } from "@/lib/notion-import";
import { hashPassword } from "@/lib/password";
import {
  applyIssueTriageWorkflow,
  requestIssueEvidenceWorkflow,
  setIssueTriageLaneWorkflow,
} from "@/lib/triage";
import {
  createCustomerHistoryEntryWorkflow,
  deleteIssueWorkflow,
  createIssueWorkflow,
  createNoteWorkflow,
  createTaskWorkflow,
  promoteNoteToTaskWorkflow,
  upsertCustomerProfileWorkflow,
  requestIssueAiSuggestionWorkflow,
  updateIssueWorkflow,
  updateTaskWorkflow,
} from "@/lib/services";
import {
  formBoolean,
  formOptionalDate,
  formOptionalText,
  formText,
  normalizeRole,
  requiredText,
  type UpdateIssueInput,
  type UpdateTaskInput,
} from "@/lib/validation";

export async function loginAction(formData: FormData) {
  const email = formText(formData, "email").toLowerCase();
  const password = formText(formData, "password");
  const user = await signIn(email, password);

  if (!user) {
    redirect("/login?error=invalid");
  }

  redirect("/");
}

export async function logoutAction() {
  await signOut();
  redirect("/login");
}

export async function createIssueAction(formData: FormData) {
  const user = await requireUser();
  const issue = await createIssueWorkflow(
    getRepository(),
    {
      discordUrl: formText(formData, "discordUrl"),
      rawDiscordText: formText(formData, "rawDiscordText"),
      title: formText(formData, "title"),
      summary: formText(formData, "summary"),
      discordChannelName: formText(formData, "discordChannelName"),
      discordAuthorName: formText(formData, "discordAuthorName"),
      customerName: formText(formData, "customerName"),
      productArea: formOptionalText(formData, "productArea"),
      priority: formText(formData, "priority") as IssuePriority,
      ownerId: formOptionalText(formData, "ownerId"),
      nextAction: formOptionalText(formData, "nextAction"),
      customerWaiting: formBoolean(formData, "customerWaiting"),
    },
    user.id,
  );

  revalidatePath("/issues");
  revalidatePath("/");
  redirect(`/issues/${issue.id}`);
}

export async function importNotionIssueAction(formData: FormData) {
  const user = await requireUser();
  const preview = parseNotionPreviewForm(formData);
  const issue = await createIssueWorkflow(
    getRepository(),
    notionPreviewToCreateIssueInput(preview),
    user.id,
  );

  revalidatePath("/issues");
  revalidatePath("/issues/import/notion");
  revalidatePath("/");
  redirect(`/issues/${issue.id}`);
}

export async function updateIssueAction(formData: FormData) {
  const user = await requireUser();
  const issueId = requiredText(formData.get("issueId"), "issueId");
  const returnTo = safeReturnTo(formOptionalText(formData, "returnTo"));
  const patch: UpdateIssueInput = {};

  if (formData.has("title")) patch.title = formText(formData, "title");
  if (formData.has("summary")) patch.summary = formText(formData, "summary");
  if (formData.has("rawDiscordText")) patch.rawDiscordText = formOptionalText(formData, "rawDiscordText");
  if (formData.has("status")) patch.status = formText(formData, "status") as IssueStatus;
  if (formData.has("priority")) patch.priority = formText(formData, "priority") as IssuePriority;
  if (formData.has("ownerId")) patch.ownerId = formOptionalText(formData, "ownerId");
  if (formData.has("productArea")) patch.productArea = formOptionalText(formData, "productArea");
  if (formData.has("nextAction")) patch.nextAction = formOptionalText(formData, "nextAction");
  if (formData.has("discordChannelName")) patch.discordChannelName = formOptionalText(formData, "discordChannelName");
  if (formData.has("discordAuthorName")) patch.discordAuthorName = formOptionalText(formData, "discordAuthorName");
  if (formData.has("customerName")) patch.customerName = formOptionalText(formData, "customerName");
  if (formData.has("customerUserId")) patch.customerUserId = formOptionalText(formData, "customerUserId");
  if (formData.has("deviceId")) patch.deviceId = formOptionalText(formData, "deviceId");
  if (formData.has("timezone")) patch.timezone = formOptionalText(formData, "timezone");
  if (formData.has("appVersion")) patch.appVersion = formOptionalText(formData, "appVersion");
  if (formData.has("firmwareVersion")) patch.firmwareVersion = formOptionalText(formData, "firmwareVersion");
  if (formData.has("logWindowStart")) patch.logWindowStart = formOptionalDate(formData, "logWindowStart");
  if (formData.has("logWindowEnd")) patch.logWindowEnd = formOptionalDate(formData, "logWindowEnd");
  if (formData.has("customerWaitingPresent")) patch.customerWaiting = formBoolean(formData, "customerWaiting");

  await updateIssueWorkflow(getRepository(), issueId, patch, user.id);

  revalidatePath("/");
  revalidatePath("/issues");
  revalidatePath(`/issues/${issueId}`);
  if (returnTo) redirect(returnTo);
}

export async function deleteIssueAction(formData: FormData) {
  await requireUser();
  const issueId = requiredText(formData.get("issueId"), "issueId");
  const confirmation = requiredText(formData.get("confirmDelete"), "confirmDelete");

  await deleteIssueWorkflow(getRepository(), issueId, confirmation);

  revalidatePath("/");
  revalidatePath("/issues");
  revalidatePath(`/issues/${issueId}`);
  redirect("/issues?deleted=true");
}

export async function createNoteAction(formData: FormData) {
  const user = await requireUser();
  const issueId = formOptionalText(formData, "issueId");

  await createNoteWorkflow(
    getRepository(),
    {
      body: formText(formData, "body"),
      issueId,
    },
    user.id,
  );

  revalidatePath("/notes");
  if (issueId) revalidatePath(`/issues/${issueId}`);
}

export async function promoteNoteAction(formData: FormData) {
  const user = await requireUser();
  await promoteNoteToTaskWorkflow(
    getRepository(),
    {
      noteId: requiredText(formData.get("noteId"), "noteId"),
      title: formText(formData, "title"),
      bucket: formText(formData, "bucket") as TaskBucket,
      ownerId: formOptionalText(formData, "ownerId"),
      targetWeek: formOptionalText(formData, "targetWeek"),
    },
    user.id,
  );

  revalidatePath("/notes");
  revalidatePath("/planning");
  revalidatePath("/");
}

export async function createTaskAction(formData: FormData) {
  const user = await requireUser();
  const issueId = formOptionalText(formData, "issueId");

  await createTaskWorkflow(
    getRepository(),
    {
      title: formText(formData, "title"),
      description: formOptionalText(formData, "description"),
      issueId,
      ownerId: formOptionalText(formData, "ownerId"),
      bucket: formText(formData, "bucket") as TaskBucket,
      status: "todo",
      targetWeek: formOptionalText(formData, "targetWeek"),
    },
    user.id,
  );

  revalidatePath("/planning");
  revalidatePath("/");
  if (issueId) revalidatePath(`/issues/${issueId}`);
}

export async function updateTaskAction(formData: FormData) {
  const user = await requireUser();
  const taskId = requiredText(formData.get("taskId"), "taskId");
  const patch: UpdateTaskInput = {};

  if (formData.has("title")) patch.title = formText(formData, "title");
  if (formData.has("description")) patch.description = formOptionalText(formData, "description");
  if (formData.has("ownerId")) patch.ownerId = formOptionalText(formData, "ownerId");
  if (formData.has("bucket")) patch.bucket = formText(formData, "bucket") as TaskBucket;
  if (formData.has("status")) patch.status = formText(formData, "status") as TaskStatus;
  if (formData.has("targetWeek")) patch.targetWeek = formOptionalText(formData, "targetWeek");

  await updateTaskWorkflow(getRepository(), taskId, patch, user.id);

  revalidatePath("/planning");
  revalidatePath("/");
}

export async function createMemberAction(formData: FormData) {
  await requireAdmin();
  const password = requiredText(formData.get("password"), "password");

  await getRepository().createUser({
    name: requiredText(formData.get("name"), "name"),
    email: requiredText(formData.get("email"), "email").toLowerCase(),
    role: normalizeRole(formText(formData, "role") || "member"),
    passwordHash: hashPassword(password),
  });

  revalidatePath("/settings");
}

export async function importNotionNewKbAction() {
  const user = await requireAdmin();
  await importFirstKbSourceToDatabase(user.id);

  revalidatePath("/settings");
}

export async function importStrictAiEvalCasesAction() {
  const user = await requireUser();
  await importStrictAiEvalCases(user.id);

  revalidatePath("/evals");
}

export async function updateAiEvalCaseAction(formData: FormData) {
  const user = await requireUser();
  const caseId = requiredText(formData.get("caseId"), "caseId");

  await updateAiEvalCaseReview(
    caseId,
    {
      triageDump: formOptionalText(formData, "triageDump"),
      rootCause: formOptionalText(formData, "rootCause"),
      resolution: formOptionalText(formData, "resolution"),
      kbConsensusStatus: formText(formData, "kbConsensusStatus"),
      kbConsensusNotes: formOptionalText(formData, "kbConsensusNotes"),
      disposition: formText(formData, "disposition"),
      sourceOfTruth: formBoolean(formData, "sourceOfTruth"),
    },
    user.id,
  );

  revalidatePath("/evals");
}

export async function createCustomerProfileAction(formData: FormData) {
  await requireUser();
  const profile = await upsertCustomerProfileWorkflow(getRepository(), {
    externalCustomerId: formOptionalText(formData, "externalCustomerId"),
    displayName: formText(formData, "displayName"),
    email: formOptionalText(formData, "email"),
    discordUserId: formOptionalText(formData, "discordUserId"),
    discordUsername: formOptionalText(formData, "discordUsername"),
    notes: formOptionalText(formData, "notes"),
  });

  revalidatePath("/history");
  redirect(`/history/${profile.id}`);
}

export async function createCustomerHistoryEntryAction(formData: FormData) {
  const user = await requireUser();
  const customerProfileId = requiredText(formData.get("customerProfileId"), "customerProfileId");

  await createCustomerHistoryEntryWorkflow(
    getRepository(),
    {
      customerProfileId,
      type: formText(formData, "type") as CustomerHistoryType,
      occurredAt: formText(formData, "occurredAt"),
      title: formText(formData, "title"),
      notes: formOptionalText(formData, "notes"),
      linkedIssueId: formOptionalText(formData, "linkedIssueId"),
    },
    user.id,
  );

  revalidatePath("/history");
  revalidatePath(`/history/${customerProfileId}`);
}

export async function requestIssueAiSuggestionAction(formData: FormData) {
  const user = await requireUser();
  const issueId = requiredText(formData.get("issueId"), "issueId");

  await requestIssueAiSuggestionWorkflow(getRepository(), issueId, user.id);

  revalidatePath("/issues");
  revalidatePath(`/issues/${issueId}`);
}

export async function issueTriageAction(formData: FormData) {
  const user = await requireUser();
  const issueId = requiredText(formData.get("issueId"), "issueId");
  const intent = requiredText(formData.get("intent"), "intent");
  const repo = getRepository();

  if (intent === "classify") {
    await applyIssueTriageWorkflow(repo, issueId, user.id);
  } else if (intent === "kb") {
    await setIssueTriageLaneWorkflow(repo, issueId, "kb_answerable", user.id);
    await requestIssueAiSuggestionWorkflow(repo, issueId, user.id);
  } else if (intent === "needs_clarification") {
    await setIssueTriageLaneWorkflow(repo, issueId, "needs_clarification", user.id);
  } else if (intent === "app_only") {
    await setIssueTriageLaneWorkflow(repo, issueId, "app_only", user.id);
  } else if (intent === "human_review") {
    await setIssueTriageLaneWorkflow(repo, issueId, "human_review", user.id);
  } else if (intent === "set_lane") {
    const lane = requiredText(formData.get("triageLane"), "triageLane") as IssueTriageLane;
    await setIssueTriageLaneWorkflow(repo, issueId, lane, user.id);
  } else if (intent === "request_evidence") {
    const kind = requiredText(formData.get("evidenceKind"), "evidenceKind") as IssueEvidenceKind;
    await requestIssueEvidenceWorkflow(repo, issueId, kind, user.id);
  } else {
    throw new Error(`Unsupported triage intent: ${intent}`);
  }

  revalidatePath("/issues");
  revalidatePath(`/issues/${issueId}`);
}

function safeReturnTo(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  if (value.includes("\\") || value.includes("\n") || value.includes("\r")) return null;
  return value;
}
