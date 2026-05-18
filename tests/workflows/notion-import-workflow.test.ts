import { describe, expect } from "vitest";

import {
  filterAlreadyImportedNotionPreviews,
  notionPreviewToCreateIssueInput,
  parseNotionBugTrackerResponse,
  type NotionQueryCollectionResponse,
} from "@/lib/notion-import";
import { adapter, workflowTest } from "../helpers/workflow-test-harness";

describe("Notion issue import workflow", () => {
  workflowTest("parses only Server or Plushie Notion bug rows by schema name", () => {
    const previews = parseNotionBugTrackerResponse(makeNotionFixture());

    expect(previews).toHaveLength(2);
    expect(previews.map((preview) => preview.title)).toEqual([
      "Server queue drops voice response",
      "Plushie turns black after conversation glitch",
    ]);
    expect(previews[0]).toMatchObject({
      priority: "urgent",
      status: "planned",
      productArea: "support",
      sourceKind: "discord",
      discordChannelName: "#server",
    });
    expect(previews[1]).toMatchObject({
      priority: "high",
      status: "resolved",
      productArea: "device",
      sourceKind: "slack",
      discordChannelName: "Replacement",
      lastReportedDate: "2026-05-16",
    });
  });

  workflowTest("filters by last reported date and excludes discharged tickets", () => {
    const previews = parseNotionBugTrackerResponse(makeNotionFixture(), {
      lastReportedDate: "2026-05-16",
      excludeDischarged: true,
    });

    expect(previews).toHaveLength(1);
    expect(previews[0]).toMatchObject({
      title: "Server queue drops voice response",
      ticketId: "301",
      lastReportedDate: "2026-05-16",
      progress: "手术中 (修复中)",
    });
  });

  workflowTest("creates a normal issue from a selected Notion preview", async () => {
    const [preview] = parseNotionBugTrackerResponse(makeNotionFixture());
    const input = notionPreviewToCreateIssueInput(preview);

    const issue = await adapter().createIssue({
      discordUrl: input.discordUrl,
      discordText: input.rawDiscordText ?? undefined,
      title: input.title ?? "",
      summary: input.summary ?? "",
      discordChannelName: input.discordChannelName ?? undefined,
      discordAuthorName: input.discordAuthorName ?? undefined,
      customerName: input.customerName ?? undefined,
      reportedAt: input.reportedAt?.toISOString(),
      status: input.status,
      priority: input.priority,
      productArea: input.productArea ?? undefined,
      nextAction: input.nextAction ?? undefined,
      customerWaiting: input.customerWaiting,
    });

    expect(issue.title).toBe("Server queue drops voice response");
    expect(issue.productArea).toBe("support");
    expect(issue.priority).toBe("urgent");
    expect(issue.reportedAt).toContain("2026-05-16");
    expect(issue.aiSuggestionStatus).toBe("not_requested");
  });

  workflowTest("hides previews whose source URL already exists as an issue", () => {
    const previews = parseNotionBugTrackerResponse(makeNotionFixture());
    const visible = filterAlreadyImportedNotionPreviews(previews, [
      { discordUrl: `${previews[0].sourceUrl}/` },
    ]);

    expect(visible).toHaveLength(1);
    expect(visible[0].title).toBe("Plushie turns black after conversation glitch");
  });
});

function makeNotionFixture(): NotionQueryCollectionResponse {
  return {
    result: {
      reducerResults: {
        collection_group_results: {
          blockIds: ["server-row", "plushie-row", "app-row"],
        },
      },
    },
    recordMap: {
      collection: {
        collection: {
          value: {
            value: {
              schema: {
                title: { name: "Bug", type: "title" },
                notes: { name: "Notes", type: "text" },
                discord: { name: "Original Discord Link", type: "url" },
                slack: { name: "Slack Link", type: "url" },
                channel: { name: "Discord Channel", type: "text" },
                priority: { name: "Priority", type: "select" },
                progress: { name: "Progress", type: "select" },
                platform: { name: "Platform", type: "multi_select" },
                ticket: { name: "Ticket ID", type: "auto_increment_id" },
                lastReported: { name: "Last Reported Date", type: "date" },
                releaseDate: { name: "Release Date", type: "date" },
              },
            },
          },
        },
      },
      block: {
        "server-row": {
          value: {
            value: {
              id: "server-row",
              properties: {
                title: [["Server queue drops voice response"]],
                notes: [["Requests can be accepted but never answer."]],
                discord: [["https://discord.com/channels/1/2/3"]],
                channel: [["#server"]],
                priority: [["P0"]],
                progress: [["手术中 (修复中)"]],
                platform: [["App,Server"]],
                ticket: [["301"]],
                lastReported: [[
                  "‣",
                  [["d", { type: "date", start_date: "2026-05-16" }]],
                ]],
                releaseDate: [[
                  "‣",
                  [["d", { type: "date", start_date: "2026-05-17" }]],
                ]],
              },
            },
          },
        },
        "plushie-row": {
          value: {
            value: {
              id: "plushie-row",
              properties: {
                title: [["Plushie turns black after conversation glitch"]],
                notes: [["User reports black screen after the plushie glitches."]],
                slack: [["https://good-humans-talk.slack.com/archives/C123/p456"]],
                channel: [["Replacement"]],
                priority: [["P1"]],
                progress: [["出院 (已发布)"]],
                platform: [["Plushie"]],
                ticket: [["225"]],
                lastReported: [[
                  "‣",
                  [["d", { type: "date", start_date: "2026-05-16" }]],
                ]],
              },
            },
          },
        },
        "app-row": {
          value: {
            value: {
              id: "app-row",
              properties: {
                title: [["App-only row should not import"]],
                notes: [["Only app platform."]],
                priority: [["P2"]],
                progress: [["等待分诊 (triage)"]],
                platform: [["App"]],
                lastReported: [[
                  "‣",
                  [["d", { type: "date", start_date: "2026-05-16" }]],
                ]],
              },
            },
          },
        },
      },
    },
  };
}
