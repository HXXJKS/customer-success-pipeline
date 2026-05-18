import { NextResponse } from "next/server";

import { isAutomationRequestAuthorized } from "@/lib/automation-token";
import { getRepository } from "@/lib/prisma-repository";
import { completeIssueEvidenceWorkflow, failIssueEvidenceWorkflow } from "@/lib/triage";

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
    evidenceSummary?: unknown;
    evidenceSources?: unknown;
    error?: unknown;
  };
  const issueId = typeof payload.issueId === "string" ? payload.issueId.trim() : "";
  if (!issueId) {
    return NextResponse.json({ error: "issueId is required." }, { status: 400 });
  }

  try {
    if (typeof payload.error === "string" && payload.error.trim()) {
      const issue = await failIssueEvidenceWorkflow(getRepository(), issueId, payload.error.trim());
      return NextResponse.json({
        issueId: issue.id,
        status: issue.evidenceStatus,
        error: issue.evidenceError,
      });
    }

    const evidenceSummary = typeof payload.evidenceSummary === "string" ? payload.evidenceSummary : "";
    const issue = await completeIssueEvidenceWorkflow(getRepository(), issueId, {
      evidenceSummary,
      evidenceSources: payload.evidenceSources,
    });
    return NextResponse.json({
      issueId: issue.id,
      status: issue.evidenceStatus,
      readyAt: issue.evidenceReadyAt?.toISOString() ?? null,
      error: issue.evidenceError,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to complete evidence lookup.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
