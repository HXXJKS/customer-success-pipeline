import { NextResponse } from "next/server";

import { getRepository } from "@/lib/prisma-repository";
import { isAutomationRequestAuthorized } from "@/lib/automation-token";
import { requestIssueAiSuggestionWorkflow } from "@/lib/services";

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

  const rawIssueId = (body as { issueId?: unknown }).issueId;
  if (typeof rawIssueId !== "string" || !rawIssueId.trim()) {
    return NextResponse.json({ error: "issueId is required." }, { status: 400 });
  }

  try {
    const issue = await requestIssueAiSuggestionWorkflow(
      getRepository(),
      rawIssueId.trim(),
    );
    return NextResponse.json({
      issueId: issue.id,
      status: issue.aiSuggestionStatus,
      requestCount: issue.aiSuggestionRequestCount,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to request AI suggestion.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
