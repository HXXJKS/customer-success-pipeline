"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireUser, signIn, signOut } from "@/lib/auth";
import type { CustomerHistoryType, IssuePriority, IssueStatus, TaskBucket, TaskStatus } from "@/lib/domain";
import { getRepository } from "@/lib/prisma-repository";
import { notionPreviewToCreateIssueInput, parseNotionPreviewForm } from "@/lib/notion-import";
import { hashPassword } from "@/lib/password";
import {
  createCustomerHistoryEntryWorkflow,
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
  const patch: UpdateIssueInput = {};

  if (formData.has("title")) patch.title = formText(formData, "title");
  if (formData.has("summary")) patch.summary = formText(formData, "summary");
  if (formData.has("status")) patch.status = formText(formData, "status") as IssueStatus;
  if (formData.has("priority")) patch.priority = formText(formData, "priority") as IssuePriority;
  if (formData.has("ownerId")) patch.ownerId = formOptionalText(formData, "ownerId");
  if (formData.has("productArea")) patch.productArea = formOptionalText(formData, "productArea");
  if (formData.has("nextAction")) patch.nextAction = formOptionalText(formData, "nextAction");
  if (formData.has("discordChannelName")) patch.discordChannelName = formOptionalText(formData, "discordChannelName");
  if (formData.has("discordAuthorName")) patch.discordAuthorName = formOptionalText(formData, "discordAuthorName");
  if (formData.has("customerName")) patch.customerName = formOptionalText(formData, "customerName");
  if (formData.has("customerWaitingPresent")) patch.customerWaiting = formBoolean(formData, "customerWaiting");

  await updateIssueWorkflow(getRepository(), issueId, patch, user.id);

  revalidatePath("/");
  revalidatePath("/issues");
  revalidatePath(`/issues/${issueId}`);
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
