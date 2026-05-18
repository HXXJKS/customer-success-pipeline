import { NextResponse } from "next/server";

import { claimNextIssueAiSuggestionWorkflow } from "@/lib/services";
import { isAutomationRequestAuthorized } from "@/lib/automation-token";
import { getRepository } from "@/lib/prisma-repository";

export async function POST(request: Request) {
  const auth = isAutomationRequestAuthorized(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status ?? 401 });
  }

  try {
    const claim = await claimNextIssueAiSuggestionWorkflow(getRepository());
    if (!claim) {
      return NextResponse.json({
        status: "idle",
      });
    }

    return NextResponse.json({
      status: "claimed",
      issueId: claim.issue.id,
      issue: {
        id: claim.issue.id,
        title: claim.issue.title,
        summary: claim.issue.summary,
        discordUrl: claim.issue.discordUrl,
        rawDiscordText: claim.issue.rawDiscordText,
        discordChannelName: claim.issue.discordChannelName,
        discordAuthorName: claim.issue.discordAuthorName,
        customerName: claim.issue.customerName,
        productArea: claim.issue.productArea,
        priority: claim.issue.priority,
        status: claim.issue.status,
        nextAction: claim.issue.nextAction,
        customerWaiting: claim.issue.customerWaiting,
        triageLane: claim.issue.triageLane,
        triageConfidence: claim.issue.triageConfidence,
        triageReason: claim.issue.triageReason,
        evidenceStatus: claim.issue.evidenceStatus,
        evidenceKind: claim.issue.evidenceKind,
        evidenceSummary: claim.issue.evidenceSummary,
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
      kbFoundation: claim.kbFoundation,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process AI suggestion request.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
