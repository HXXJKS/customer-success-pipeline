import {
  issueEvidenceKinds,
  type IssueEvidenceKind,
  type IssueRecord,
  type IssueTriageLane,
} from "@/lib/domain";
import type { TrackerRepository } from "@/lib/repository";
import { requestIssueAiSuggestionWorkflow, updateIssueWorkflow } from "@/lib/services";
import { ValidationError } from "@/lib/validation";

export type IssueTriageClassification = {
  lane: IssueTriageLane;
  confidence: number;
  reason: string;
  evidenceKind: IssueEvidenceKind | null;
  nextAction: string;
};

export type IssueEvidenceClaim = {
  issue: IssueRecord;
  evidenceKind: IssueEvidenceKind;
  requiredIdentifiers: string[];
};

export function classifyIssueForTriage(issue: IssueRecord): IssueTriageClassification {
  const text = issueText(issue);
  const hasReminderSignal = isReminderAlarmIssue(issue);
  const hasSetupSignal = /\b(wifi|wi-fi|setup|pair|connect|device list|appears?|baby\s*milu|plushie)\b/i.test(text);
  const hasInfraSignal =
    /\b(server|backend|cloud|firestore|gcs|log|docker|ssh|timeout|5xx|500|503|websocket|outage|down|too many open files|fd exhaustion)\b/i.test(
      text,
    );
  const hasRepeatSignal = /\b(repeat|repeated|again|keeps|loop|never|three times|multiple|still|stuck)\b/i.test(text);
  const explicitAppSignal =
    /\b(app bug|handled by app|front end|frontend|ui bug|button|screen|copy change|client side|mobile app)\b/i.test(text);
  const directKbSignal =
    /\b(how do i|how to|where do i|faq|instructions?|steps?|setup|wifi|wi-fi|reminder|alarm|settings?)\b/i.test(text);
  const hasAnyIdentifier = Boolean(issue.customerUserId || issue.deviceId || issue.customerName || issue.discordAuthorName);
  const hasLogWindow = Boolean(issue.logWindowStart && issue.logWindowEnd);

  if (explicitAppSignal && !hasInfraSignal) {
    return {
      lane: "app_only",
      confidence: 0.84,
      reason: "The ticket looks like a client/app-owned issue without server-log signals.",
      evidenceKind: null,
      nextAction: "Deport this case to the app-owned path; keep only a brief support note if customer follow-up is needed.",
    };
  }

  if (hasReminderSignal && issue.customerUserId && issue.deviceId) {
    return {
      lane: "heavy_infra",
      confidence: 0.88,
      reason:
        "Reminder/alarm symptoms have enough user and device identity for the specialized schedule-trigger-playback evidence flow.",
      evidenceKind: "reminder_alarm",
      nextAction:
        "Queue specialized reminder/alarm triage: build Firestore trigger history and hit rate, identify the likely referenced alarm/reminder, then deepen to scheduler/server logs only for plushie/device targets.",
    };
  }

  if (hasReminderSignal && issue.customerUserId) {
    return {
      lane: "evidence_lookup",
      confidence: 0.82,
      reason:
        "Reminder/alarm symptoms have a user identity, so the automation can build schedule history before deciding whether device/server evidence is needed.",
      evidenceKind: "reminder_alarm",
      nextAction:
        "Queue schedule-first reminder/alarm triage. Add device MAC if the likely reminder/alarm targets plushie delivery and server playback needs verification.",
    };
  }

  if (hasInfraSignal && issue.deviceId && issue.customerUserId && hasLogWindow) {
    return {
      lane: "heavy_infra",
      confidence: 0.86,
      reason: "Server/log keywords are present and the identifiers needed for bounded server-log triage are already filled.",
      evidenceKind: "ssh",
      nextAction: "Queue bounded server-log triage with device ID, user ID, and the provided timestamp window.",
    };
  }

  if (hasInfraSignal) {
    return {
      lane: "infra_candidate",
      confidence: hasAnyIdentifier ? 0.78 : 0.68,
      reason: "The ticket has backend/server/log-like signals, but heavy log triage should remain a separate evidence lane.",
      evidenceKind: issue.customerUserId ? "firestore" : issue.deviceId ? "gcs" : "user_device",
      nextAction: "Collect the smallest missing identifiers first, then run a targeted evidence lookup only if KB cannot answer.",
    };
  }

  if (hasReminderSignal && (issue.customerUserId || issue.deviceId || hasLogWindow)) {
    return {
      lane: "evidence_lookup",
      confidence: 0.8,
      reason: "Reminder/alarm symptoms often need user/device metadata before a confident answer.",
      evidenceKind: issue.customerUserId ? "reminder_alarm" : "user_device",
      nextAction:
        "Add the missing user ID first so the automation can build reminder/alarm trigger history; add device ID only if plushie/server playback needs verification.",
    };
  }

  if ((hasReminderSignal || hasRepeatSignal) && !hasAnyIdentifier) {
    return {
      lane: "needs_clarification",
      confidence: 0.72,
      reason: "The symptom needs a user phone/user ID or device ID before evidence lookup is useful.",
      evidenceKind: null,
      nextAction: "Ask support to add user phone/user ID, device MAC, timezone, app version, firmware version, and a tight timestamp window.",
    };
  }

  if ((hasSetupSignal || directKbSignal) && !hasInfraSignal) {
    return {
      lane: "kb_answerable",
      confidence: hasRepeatSignal ? 0.68 : 0.82,
      reason: hasRepeatSignal
        ? "The ticket is setup/KB-shaped, but repeated-attempt language makes the answer lower confidence."
        : "The ticket is phrased like a support/how-to issue that should be answerable from the current KB first.",
      evidenceKind: null,
      nextAction: "Use the lightweight KB suggestion lane first and cite traceable KB/issue sources.",
    };
  }

  return {
    lane: "human_review",
    confidence: 0.52,
    reason: "The classifier did not find a strong KB, clarification, app, or infra pattern.",
    evidenceKind: null,
    nextAction: "Human support should review the pasted triage dump and choose KB, clarification, app, or evidence lookup.",
  };
}

export async function applyIssueTriageWorkflow(
  repo: TrackerRepository,
  issueId: string,
  actorId?: string,
): Promise<{ issue: IssueRecord; classification: IssueTriageClassification; requestedAiSuggestion: boolean }> {
  const issue = await requireIssue(repo, issueId);
  const activityActorId = actorId ?? issue.createdById;
  const classification = classifyIssueForTriage(issue);
  const now = new Date();
  const shouldQueueReminderAlarmEvidence = classification.evidenceKind === "reminder_alarm";
  const reminderAlarmMissingIdentifiers = shouldQueueReminderAlarmEvidence
    ? missingIdentifiersForEvidence(issue, "reminder_alarm")
    : [];

  let updated = await updateIssueWorkflow(
    repo,
    issueId,
    {
      triageLane: classification.lane,
      triageConfidence: classification.confidence,
      triageReason: classification.reason,
      triageRequestedAt: now,
      triageReviewedAt: now,
      triageReviewedById: activityActorId,
      evidenceKind: classification.evidenceKind,
      evidenceStatus: shouldQueueReminderAlarmEvidence
        ? reminderAlarmMissingIdentifiers.length > 0
          ? "needs_identifiers"
          : "queued"
        : classification.evidenceKind
          ? "not_requested"
          : classification.lane === "app_only"
            ? "not_needed"
            : "not_requested",
      evidenceRequestedAt: shouldQueueReminderAlarmEvidence ? now : issue.evidenceRequestedAt,
      evidenceProcessingAt: shouldQueueReminderAlarmEvidence ? null : issue.evidenceProcessingAt,
      evidenceReadyAt: shouldQueueReminderAlarmEvidence ? null : issue.evidenceReadyAt,
      evidenceError: shouldQueueReminderAlarmEvidence ? null : issue.evidenceError,
      evidenceSummary: shouldQueueReminderAlarmEvidence ? null : issue.evidenceSummary,
      nextAction: classification.nextAction,
      status: issue.status === "new" ? "triaging" : issue.status,
    },
    activityActorId,
  );

  let requestedAiSuggestion = false;
  if (classification.lane === "kb_answerable") {
    updated = await requestIssueAiSuggestionWorkflow(repo, issueId, activityActorId);
    requestedAiSuggestion = true;
  }

  await repo.createActivityEvent({
    issueId,
    actorId: activityActorId,
    type: "issue_triage_classified",
    summary: `Triage lane set to ${classification.lane} (${Math.round(classification.confidence * 100)}%).`,
  });

  return { issue: updated, classification, requestedAiSuggestion };
}

export async function setIssueTriageLaneWorkflow(
  repo: TrackerRepository,
  issueId: string,
  lane: IssueTriageLane,
  actorId?: string,
): Promise<IssueRecord> {
  const issue = await requireIssue(repo, issueId);
  const activityActorId = actorId ?? issue.createdById;
  const nextAction =
    lane === "app_only"
      ? "Deported to app-owned handling; no KB/server evidence required for support triage."
      : lane === "needs_clarification"
        ? "Ask for user phone/user ID, device MAC, timezone, app version, firmware version, and a tight timestamp window."
        : issue.nextAction;

  const updated = await updateIssueWorkflow(
    repo,
    issueId,
    {
      triageLane: lane,
      triageConfidence: null,
      triageReason: "Set manually by support.",
      triageReviewedAt: new Date(),
      triageReviewedById: activityActorId,
      evidenceStatus: lane === "app_only" ? "not_needed" : issue.evidenceStatus,
      evidenceKind: lane === "app_only" ? null : issue.evidenceKind,
      nextAction,
    },
    activityActorId,
  );

  await repo.createActivityEvent({
    issueId,
    actorId: activityActorId,
    type: "issue_triage_lane_set",
    summary: `Triage lane manually set to ${lane}.`,
  });

  return updated;
}

export async function requestIssueEvidenceWorkflow(
  repo: TrackerRepository,
  issueId: string,
  kind: IssueEvidenceKind,
  actorId?: string,
): Promise<IssueRecord> {
  if (!issueEvidenceKinds.includes(kind)) {
    throw new ValidationError("Invalid evidence kind.", "evidenceKind");
  }

  const issue = await requireIssue(repo, issueId);
  const activityActorId = actorId ?? issue.createdById;
  const evidenceKind = resolveIssueEvidenceKind(issue, kind);
  const missing = missingIdentifiersForEvidence(issue, evidenceKind);
  const now = new Date();
  const status = missing.length > 0 ? "needs_identifiers" : "queued";
  const nextAction =
    missing.length > 0
      ? `Before ${evidenceKind} evidence lookup, add: ${missing.join(", ")}.`
      : evidenceKind === "reminder_alarm"
        ? "Reminder/alarm evidence queued: build Firestore trigger history and hit rate, identify likely matches from wording/time/title, then deepen to scan-due-alarms-staging and server playback only for plushie/device targets."
        : evidenceKind === "ssh_device_history"
        ? "Given Device Status backup queued: fetch device sessions from the 48 hours before the reported date, then build a source-traceable replay."
        : `Evidence lookup queued for ${evidenceKind}. Keep it bounded and source-traceable.`;

  const updated = await updateIssueWorkflow(
    repo,
    issueId,
    {
      triageLane: evidenceKind === "reminder_alarm"
        ? issue.deviceId
          ? "heavy_infra"
          : "evidence_lookup"
        : isServerLogEvidence(evidenceKind)
        ? "heavy_infra"
        : evidenceKind === "cloud_run"
          ? "infra_candidate"
          : "evidence_lookup",
      evidenceStatus: status,
      evidenceKind,
      evidenceRequestedAt: now,
      evidenceProcessingAt: null,
      evidenceReadyAt: null,
      evidenceError: null,
      evidenceSummary: null,
      nextAction,
      status: issue.status === "new" ? "triaging" : issue.status,
    },
    activityActorId,
  );

  await repo.createActivityEvent({
    issueId,
    actorId: activityActorId,
    type: "issue_evidence_requested",
    summary:
      missing.length > 0
        ? `Evidence ${evidenceKind} needs identifiers: ${missing.join(", ")}.`
        : `Evidence ${evidenceKind} queued.`,
  });

  return updated;
}

export async function claimNextIssueEvidenceWorkflow(repo: TrackerRepository): Promise<IssueEvidenceClaim | null> {
  const queued = (await repo.listIssues({ evidenceStatus: "queued" }))
    .filter((issue) => issue.evidenceStatus === "queued" && issue.evidenceKind)
    .sort((a, b) => {
      const aRequested = a.evidenceRequestedAt?.getTime() ?? 0;
      const bRequested = b.evidenceRequestedAt?.getTime() ?? 0;
      if (aRequested !== bRequested) return aRequested - bRequested;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });

  const issue = queued[0];
  if (!issue?.evidenceKind) return null;

  const processing = await repo.updateIssue(issue.id, {
    evidenceStatus: "processing",
    evidenceProcessingAt: new Date(),
    evidenceError: null,
  });

  await repo.createActivityEvent({
    issueId: issue.id,
    type: "issue_evidence_processing",
    summary: `Evidence ${issue.evidenceKind} claimed by automation.`,
  });

  return {
    issue: processing,
    evidenceKind: issue.evidenceKind,
    requiredIdentifiers: requiredIdentifiersForEvidence(issue.evidenceKind),
  };
}

export async function completeIssueEvidenceWorkflow(
  repo: TrackerRepository,
  issueId: string,
  input: { evidenceSummary: string; evidenceSources?: unknown },
): Promise<IssueRecord> {
  await requireIssue(repo, issueId);
  const summary = input.evidenceSummary.trim();
  if (!summary) {
    throw new ValidationError("Evidence summary is required.", "evidenceSummary");
  }

  const issue = await repo.updateIssue(issueId, {
    evidenceStatus: "ready",
    evidenceSummary: summary,
    evidenceSources: normalizeEvidenceSources(input.evidenceSources),
    evidenceReadyAt: new Date(),
    evidenceError: null,
  });

  await repo.createActivityEvent({
    issueId,
    type: "issue_evidence_ready",
    summary: `Evidence summary stored for ${issue.evidenceKind ?? "triage"}.`,
  });

  return issue;
}

export async function failIssueEvidenceWorkflow(
  repo: TrackerRepository,
  issueId: string,
  error: string,
): Promise<IssueRecord> {
  await requireIssue(repo, issueId);
  const message = error.trim() || "Evidence automation failed.";
  const issue = await repo.updateIssue(issueId, {
    evidenceStatus: "failed",
    evidenceError: message,
  });

  await repo.createActivityEvent({
    issueId,
    type: "issue_evidence_failed",
    summary: `Evidence lookup failed: ${message}`,
  });

  return issue;
}

export function missingIdentifiersForEvidence(issue: IssueRecord, kind: IssueEvidenceKind): string[] {
  const missing: string[] = [];
  if (kind === "user_device" && !issue.customerUserId && !issue.customerName && !issue.discordAuthorName) {
    missing.push("customer name, phone/user ID, or Discord reporter");
  }
  if (kind === "firestore" && !issue.customerUserId) missing.push("customer user ID or phone-number user doc path");
  if (kind === "reminder_alarm") {
    if (!issue.customerUserId) missing.push("customer user ID or phone-number user doc path");
  }
  if (kind === "gcs" && !issue.deviceId) missing.push("device MAC/device ID");
  if (kind === "cloud_run" && !issue.logWindowStart) missing.push("log window start");
  if (kind === "cloud_run" && !issue.logWindowEnd) missing.push("log window end");
  if (kind === "ssh_device_history" && !issue.deviceId) missing.push("device MAC/device ID");
  if (kind === "ssh") {
    if (!issue.customerUserId) missing.push("customer user ID or phone-number user doc path");
    if (!issue.deviceId) missing.push("device MAC/device ID");
    if (!issue.logWindowStart) missing.push("log window start");
    if (!issue.logWindowEnd) missing.push("log window end");
  }
  return missing;
}

export function requiredIdentifiersForEvidence(kind: IssueEvidenceKind): string[] {
  if (kind === "user_device") return ["customer name/phone/user ID or Discord reporter"];
  if (kind === "firestore") return ["customer user ID or phone-number user doc path"];
  if (kind === "reminder_alarm") {
    return [
      "customer user ID or phone-number user doc path",
      "device MAC/device ID only if plushie/server playback must be verified",
      "exact reminder/alarm schedule discovered from reminder collections",
    ];
  }
  if (kind === "gcs") return ["device MAC/device ID"];
  if (kind === "cloud_run") return ["log window start", "log window end"];
  if (kind === "ssh_device_history") return ["device MAC/device ID", "reportedAt / Notion reported date"];
  return ["customer user ID", "device MAC/device ID", "log window start", "log window end"];
}

function isServerLogEvidence(kind: IssueEvidenceKind): boolean {
  return kind === "ssh" || kind === "ssh_device_history";
}

function resolveIssueEvidenceKind(issue: IssueRecord, kind: IssueEvidenceKind): IssueEvidenceKind {
  if (kind === "ssh" && isReminderAlarmIssue(issue)) return "reminder_alarm";
  return kind;
}

async function requireIssue(repo: TrackerRepository, issueId: string): Promise<IssueRecord> {
  const issue = await repo.getIssue(issueId);
  if (!issue) {
    throw new ValidationError("Issue not found.", "issueId");
  }
  return issue;
}

function issueText(issue: IssueRecord): string {
  return [
    issue.title,
    issue.summary,
    issue.rawDiscordText ?? "",
    issue.nextAction ?? "",
    issue.productArea ?? "",
    issue.customerName ?? "",
    issue.discordAuthorName ?? "",
  ].join(" ");
}

function isReminderAlarmIssue(issue: IssueRecord): boolean {
  return /\b(reminder|reminders|alarm|alarms|timezone|time zone|notification|notify|schedule|scheduled|recurring|due time|trigger)\b/i.test(
    issueText(issue),
  );
}

function normalizeEvidenceSources(value: unknown): unknown {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "object") return value;
  if (typeof value === "string" && value.trim()) return [{ note: value.trim() }];
  return [];
}
