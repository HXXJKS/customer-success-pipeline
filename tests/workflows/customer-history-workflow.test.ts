import { describe, expect } from "vitest";

import { adapter, workflowTest } from "../helpers/workflow-test-harness";
import {
  makeCustomerHistoryEntryInput,
  makeCustomerProfileInput,
  makeIssueInput,
} from "../helpers/test-data";
import type {
  CustomerHistoryEntryRecord,
  WorkflowAdapter,
} from "../helpers/workflow-contract";

const CUSTOMER_HISTORY_METHODS = [
  "upsertCustomerProfile",
  "listCustomerProfiles",
  "createCustomerHistoryEntry",
  "listCustomerHistoryTimeline",
] as const;

type CustomerHistoryMethodName = (typeof CUSTOMER_HISTORY_METHODS)[number];
type CustomerHistoryAdapter = WorkflowAdapter & {
  [MethodName in CustomerHistoryMethodName]-?: NonNullable<
    WorkflowAdapter[MethodName]
  >;
};

describe("customer history workflow", () => {
  workflowTest("upserts a customer profile by external customer id", async () => {
    const api = customerHistoryAdapter();

    const created = await api.upsertCustomerProfile(
      makeCustomerProfileInput({
        externalCustomerId: "customer-maya-001",
        displayName: "Maya Chen",
        email: "old-maya@example.com",
        discordUserId: "discord-maya-001",
        discordUsername: "milu_maya",
        notes: "Original repair customer record.",
      }),
    );

    const updated = await api.upsertCustomerProfile(
      makeCustomerProfileInput({
        externalCustomerId: "customer-maya-001",
        displayName: "Maya Chen-Li",
        email: "maya@example.com",
        discordUserId: "discord-maya-001",
        discordUsername: "milu_maya_home",
        notes: "Prefers replacement tracking in Discord.",
      }),
    );

    expect(updated.id).toBe(created.id);
    expect(updated.externalCustomerId).toBe("customer-maya-001");
    expect(updated.displayName).toBe("Maya Chen-Li");
    expect(updated.email).toBe("maya@example.com");
    expect(updated.discordUserId).toBe("discord-maya-001");
    expect(updated.discordUsername).toBe("milu_maya_home");
    expect(updated.notes).toBe("Prefers replacement tracking in Discord.");

    const profiles = await api.listCustomerProfiles();
    expect(
      profiles.filter(
        (profile) => profile.externalCustomerId === "customer-maya-001",
      ),
    ).toHaveLength(1);
  });

  workflowTest(
    "records repair, return, and replacement entries with linked issue context",
    async () => {
      const api = customerHistoryAdapter();
      const profile = await api.upsertCustomerProfile(
        makeCustomerProfileInput({
          externalCustomerId: "customer-alina-returns",
          displayName: "Alina Torres",
          discordUsername: "alina_support",
        }),
      );
      const issue = await api.createIssue(
        makeIssueInput({
          title: "Replacement device never arrived",
          summary: "Customer reports the replacement shipment is missing.",
          customerName: "Alina Torres",
        }),
      );

      const repair = await api.createCustomerHistoryEntry(
        makeCustomerHistoryEntryInput({
          customerProfileId: profile.id,
          type: "repair",
          occurredAt: "2026-04-01T09:00:00.000Z",
          title: "Speaker module repair",
          notes: "RMA-204: replaced speaker module and re-tested audio.",
          linkedIssueId: issue.id,
        }),
      );
      const returnEntry = await api.createCustomerHistoryEntry(
        makeCustomerHistoryEntryInput({
          customerProfileId: profile.id,
          type: "return",
          occurredAt: "2026-04-12T14:00:00.000Z",
          title: "Returned first device",
          notes: "Warehouse received original unit with charger included.",
          linkedIssueId: null,
        }),
      );
      const replacement = await api.createCustomerHistoryEntry(
        makeCustomerHistoryEntryInput({
          customerProfileId: profile.id,
          type: "replacement",
          occurredAt: "2026-04-20T16:30:00.000Z",
          title: "Replacement shipment opened",
          notes: "Replacement order created after Discord escalation.",
          linkedIssueId: issue.id,
        }),
      );

      expectHistoryEntryCore(repair, {
        customerProfileId: profile.id,
        type: "repair",
        title: "Speaker module repair",
        notes: "RMA-204: replaced speaker module and re-tested audio.",
        linkedIssueId: issue.id,
      });
      expectHistoryEntryCore(returnEntry, {
        customerProfileId: profile.id,
        type: "return",
        title: "Returned first device",
        notes: "Warehouse received original unit with charger included.",
        linkedIssueId: null,
      });
      expectHistoryEntryCore(replacement, {
        customerProfileId: profile.id,
        type: "replacement",
        title: "Replacement shipment opened",
        notes: "Replacement order created after Discord escalation.",
        linkedIssueId: issue.id,
      });
    },
  );

  workflowTest("lists profiles ordered by most recent history activity", async () => {
    const api = customerHistoryAdapter();

    const quiet = await api.upsertCustomerProfile(
      makeCustomerProfileInput({
        externalCustomerId: "customer-no-history",
        displayName: "No History Yet",
      }),
    );
    const old = await api.upsertCustomerProfile(
      makeCustomerProfileInput({
        externalCustomerId: "customer-old-activity",
        displayName: "Older Activity",
      }),
    );
    const middle = await api.upsertCustomerProfile(
      makeCustomerProfileInput({
        externalCustomerId: "customer-middle-activity",
        displayName: "Middle Activity",
      }),
    );
    const recent = await api.upsertCustomerProfile(
      makeCustomerProfileInput({
        externalCustomerId: "customer-recent-activity",
        displayName: "Recent Activity",
      }),
    );

    await api.createCustomerHistoryEntry(
      makeCustomerHistoryEntryInput({
        customerProfileId: old.id,
        type: "return",
        occurredAt: "2026-02-10T08:00:00.000Z",
        title: "Original return",
      }),
    );
    await api.createCustomerHistoryEntry(
      makeCustomerHistoryEntryInput({
        customerProfileId: recent.id,
        type: "replacement",
        occurredAt: "2026-05-06T15:30:00.000Z",
        title: "Latest replacement",
      }),
    );
    await api.createCustomerHistoryEntry(
      makeCustomerHistoryEntryInput({
        customerProfileId: middle.id,
        type: "repair",
        occurredAt: "2026-04-02T11:15:00.000Z",
        title: "Mid-spring repair",
      }),
    );

    const profiles = await api.listCustomerProfiles();
    const ids = profiles.map((profile) => profile.id);

    expect(ids.indexOf(recent.id)).toBeLessThan(ids.indexOf(middle.id));
    expect(ids.indexOf(middle.id)).toBeLessThan(ids.indexOf(old.id));
    expect(ids.indexOf(old.id)).toBeLessThan(ids.indexOf(quiet.id));

    const recentSummary = profiles.find((profile) => profile.id === recent.id);
    expect(recentSummary?.recentActivityAt).toBe(
      "2026-05-06T15:30:00.000Z",
    );
    expect(recentSummary?.historyEntryCount).toBe(1);
  });

  workflowTest("lists one profile timeline newest-first", async () => {
    const api = customerHistoryAdapter();
    const profile = await api.upsertCustomerProfile(
      makeCustomerProfileInput({
        externalCustomerId: "customer-timeline-view",
        displayName: "Timeline Customer",
      }),
    );
    const otherProfile = await api.upsertCustomerProfile(
      makeCustomerProfileInput({
        externalCustomerId: "customer-other-timeline",
        displayName: "Other Customer",
      }),
    );

    const older = await api.createCustomerHistoryEntry(
      makeCustomerHistoryEntryInput({
        customerProfileId: profile.id,
        type: "repair",
        occurredAt: "2026-03-03T10:00:00.000Z",
        title: "Initial repair intake",
      }),
    );
    const newest = await api.createCustomerHistoryEntry(
      makeCustomerHistoryEntryInput({
        customerProfileId: profile.id,
        type: "replacement",
        occurredAt: "2026-05-01T10:00:00.000Z",
        title: "Replacement completed",
      }),
    );
    await api.createCustomerHistoryEntry(
      makeCustomerHistoryEntryInput({
        customerProfileId: otherProfile.id,
        type: "return",
        occurredAt: "2026-06-01T10:00:00.000Z",
        title: "Other customer return",
      }),
    );

    const timeline = await api.listCustomerHistoryTimeline(profile.id);

    expect(timeline.map((entry) => entry.id)).toEqual([newest.id, older.id]);
    expect(timeline.map((entry) => entry.customerProfileId)).toEqual([
      profile.id,
      profile.id,
    ]);
  });

  workflowTest("rejects invalid history types", async () => {
    const api = customerHistoryAdapter();
    const profile = await api.upsertCustomerProfile(
      makeCustomerProfileInput({
        externalCustomerId: "customer-invalid-history-type",
        displayName: "Invalid Type Customer",
      }),
    );

    await expect(
      api.createCustomerHistoryEntry(
        makeCustomerHistoryEntryInput({
          customerProfileId: profile.id,
          type: "exchange" as never,
          title: "Unsupported exchange request",
        }),
      ),
    ).rejects.toThrow(/history|type|repair|return|replacement|invalid/i);
  });

  workflowTest("rejects customer profiles without a display name", async () => {
    const api = customerHistoryAdapter();

    await expect(
      api.upsertCustomerProfile(
        makeCustomerProfileInput({
          externalCustomerId: "customer-blank-display-name",
          displayName: "   ",
        }),
      ),
    ).rejects.toThrow(/display|name|required|blank|empty/i);
  });
});

function customerHistoryAdapter(): CustomerHistoryAdapter {
  const loaded = adapter();
  const missing = CUSTOMER_HISTORY_METHODS.filter(
    (methodName) => typeof loaded[methodName] !== "function",
  );

  if (missing.length > 0) {
    throw new Error(
      `Workflow adapter is missing customer history support: ${missing
        .map((methodName) => `${methodName}()`)
        .join(", ")}.`,
    );
  }

  return loaded as CustomerHistoryAdapter;
}

function expectHistoryEntryCore(
  entry: CustomerHistoryEntryRecord,
  expected: Partial<CustomerHistoryEntryRecord>,
): void {
  if (expected.customerProfileId !== undefined) {
    expect(entry.customerProfileId).toBe(expected.customerProfileId);
  }
  if (expected.type !== undefined) expect(entry.type).toBe(expected.type);
  if (expected.occurredAt !== undefined) {
    expect(entry.occurredAt).toBe(expected.occurredAt);
  }
  if (expected.title !== undefined) expect(entry.title).toBe(expected.title);
  if (expected.notes !== undefined) expect(entry.notes).toBe(expected.notes);
  if (expected.linkedIssueId !== undefined) {
    expect(entry.linkedIssueId).toBe(expected.linkedIssueId);
  }
}
