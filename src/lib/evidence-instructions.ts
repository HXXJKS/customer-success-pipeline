import type { IssueEvidenceKind, IssueRecord } from "@/lib/domain";

type EvidenceInstructionIssue = Pick<IssueRecord, "title" | "summary" | "rawDiscordText" | "nextAction"> &
  Partial<Pick<IssueRecord, "discordUrl" | "reportedAt" | "deviceId" | "customerUserId" | "timezone">>;

export function evidenceInstructions(kind: IssueEvidenceKind, issue?: EvidenceInstructionIssue): string {
  if (kind === "user_device") {
    return "Resolve the customer user/device identity using allowed metadata sources. Report whether identifiers were found; avoid private payloads.";
  }
  if (kind === "firestore") {
    return "Inspect only Firestore user-doc metadata and field keys/subcollection presence. Do not print reminder contents or private values.";
  }
  if (kind === "reminder_alarm") {
    return reminderAlarmInstructions(issue);
  }
  if (kind === "gcs") {
    return "Inspect only GCS error-log object metadata for the provided device prefix. Do not read or paste object contents.";
  }
  if (kind === "cloud_run") {
    return "Inspect only Cloud Run log metadata for the tight issue window. Do not include raw textPayload/jsonPayload values.";
  }
  if (kind === "ssh_device_history") {
    return sshDeviceHistoryInstructions(issue);
  }
  return sshEvidenceInstructions(issue);
}

function reminderAlarmInstructions(issue?: EvidenceInstructionIssue): string {
  return [
    "Run the specialized reminder/alarm troubleshooting flow. This is not a generic user-device lookup and not a generic SSH search.",
    slackSourceGuidance(issue),
    "Start from Firestore reminder/alarm schedule truth for the returned customerUserId. Inspect only the user doc fields needed for timezone/device correlation and the relevant reminder collections, including `users/{customerUserId}/reminders` and any alarm/reminder subcollection the user doc exposes. Do not print private reminder text, tokens, broad profile payloads, or unrelated reminder bodies.",
    "Collect past trigger history in a narrowed time range before doing deeper infrastructure work. Treat the source message timestamp/reportedAt as the report upper bound: wording like `finally went off`, `went off at 10pm`, or `did not trigger` should search occurrences at or before the customer message unless the customer explicitly describes a future event. Anchor the range from explicit customer wording first, such as `7am alarm`, `10pm`, a reminder title/label hint, or a mentioned delivery channel; otherwise use reportedAt as a recency anchor with a small bounded lookback/lookahead. If only alarms are mentioned, narrow to alarm/typeHint/target modes first. If a specific title/label hint is mentioned, narrow to matching label/title keys without printing private content.",
    "Identify the likely matching reminder/alarm by exact customer-local set time, exact UTC due/trigger time, typeHint/kind, title/label hint, deliveryChannel, targets, status, lastDelivered, lastOutcome, and lastProcessedUTC. Prefer explicit fields such as `nextOccurrenceUTC`, `scheduledAt`, `triggerAt`, `time`, `timezone`, `status`, `deliveryChannel`, `targets`, `lastDelivered`, and `lastOutcome`; if names differ, report the field keys used without dumping private values. If the current Firestore record was updated after the source message timestamp, state that the snapshot may be post-report state and use scheduler logs at the historical due/trigger times to verify what happened then.",
    "For the narrowed candidate set, compute a human-readable hit rate: expected due/trigger count, scheduler matched count, scheduler triggered count, skipped/failed count, app-delivered count, plushie-eligible count, plushie-delivered count, server-checked count, and server-playback-found count. This should let staff understand the past time range's success rate without reading raw JSON.",
    reminderAlarmWindowGuidance(issue),
    "Only query Cloud Run scheduler logs for service `scan-due-alarms-staging` when the narrowed Firestore candidate's `deliveryChannel` or `targets` includes plushie/device delivery, or when the target is ambiguous but likely plushie from the issue wording. Bound it around the Firestore-derived UTC due time. Report whether the scheduler saw, selected, skipped, errored, or triggered the candidate reminder/alarm. Include timestamp/severity/service metadata and redacted event classes only; do not paste textPayload/jsonPayload bodies.",
    "Only query staging server logs for `current-server-1` when `deliveryChannel` or `targets` includes plushie/device delivery and a deviceId is available. Use deviceId/MAC as the primary filter, customerUserId/reminder id as secondary correlates when safe, and extract only event classes needed to answer whether audio/transcript/playback was sent to the user/device. If the candidate is app/phone-only, stop after Firestore history and summarize app/notification evidence without server-log scanning. If target/channel is missing, report unknown target and ask for channel confirmation instead of broad logs.",
    "For historical staging playback checks, inspect retained app logs before declaring Docker logs unavailable: search `/srv/staging/current/main/xiaozhi-server/tmp/server*.log`, including rotated `server.YYYY-MM-DD_HH-MM-SS_*.log` files and current `server.log`, with the derived UTC/server-log window plus deviceId, compact MAC, customerUserId, and reminder/alarm id filters. Use `docker logs --since ... --until ... current-server-1` for the current container window, and use Cloud Logging as supplemental evidence rather than the only fallback. Report retained-log file path, mtime/size, timestamp-window match count, device/user/alarm match count, and whether missing playback lines mean no retained server connection/playback evidence versus true log retention unavailable.",
    "Verify the staging host/log timezone before comparing scheduler UTC timestamps to retained app log timestamps, and do not double-convert. If retained logs show a same-device alarm session outside the expected derived window, report it separately as a nearby or anomalous session instead of merging it into the scheduler hit rate.",
    "For playback evidence, include transcriptTurns for bounded assistant/Fish/TTS/system-send events and attach audioArtifacts only when a real playable user ASR or assistant/Fish TTS file/URL is available. SourcePath alone is trace metadata, not playable audio.",
    "If Firestore has no candidate due time, stop after the schedule check and complete with insufficient evidence instead of broad-scanning Cloud Run or server logs.",
    "If the scheduler triggered but server playback is missing, separate scheduler success from device delivery failure. If server playback was sent but the customer reports no audio, separate server send evidence from device-side playback confirmation.",
    "Store structured evidenceSources as `reminder_alarm_reproduction` with `narrowing`, `triggerHistory`, `hitRates`, `likelyMatches`, `deepeningDecision`, `scheduleRecords`, `schedulerEvents`, `serverPlayback`, `transcriptTurns`, `audioArtifacts`, `queries`, `coverage`, and redaction notes.",
    "The evidenceSummary should be short and use these exact sections: `Reminder/alarm verdict`, `User schedule source`, `Scheduler trigger`, `Device playback/transcript`, `What remains unknown`, `Recommended next action`, and `Traceable sources`.",
    "Redact payloads, full reminder contents, full conversations, tokens, unrelated user fields, and broad logs. Preserve exact times, timezone labels, source names, match counts, hit rates, likely-match reasoning, deepening decisions, and verdicts.",
  ].join(" ");
}

function sshEvidenceInstructions(issue?: EvidenceInstructionIssue): string {
  return [
    "Run bounded SSH/docker server-log triage only when customerUserId, deviceId, logWindowStart, and logWindowEnd are present.",
    "Treat deviceId/MAC as the primary filter and customerUserId as a secondary correlate.",
    "On the staging host, use sifter-style Linux filtering against current-server-1 logs for the exact device/user/time window; prefer the host's `sifter` command if available, otherwise use `docker logs --since ... --until ... current-server-1` piped through fixed-string device/user filters and a small case-insensitive symptom keyword filter.",
    "This lane is reproduction-first: reconstruct what happened in time order before giving advice. The summary should be short and should start with `Reproduction verdict: supported | contradicted | insufficient`, then list the window, device/user filters, a compact what-happened timeline, audio coverage, remaining unknowns, and one recommended next action.",
    "Store structured replay data in evidenceSources as a `ssh_server_log_reproduction` entry whenever possible. Include `transcriptTurns` for every bounded user, assistant, fish/TTS, system/listen, dropped/overlap, and session-end event that explains the reported symptom. Each turn should include id, role, speaker when useful, sessionId, turnIndex when known, timestamp, eventType, transcript or redacted sourceLine, audioArtifactId when audio is attached, and audioUnavailableReason when expected audio is missing.",
    "Attach `audioArtifacts` for every downloadable/listenable turn as much as possible, including user ASR and assistant/Fish TTS. Each artifact should include id, label, role, sessionId, turnIndex, timestamp, transcript, mimeType, fileName, sourcePath, sizeBytes, and one playable field: downloadUrl, url, dataUrl, or dataBase64. SourcePath alone is only trace metadata, not playable audio.",
    symptomSifterGuidance(issue),
    "If the tight window has no device hits, expand the same device-first query only to a bounded recent history window and state the expansion used.",
    "Return traceable commands/query labels, source host/container, window, match counts, timestamps, matched event classes, transcript/audio coverage counts, and whether the log evidence supports, contradicts, or fails to prove the reported symptom.",
    "Redact payloads, full conversations, tokens, reminder contents, and private values; summarize log classes instead of pasting raw bodies.",
  ].join(" ");
}

function sshDeviceHistoryInstructions(issue?: EvidenceInstructionIssue): string {
  return [
    "Run the backup Given Device Status server-log replay mode only when a strict timestamp window is missing or did not produce sufficient messages.",
    "This mode requires deviceId/MAC and uses the issue's reportedAt/Notion reported date as the upper bound. CustomerUserId is useful for correlation but not required.",
    deviceHistoryWindowGuidance(issue),
    "Fetch all sessions for the exact deviceId/MAC in that backup window. Identify session-created, listen start/stop, ASR archive, user transcript, assistant/LLM/TTS transcript, dropped/overlap, reminder/alarm rule-out, disconnect, and session-end lines.",
    "Rank candidate sessions by relevance to the issue text: random/unsolicited speaking, conversation interruption, false activation, ASR misrecognition, dropped user query while LLM busy, next_starter on auto-listen, reminder/alarm absence, and customer/device/user matches.",
    "Return a compact session index first, then a reproduction replay for the top one to three sessions with enough signal. Do not dump every session.",
    "Store structured evidenceSources as `ssh_device_history_reproduction` with `sessionCandidates`, `selectedSessions`, `transcriptTurns`, `audioArtifacts`, `unavailableAudio`, `queries`, `coverage`, and redaction notes.",
    "For user audio, prefer archived ASR paths from `已归档ASR音频文件` under `/opt/xiaozhi-esp32-server/data/asr_archive/YYYY-MM-DD/<session_id>/...`; attach playable dataBase64/url/downloadUrl only for bounded suspect clips.",
    "For assistant/Fish audio, search for any stable TTS path, archive path, download URL, or audio file near Fish/TTS/sendAudio lines. Attach when real; otherwise include assistant transcript turns with audioUnavailableReason.",
    "The evidenceSummary should be short and start with `Backup mode: Given Device Status`, then include `48h window`, `Sessions found`, `Selected replay`, `Transcript/audio coverage`, `What remains unknown`, and `Recommended next action`.",
    "Redact payloads, full conversations, tokens, reminder contents, private values, broad logs, and unrelated sessions.",
  ].join(" ");
}

function deviceHistoryWindowGuidance(issue?: EvidenceInstructionIssue): string {
  if (!issue?.reportedAt) {
    return "Compute the backup window as 48 hours before the returned `issue.reportedAt` through `issue.reportedAt`; if reportedAt is missing, fail with a clear missing-date summary rather than broad-scanning.";
  }

  const reportedAt = issue.reportedAt;
  const start = new Date(reportedAt.getTime() - 48 * 60 * 60 * 1000);
  return `Use this backup window: ${start.toISOString()} through ${reportedAt.toISOString()} (48 hours before reportedAt). If reportedAt was imported from a date-only Notion value, state that the timestamp is the dashboard's normalized value and use it consistently.`;
}

function reminderAlarmWindowGuidance(issue?: EvidenceInstructionIssue): string {
  const timezone = issue?.timezone ? ` The issue timezone is ${issue.timezone}; use it to label customer-local times.` : "";
  if (issue?.reportedAt) {
    return `Use the issue reportedAt/source message timestamp value ${issue.reportedAt.toISOString()} as a recency anchor and upper bound when multiple reminders/alarms exist, but derive the actual log window from Firestore due/trigger fields rather than assuming reportedAt is the due time.${timezone}`;
  }
  return `If multiple reminders/alarms exist, pick candidates by newest active/due records and any time hints in the issue text, then derive the actual log window from Firestore due/trigger fields.${timezone}`;
}

function slackSourceGuidance(issue?: EvidenceInstructionIssue): string {
  if (!issue?.discordUrl?.includes("slack.com/archives/")) {
    return "Use the returned issue title, summary, rawDiscordText, and nextAction as the customer wording source.";
  }

  return "The issue source URL is a Slack archive link. If Slack access is available, read the linked Slack parent/thread first and extract the quoted original customer wording plus the Slack message timestamp/timezone before deriving the reminder/alarm candidates. Use that Slack text as issue source context and timestamp anchor, but do not broaden to unrelated Slack search.";
}

function symptomSifterGuidance(issue?: EvidenceInstructionIssue): string {
  const text = [
    issue?.title,
    issue?.summary,
    issue?.rawDiscordText,
    issue?.nextAction,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/(random|unsolicited|interrupt|conversation|talk|talking|speak|speaking|dialogue|chime|voice activation|false activation)/.test(text)) {
    return "For random speaking, unsolicited dialogue, interruption, chime, or false-activation symptoms, build the sifter keyword set from the issue and include terms around talk/speaking, interrupt, random/unsolicited, conversation/session, wake/listening, ASR/VAD, TTS/audio, websocket/message events, dropped/overlap, and scheduler/reminder/alarm only as a rule-out for scheduled playback. Extract a bounded replay around the suspect cluster: trigger lines, listen state/mode, User ASR/transcript turns, Assistant/LLM response turns, Fish/TTS playback turns, dropped/overlap warnings, and session end counts. For user audio, prefer archived ASR paths from `已归档ASR音频文件` under `/opt/xiaozhi-esp32-server/data/asr_archive/YYYY-MM-DD/<session_id>/...` instead of temporary `tmp/asr_base_*.wav` paths. For assistant/Fish audio, search for any logged stable TTS path, archive path, download URL, or file handle near the Fish/TTS success lines; attach it when real, and otherwise add audioUnavailableReason explaining that only transcript/log text was available. Do not paste whole raw conversations; keep the replay around the suspect cluster and redact identifiers, secrets, and unrelated profile payloads.";
  }

  if (/(reminder|alarm|schedule|trigger|fire|notify|notification)/.test(text)) {
    return "For reminder/alarm symptoms, build the sifter keyword set from the issue and include scheduler/reminder/alarm delivery terms, channel/target terms, due-time/user-timezone terms, and device playback/message-send terms.";
  }

  return "Build the sifter keyword set from the issue title, summary, raw customer text, and next action; do not use broad full-log reads when a device-specific query is possible.";
}
