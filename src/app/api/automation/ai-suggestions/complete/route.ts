import { NextResponse } from "next/server";

import { isAutomationRequestAuthorized } from "@/lib/automation-token";
import { getRepository } from "@/lib/prisma-repository";
import { completeIssueAiSuggestionWorkflow, setIssueAiSuggestionFailedWorkflow } from "@/lib/services";

export async function POST(request: Request) {
  const auth = isAutomationRequestAuthorized(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status ?? 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Payload must be an object." }, { status: 400 });
  }

  const payload = body as {
    issueId?: unknown;
    suggestionText?: unknown;
    error?: unknown;
  };
  const issueId = typeof payload.issueId === "string" ? payload.issueId.trim() : "";
  if (!issueId) {
    return NextResponse.json({ error: "issueId is required." }, { status: 400 });
  }

  try {
    if (typeof payload.error === "string" && payload.error.trim()) {
      const issue = await setIssueAiSuggestionFailedWorkflow(
        getRepository(),
        issueId,
        payload.error.trim(),
      );
      return NextResponse.json({
        issueId: issue.id,
        status: issue.aiSuggestionStatus,
        error: issue.aiSuggestionError,
      });
    }

    const suggestionText = typeof payload.suggestionText === "string" ? payload.suggestionText : "";
    const issue = await completeIssueAiSuggestionWorkflow(
      getRepository(),
      issueId,
      suggestionText,
    );
    return NextResponse.json({
      issueId: issue.id,
      status: issue.aiSuggestionStatus,
      readyAt: issue.aiSuggestionReadyAt?.toISOString() ?? null,
      error: issue.aiSuggestionError,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to complete AI suggestion.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
