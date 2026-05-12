import { describe, expect } from "vitest";

import {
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
      status: input.status,
      priority: input.priority,
      productArea: input.productArea ?? undefined,
      nextAction: input.nextAction ?? undefined,
      customerWaiting: input.customerWaiting,
    });

    expect(issue.title).toBe("Server queue drops voice response");
    expect(issue.productArea).toBe("support");
    expect(issue.priority).toBe("urgent");
    expect(issue.aiSuggestionStatus).toBe("not_requested");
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
              },
            },
          },
        },
      },
    },
  };
}
