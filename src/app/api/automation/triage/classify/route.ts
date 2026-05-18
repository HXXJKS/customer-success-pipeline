import { NextResponse } from "next/server";

import { isAutomationRequestAuthorized } from "@/lib/automation-token";
import { getRepository } from "@/lib/prisma-repository";
import { applyIssueTriageWorkflow } from "@/lib/triage";

export async function POST(request: Request) {
  const auth = isAutomationRequestAuthorized(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status ?? 401 });
  }

  try {
    const repo = getRepository();
    const issues = await repo.listIssues({ triageLane: "unclassified" });
    const issue = issues.find((candidate) => !["resolved", "closed"].includes(candidate.status));
    if (!issue) {
      return NextResponse.json({ status: "idle" });
    }

    const result = await applyIssueTriageWorkflow(repo, issue.id);
    return NextResponse.json({
      status: "classified",
      issueId: result.issue.id,
      lane: result.classification.lane,
      confidence: result.classification.confidence,
      reason: result.classification.reason,
      evidenceKind: result.classification.evidenceKind,
      requestedAiSuggestion: result.requestedAiSuggestion,
      evidenceStatus: result.issue.evidenceStatus,
      aiSuggestionStatus: result.issue.aiSuggestionStatus,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to classify triage lane.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
