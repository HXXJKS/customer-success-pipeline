import type {
  CustomerHistoryEntryCreateInput,
  CustomerProfileUpsertInput,
  IssueCreateInput,
  NoteCreateInput,
  PromoteNoteInput,
} from "./workflow-contract";

let counter = 0;

export function uniqueId(prefix = "case"): string {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}`;
}

export function makeIssueInput(
  overrides: Partial<IssueCreateInput> = {},
): IssueCreateInput {
  const id = uniqueId("issue");

  return {
    discordUrl: `https://discord.com/channels/123/456/${id}`,
    title: `Battery drain report ${id}`,
    summary: `Customer says the device drains battery overnight in case ${id}.`,
    discordChannelName: "support",
    discordAuthorName: `discord-user-${id}`,
    customerName: `Customer ${id}`,
    priority: "medium",
    status: "new",
    ownerId: null,
    productArea: "device",
    nextAction: "Confirm firmware version and repro steps.",
    customerWaiting: false,
    createdBy: "user-test",
    ...overrides,
  };
}

export function makeNoteInput(
  overrides: Partial<NoteCreateInput> = {},
): NoteCreateInput {
  const id = uniqueId("note");

  return {
    body: `Investigate noisy startup sequence for ${id}.`,
    issueId: null,
    createdBy: "user-test",
    ...overrides,
  };
}

export function makePromotionInput(
  overrides: Partial<PromoteNoteInput> = {},
): PromoteNoteInput {
  const id = uniqueId("task");

  return {
    title: `Follow up on Discord issue ${id}`,
    description: "Convert the captured note into a planned engineering task.",
    bucket: "next_week",
    ownerId: "user-planner",
    targetWeek: "2026-W20",
    createdBy: "user-test",
    ...overrides,
  };
}

export function makeCustomerProfileInput(
  overrides: Partial<CustomerProfileUpsertInput> = {},
): CustomerProfileUpsertInput {
  const id = uniqueId("customer");

  return {
    externalCustomerId: `shopify-${id}`,
    displayName: `Customer ${id}`,
    email: `${id}@example.com`,
    discordUserId: `discord-${id}`,
    discordUsername: `milu-${id}`,
    notes: `Support profile for ${id}.`,
    ...overrides,
  };
}

export function makeCustomerHistoryEntryInput(
  overrides: Partial<CustomerHistoryEntryCreateInput> = {},
): CustomerHistoryEntryCreateInput {
  const id = uniqueId("history");

  return {
    customerProfileId: `customer-profile-${id}`,
    type: "repair",
    occurredAt: "2026-05-01T12:00:00.000Z",
    title: `Repair intake ${id}`,
    notes: `Customer history note for ${id}.`,
    linkedIssueId: null,
    createdBy: "user-test",
    ...overrides,
  };
}
