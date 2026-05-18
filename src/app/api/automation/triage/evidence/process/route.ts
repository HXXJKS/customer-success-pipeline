import { NextResponse } from "next/server";

import { isAutomationRequestAuthorized } from "@/lib/automation-token";
import { evidenceInstructions } from "@/lib/evidence-instructions";
import { getRepository } from "@/lib/prisma-repository";
import { claimNextIssueEvidenceWorkflow, missingIdentifiersForEvidence } from "@/lib/triage";

export async function POST(request: Request) {
  const auth = isAutomationRequestAuthorized(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status ?? 401 });
  }

  try {
    const claim = await claimNextIssueEvidenceWorkflow(getRepository());
    if (!claim) {
      return NextResponse.json({ status: "idle" });
    }

    return NextResponse.json({
      status: "claimed",
      issueId: claim.issue.id,
      evidenceKind: claim.evidenceKind,
      requiredIdentifiers: claim.requiredIdentifiers,
      missingIdentifiers: missingIdentifiersForEvidence(claim.issue, claim.evidenceKind),
      issue: {
        id: claim.issue.id,
        title: claim.issue.title,
        summary: claim.issue.summary,
        discordUrl: claim.issue.discordUrl,
        rawDiscordText: claim.issue.rawDiscordText,
        productArea: claim.issue.productArea,
        priority: claim.issue.priority,
        status: claim.issue.status,
        nextAction: claim.issue.nextAction,
        customerName: claim.issue.customerName,
        discordAuthorName: claim.issue.discordAuthorName,
        customerUserId: claim.issue.customerUserId,
        deviceId: claim.issue.deviceId,
        timezone: claim.issue.timezone,
        appVersion: claim.issue.appVersion,
        firmwareVersion: claim.issue.firmwareVersion,
        logWindowStart: claim.issue.logWindowStart,
        logWindowEnd: claim.issue.logWindowEnd,
        reportedAt: claim.issue.reportedAt,
        createdAt: claim.issue.createdAt,
        updatedAt: claim.issue.updatedAt,
      },
      instructions: evidenceInstructions(claim.evidenceKind, claim.issue),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to claim evidence lookup.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
