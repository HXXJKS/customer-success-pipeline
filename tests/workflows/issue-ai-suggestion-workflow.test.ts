import { describe, expect } from "vitest";

import { adapter, workflowTest } from "../helpers/workflow-test-harness";
import { makeIssueInput } from "../helpers/test-data";

describe("issue AI suggestion workflow", () => {
  workflowTest("claims remote issue context before a generated suggestion is completed", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "Intermittent Bluetooth disconnect",
        summary: "Customer hears silence after device sleep.",
        priority: "urgent",
      }),
    );

    expect(issue.aiSuggestionStatus).toBe("not_requested");
    expect(issue.aiSuggestionRequestCount).toBe(0);

    const issueAdapter = adapter();
    if (
      !issueAdapter.requestIssueAiSuggestion ||
      !issueAdapter.claimNextIssueAiSuggestion ||
      !issueAdapter.completeIssueAiSuggestion
    ) {
      throw new Error(
        "Adapter does not expose required remote AI suggestion workflow methods.",
      );
    }

    const requested = await issueAdapter.requestIssueAiSuggestion(issue.id);
    expect(requested.aiSuggestionStatus).toBe("requested");
    expect(requested.aiSuggestionRequestCount).toBe(1);
    expect(requested.aiSuggestionRequestedAt).toBeDefined();

    const claim = await issueAdapter.claimNextIssueAiSuggestion();
    if (!claim) {
      throw new Error("Expected an issue to be claimed.");
    }

    expect(claim.issue.aiSuggestionStatus).toBe("processing");
    expect(claim.issue.title).toBe("Intermittent Bluetooth disconnect");
    expect(claim.kbFoundation.sourceName).toBe("Post-sales Product Support Knowledge Base");
    expect(claim.kbFoundation.extractionInstruction).toContain("first knowledge foundation");

    const completed = await issueAdapter.completeIssueAiSuggestion(
      claim.issue.id,
      [
        "Remote generated AI suggestion",
        "",
        "Knowledge foundation: Post-sales Product Support Knowledge Base",
        "Suggested response: acknowledge the issue, ask for reproduction details, and cite the relevant KB guidance.",
      ].join("\n"),
    );

    expect(completed.aiSuggestionStatus).toBe("ready");
    expect(completed.aiSuggestionText).toContain("Remote generated AI suggestion");

    const fresh = await issueAdapter.getIssue?.(issue.id);
    expect(fresh?.aiSuggestionStatus).toBe("ready");
    expect(fresh?.aiSuggestionReadyAt).toBeDefined();
  });

  workflowTest("uses the first KB source for matching plushie/server issues", async () => {
    const issue = await adapter().createIssue(
      makeIssueInput({
        title: "Plushie blinking eyes but no response",
        summary: "BabyMilu starts up, plays one connected sound, then does not respond.",
        discordText: "Customer says there is no doop doop doop error sound.",
        productArea: "device",
      }),
    );
    const issueAdapter = adapter();
    if (
      !issueAdapter.requestIssueAiSuggestion ||
      !issueAdapter.claimNextIssueAiSuggestion ||
      !issueAdapter.completeIssueAiSuggestion
    ) {
      throw new Error("Adapter does not expose required AI suggestion workflow methods.");
    }

    await issueAdapter.requestIssueAiSuggestion(issue.id);
    const claim = await issueAdapter.claimNextIssueAiSuggestion();
    const audioArticle = claim?.kbFoundation.articles.find(
      (article) => article.title === "Plushie Audio Interaction (New)",
    );

    expect(audioArticle?.guidance.join(" ")).toContain("voice/server connection problem");

    const completed = await issueAdapter.completeIssueAiSuggestion(
      issue.id,
      `Remote suggestion grounded in ${audioArticle?.title}: ${audioArticle?.guidance[0]}`,
    );
    expect(completed.aiSuggestionText).toContain("Plushie Audio Interaction (New)");
  });

  workflowTest("returns idle claim when no requested AI suggestions exist", async () => {
    await adapter().createIssue(
      makeIssueInput({
        title: "No AI request issue",
        summary: "No one has requested AI guidance yet.",
      }),
    );

    const issueAdapter = adapter();
    if (!issueAdapter.claimNextIssueAiSuggestion) {
      throw new Error("Adapter does not expose claimNextIssueAiSuggestion.");
    }

    const claim = await issueAdapter.claimNextIssueAiSuggestion();
    expect(claim).toBeNull();
  });
});
