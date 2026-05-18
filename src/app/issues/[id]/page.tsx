import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlarmClock,
  ArrowLeft,
  BotMessageSquare,
  Cloud,
  Database,
  ExternalLink,
  GitBranch,
  HelpCircle,
  Plus,
  Save,
  SearchCheck,
  Server,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  createNoteAction,
  createTaskAction,
  deleteIssueAction,
  issueTriageAction,
  requestIssueAiSuggestionAction,
  updateIssueAction,
} from "@/app/actions";
import { BucketSelect, OwnerSelect, PrioritySelect, StatusSelect } from "@/components/forms";
import { StatusPill } from "@/components/status-pill";
import { requireUser } from "@/lib/auth";
import {
  collectEvidenceAudioArtifacts,
  collectEvidenceConversationTurns,
  evidenceConversationTurnAudioArtifact,
  evidenceAudioSrc,
  redactedEvidenceSources,
  type EvidenceAudioArtifact,
  type EvidenceConversationTurn,
} from "@/lib/evidence-audio";
import {
  issueEvidenceKindLabels,
  issueEvidenceStatusLabels,
  issueTriageLaneLabels,
  productAreaOptions,
  type IssueEvidenceKind,
} from "@/lib/domain";
import { getRepository } from "@/lib/prisma-repository";
import {
  collectReminderAlarmReports,
  type ReminderAlarmReport,
  type ReminderAlarmTriggerRow,
} from "@/lib/reminder-alarm-evidence";

export default async function IssueDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireUser();
  const { id } = await params;
  const pageParams = await searchParams;
  const repo = getRepository();
  const [issue, users] = await Promise.all([repo.getIssue(id), repo.listUsers()]);

  if (!issue) notFound();

  const isAiWorking =
    issue.aiSuggestionStatus === "requested" || issue.aiSuggestionStatus === "processing";
  const isEvidenceWorking = issue.evidenceStatus === "queued" || issue.evidenceStatus === "processing";
  const evidenceAudioArtifacts = collectEvidenceAudioArtifacts(issue.evidenceSources);
  const evidenceConversationTurns = collectEvidenceConversationTurns(issue.evidenceSources);
  const replayAudioArtifactIds = new Set(
    evidenceConversationTurns
      .map((turn) => evidenceConversationTurnAudioArtifact(turn, evidenceAudioArtifacts)?.id)
      .filter((value): value is string => Boolean(value)),
  );
  const standaloneEvidenceAudioArtifacts = evidenceConversationTurns.length
    ? evidenceAudioArtifacts.filter((artifact) => !replayAudioArtifactIds.has(artifact.id))
    : evidenceAudioArtifacts;
  const reminderAlarmReports = collectReminderAlarmReports(issue.evidenceSources);
  const isDeleteConfirming = pageParams.delete === "confirm";

  return (
    <>
      <header className="page-header">
        <div>
          <Link className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-[#2f6f73]" href="/issues">
            <ArrowLeft size={15} aria-hidden="true" />
            Issue Inbox
          </Link>
          <h1 className="page-title">{issue.title}</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusPill value={issue.status} />
            <StatusPill value={issue.priority} />
            {issue.customerWaiting ? <StatusPill value="waiting" /> : null}
            {issue.productArea ? <span className="pill">{issue.productArea}</span> : null}
            <StatusPill value={issue.triageLane} />
            <StatusPill value={issue.evidenceStatus} />
          </div>
        </div>
        <a className="btn btn-secondary" href={issue.discordUrl} target="_blank" rel="noreferrer">
          <ExternalLink size={16} aria-hidden="true" />
          Discord Source
        </a>
      </header>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="grid gap-6">
          <section className="panel panel-pad">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Customer facts</h2>
              <span className="text-xs font-semibold uppercase text-slate-500">Discord source</span>
            </div>
            <dl className="grid gap-4 md:grid-cols-3">
              <div>
                <dt className="field-label">Customer</dt>
                <dd>{issue.customerName ?? "Unknown"}</dd>
              </div>
              <div>
                <dt className="field-label">Reporter</dt>
                <dd>{issue.discordAuthorName ?? "Unknown"}</dd>
              </div>
              <div>
                <dt className="field-label">Channel</dt>
                <dd>{issue.discordChannelName ?? "Unknown"}</dd>
              </div>
            </dl>
            <div className="mt-5">
              <div className="field-label mb-1">Summary</div>
              <p className="whitespace-pre-wrap text-sm leading-6">{issue.summary}</p>
            </div>
          </section>

          <section className="panel panel-pad">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Evidence identifiers</h2>
              <span className="text-xs font-semibold uppercase text-slate-500">Log access gates</span>
            </div>
            <form action={updateIssueAction} className="grid gap-4">
              <input type="hidden" name="issueId" value={issue.id} />
              <input type="hidden" name="returnTo" value={`/issues/${issue.id}`} />
              <div className="grid gap-4 md:grid-cols-3">
                <label className="field">
                  <span className="field-label">Customer user ID / phone path</span>
                  <input className="input" name="customerUserId" defaultValue={issue.customerUserId ?? ""} />
                </label>
                <label className="field">
                  <span className="field-label">Device ID / MAC</span>
                  <input className="input" name="deviceId" defaultValue={issue.deviceId ?? ""} />
                </label>
                <label className="field">
                  <span className="field-label">Timezone</span>
                  <input className="input" name="timezone" defaultValue={issue.timezone ?? ""} />
                </label>
                <label className="field">
                  <span className="field-label">App version</span>
                  <input className="input" name="appVersion" defaultValue={issue.appVersion ?? ""} />
                </label>
                <label className="field">
                  <span className="field-label">Firmware version</span>
                  <input className="input" name="firmwareVersion" defaultValue={issue.firmwareVersion ?? ""} />
                </label>
                <div className="grid gap-3 md:col-span-3 md:grid-cols-2">
                  <label className="field">
                    <span className="field-label">Log window start</span>
                    <input
                      className="input"
                      name="logWindowStart"
                      type="datetime-local"
                      defaultValue={formatDateTimeInput(issue.logWindowStart)}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Log window end</span>
                    <input
                      className="input"
                      name="logWindowEnd"
                      type="datetime-local"
                      defaultValue={formatDateTimeInput(issue.logWindowEnd)}
                    />
                  </label>
                </div>
              </div>
              <div className="flex justify-end">
                <button className="btn btn-secondary" type="submit">
                  <Save size={16} aria-hidden="true" />
                  Save Identifiers
                </button>
              </div>
            </form>
          </section>

          <section className="panel panel-pad">
            <h2 className="mb-4 font-bold">Triage scratchpad</h2>
            <form action={updateIssueAction} className="grid gap-4">
              <input type="hidden" name="issueId" value={issue.id} />
              <input type="hidden" name="returnTo" value={`/issues/${issue.id}`} />
              <div className="grid gap-4 md:grid-cols-2">
                <label className="field md:col-span-2">
                  <span className="field-label">Paste dump</span>
                  <textarea
                    className="textarea min-h-44"
                    name="rawDiscordText"
                    defaultValue={issue.rawDiscordText ?? ""}
                    placeholder="Paste customer text, repro notes, server log snippets, firmware clues, screenshots OCR, and anything else from triage."
                  />
                </label>
                <label className="field md:col-span-2">
                  <span className="field-label">Customer summary</span>
                  <textarea className="textarea" name="summary" defaultValue={issue.summary} />
                </label>
                <label className="field">
                  <span className="field-label">Title</span>
                  <input className="input" name="title" defaultValue={issue.title} />
                </label>
                <label className="field">
                  <span className="field-label">Product area</span>
                  <select name="productArea" defaultValue={issue.productArea ?? ""} className="select">
                    <option value="">Unspecified</option>
                    {productAreaOptions.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">Status</span>
                  <StatusSelect defaultValue={issue.status} />
                </label>
                <label className="field">
                  <span className="field-label">Priority</span>
                  <PrioritySelect defaultValue={issue.priority} />
                </label>
                <label className="field">
                  <span className="field-label">Owner</span>
                  <OwnerSelect users={users} defaultValue={issue.ownerId} />
                </label>
                <label className="flex items-end gap-2 text-sm font-semibold text-slate-700">
                  <input type="hidden" name="customerWaitingPresent" value="true" />
                  <input name="customerWaiting" type="checkbox" defaultChecked={issue.customerWaiting} />
                  Customer waiting
                </label>
                <label className="field md:col-span-2">
                  <span className="field-label">Root cause or next action</span>
                  <textarea
                    className="textarea"
                    name="nextAction"
                    defaultValue={issue.nextAction ?? ""}
                    placeholder="Working root cause, what evidence is missing, and the next support or engineering action."
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button className="btn btn-primary" type="submit">
                  <Save size={16} aria-hidden="true" />
                  Save Issue
                </button>
              </div>
            </form>
          </section>

          <section className="panel panel-pad">
            <h2 className="mb-4 font-bold">Internal notes</h2>
            <form action={createNoteAction} className="mb-5 grid gap-3">
              <input type="hidden" name="issueId" value={issue.id} />
              <textarea className="textarea" name="body" required />
              <div className="flex justify-end">
                <button className="btn btn-secondary" type="submit">
                  <Plus size={16} aria-hidden="true" />
                  Add Note
                </button>
              </div>
            </form>
            <div className="divide-y divide-slate-100">
              {issue.notes?.length ? (
                issue.notes.map((note) => (
                  <article key={note.id} className="py-4">
                    <div className="mb-1 text-sm muted">
                      {note.createdBy?.name ?? "Team"} · {formatDate(note.createdAt)}
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-6">{note.body}</p>
                    {note.promotedTask ? (
                      <div className="mt-2">
                        <StatusPill value={note.promotedTask.bucket} />
                      </div>
                    ) : null}
                  </article>
                ))
              ) : (
                <div className="text-sm muted">No notes yet.</div>
              )}
            </div>
          </section>
        </div>

        <aside className="grid content-start gap-6">
          <section className="panel panel-pad">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Triage lane</h2>
              <StatusPill value={issue.triageLane} />
            </div>
            <div className="grid gap-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="field-label">Lane</span>
                <span className="muted">{issueTriageLaneLabels[issue.triageLane]}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="field-label">Confidence</span>
                <span className="muted">
                  {issue.triageConfidence === null ? "Manual/unknown" : `${Math.round(issue.triageConfidence * 100)}%`}
                </span>
              </div>
              {issue.triageReason ? (
                <div>
                  <div className="field-label">Reason</div>
                  <p className="mt-1 whitespace-pre-wrap muted">{issue.triageReason}</p>
                </div>
              ) : null}
            </div>
            <div className="mt-4 grid gap-2">
              <TriageIntentButton issueId={issue.id} intent="classify" label="Classify Default Lane" icon="classify" />
              <TriageIntentButton issueId={issue.id} intent="kb" label="Run KB Draft" icon="kb" />
              <TriageIntentButton issueId={issue.id} intent="needs_clarification" label="Ask Missing Info" icon="clarify" />
              <TriageIntentButton issueId={issue.id} intent="app_only" label="Mark Handled By App" icon="app" />
              <TriageIntentButton issueId={issue.id} intent="human_review" label="Human Review" icon="human" />
            </div>
          </section>

          <section className="panel panel-pad">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Evidence lane</h2>
              <StatusPill value={issue.evidenceStatus} />
            </div>
            <div className="grid gap-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="field-label">Status</span>
                <span className="muted">{issueEvidenceStatusLabels[issue.evidenceStatus]}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="field-label">Kind</span>
                <span className="muted">
                  {issue.evidenceKind ? issueEvidenceKindLabels[issue.evidenceKind] : "None"}
                </span>
              </div>
              {issue.evidenceRequestedAt ? (
                <div className="flex items-center justify-between">
                  <span className="field-label">Requested</span>
                  <span className="muted">{formatDate(issue.evidenceRequestedAt)}</span>
                </div>
              ) : null}
              {issue.evidenceReadyAt ? (
                <div className="flex items-center justify-between">
                  <span className="field-label">Ready</span>
                  <span className="muted">{formatDate(issue.evidenceReadyAt)}</span>
                </div>
              ) : null}
            </div>
            <div className="mt-4 grid gap-2">
              <EvidenceButton issueId={issue.id} kind="user_device" label="Lookup User/Device" icon="database" disabled={isEvidenceWorking} />
              <EvidenceButton issueId={issue.id} kind="firestore" label="Check Firestore User Doc" icon="database" disabled={isEvidenceWorking} />
              <EvidenceButton issueId={issue.id} kind="reminder_alarm" label="Reminder/Alarm Triage" icon="alarm" disabled={isEvidenceWorking} />
              <EvidenceButton issueId={issue.id} kind="gcs" label="Check Device Error Logs" icon="cloud" disabled={isEvidenceWorking} />
              <EvidenceButton issueId={issue.id} kind="cloud_run" label="Check Cloud Run Logs" icon="cloud" disabled={isEvidenceWorking} />
              <EvidenceButton issueId={issue.id} kind="ssh" label="Run Server Log Triage" icon="server" disabled={isEvidenceWorking} />
              <EvidenceButton issueId={issue.id} kind="ssh_device_history" label="Given Device Status" icon="server" disabled={isEvidenceWorking} />
            </div>
            {issue.evidenceSummary ? (
              <article className="mt-4 rounded-md border border-line bg-slate-50 p-3">
                <div className="field-label mb-2">Evidence summary</div>
                <p className="whitespace-pre-wrap text-sm leading-6">{issue.evidenceSummary}</p>
                {reminderAlarmReports.length ? (
                  <ReminderAlarmReports reports={reminderAlarmReports} />
                ) : null}
                {evidenceConversationTurns.length ? (
                  <EvidenceConversationReplay
                    issueId={issue.id}
                    turns={evidenceConversationTurns}
                    audioArtifacts={evidenceAudioArtifacts}
                  />
                ) : null}
                {standaloneEvidenceAudioArtifacts.length ? (
                  <EvidenceAudioArtifacts issueId={issue.id} artifacts={standaloneEvidenceAudioArtifacts} />
                ) : null}
                <div className="field-label mt-3">Traceable sources</div>
                <pre className="mt-1 max-h-36 overflow-auto whitespace-pre-wrap text-xs muted">
                  {formatEvidenceSources(issue.evidenceSources)}
                </pre>
              </article>
            ) : null}
            {issue.evidenceError ? (
              <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <div className="field-label">Last evidence failure</div>
                <p className="mt-1 text-xs">{issue.evidenceError}</p>
              </div>
            ) : null}
          </section>

          <section className="panel panel-pad">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">AI suggestion</h2>
              <span className="pill">{humanize(issue.aiSuggestionStatus)}</span>
            </div>
            <div className="grid gap-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="field-label">Status</span>
                <span className="muted">{issue.aiSuggestionStatus.replace("_", " ")}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="field-label">Requests</span>
                <span className="muted">{issue.aiSuggestionRequestCount}</span>
              </div>
              {issue.aiSuggestionRequestedAt ? (
                <div className="flex items-center justify-between">
                  <span className="field-label">Requested at</span>
                  <span className="muted">{formatDate(issue.aiSuggestionRequestedAt)}</span>
                </div>
              ) : null}
              {issue.aiSuggestionReadyAt ? (
                <div className="flex items-center justify-between">
                  <span className="field-label">Ready at</span>
                  <span className="muted">{formatDate(issue.aiSuggestionReadyAt)}</span>
                </div>
              ) : null}
              {issue.aiSuggestionProcessingAt ? (
                <div className="flex items-center justify-between">
                  <span className="field-label">Processing at</span>
                  <span className="muted">{formatDate(issue.aiSuggestionProcessingAt)}</span>
                </div>
              ) : null}
            </div>
            <form action={requestIssueAiSuggestionAction} className="mt-4">
              <input type="hidden" name="issueId" value={issue.id} />
              <button
                className={isAiWorking ? "btn btn-ghost" : "btn btn-secondary"}
                type="submit"
                disabled={isAiWorking}
              >
                <BotMessageSquare size={16} aria-hidden="true" />
                {isAiWorking ? "Suggestion in progress" : "Request AI Suggestion"}
              </button>
            </form>
            {issue.aiSuggestionText ? (
              <article className="mt-4 rounded-md border border-line bg-slate-50 p-3">
                <div className="field-label mb-2">Draft response</div>
                <p className="whitespace-pre-wrap text-sm leading-6">{issue.aiSuggestionText}</p>
              </article>
            ) : null}
            {issue.aiSuggestionError ? (
              <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <div className="field-label">Last failure</div>
                <p className="mt-1 text-xs">{issue.aiSuggestionError}</p>
              </div>
            ) : null}
          </section>

          <section className="panel panel-pad">
            <h2 className="mb-4 font-bold">Linked tasks</h2>
            <form action={createTaskAction} className="mb-5 grid gap-3">
              <input type="hidden" name="issueId" value={issue.id} />
              <label className="field">
                <span className="field-label">Title</span>
                <input className="input" name="title" required />
              </label>
              <label className="field">
                <span className="field-label">Bucket</span>
                <BucketSelect defaultValue="next_week" />
              </label>
              <label className="field">
                <span className="field-label">Owner</span>
                <OwnerSelect users={users} />
              </label>
              <label className="field">
                <span className="field-label">Target week</span>
                <input className="input" name="targetWeek" type="week" />
              </label>
              <textarea className="textarea" name="description" placeholder="Task details" />
              <button className="btn btn-secondary" type="submit">
                <Plus size={16} aria-hidden="true" />
                Add Task
              </button>
            </form>
            <div className="grid gap-3">
              {issue.tasks?.length ? (
                issue.tasks.map((task) => (
                  <div key={task.id} className="rounded-md border border-line p-3">
                    <div className="mb-2 flex flex-wrap gap-2">
                      <StatusPill value={task.bucket} />
                      <StatusPill value={task.status} />
                    </div>
                    <div className="font-semibold">{task.title}</div>
                    <div className="mt-1 text-sm muted">{task.owner?.name ?? "Unassigned"}</div>
                  </div>
                ))
              ) : (
                <div className="text-sm muted">No linked tasks.</div>
              )}
            </div>
          </section>

          <section className="panel panel-pad">
            <h2 className="mb-4 font-bold">Activity</h2>
            <div className="grid gap-3">
              {issue.activityEvents?.length ? (
                issue.activityEvents.map((event) => (
                  <div key={event.id} className="border-l-2 border-[#2f6f73] pl-3">
                    <div className="text-sm font-semibold">{event.summary}</div>
                    <div className="text-xs muted">
                      {event.actor?.name ?? "System"} · {formatDate(event.createdAt)}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-sm muted">No activity yet.</div>
              )}
            </div>
          </section>

          <DeleteIssuePanel issueId={issue.id} issueTitle={issue.title} confirming={isDeleteConfirming} />
        </aside>
      </div>
    </>
  );
}

function DeleteIssuePanel({
  issueId,
  issueTitle,
  confirming,
}: {
  issueId: string;
  issueTitle: string;
  confirming: boolean;
}) {
  return (
    <section className="panel panel-pad border-red-200 bg-red-50">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-bold text-red-900">Delete issue</h2>
        <Trash2 size={17} className="text-red-700" aria-hidden="true" />
      </div>
      {!confirming ? (
        <div className="grid gap-3">
          <p className="text-sm leading-6 text-red-800">
            Deletion is permanent and removes the issue from the inbox.
          </p>
          <Link className="btn btn-secondary w-full" href={`/issues/${issueId}?delete=confirm`}>
            <ShieldAlert size={16} aria-hidden="true" />
            Prepare Delete
          </Link>
        </div>
      ) : (
        <form action={deleteIssueAction} className="grid gap-3">
          <input type="hidden" name="issueId" value={issueId} />
          <p className="text-sm leading-6 text-red-800">
            Type DELETE to permanently remove this issue.
          </p>
          <div className="rounded-md border border-red-200 bg-white p-2 text-xs font-semibold text-red-900">
            {issueTitle}
          </div>
          <label className="field">
            <span className="field-label text-red-900">Confirmation</span>
            <input className="input" name="confirmDelete" placeholder="DELETE" autoComplete="off" required />
          </label>
          <div className="grid gap-2">
            <button className="btn w-full border-red-700 bg-red-700 text-white" type="submit">
              <Trash2 size={16} aria-hidden="true" />
              Delete Permanently
            </button>
            <Link className="btn btn-secondary w-full" href={`/issues/${issueId}`}>
              Cancel
            </Link>
          </div>
        </form>
      )}
    </section>
  );
}

function TriageIntentButton({
  issueId,
  intent,
  label,
  icon,
}: {
  issueId: string;
  intent: string;
  label: string;
  icon: "app" | "classify" | "clarify" | "human" | "kb";
}) {
  return (
    <form action={issueTriageAction}>
      <input type="hidden" name="issueId" value={issueId} />
      <input type="hidden" name="intent" value={intent} />
      <button className="btn btn-secondary w-full justify-start" type="submit">
        {triageIcon(icon)}
        {label}
      </button>
    </form>
  );
}

function EvidenceButton({
  issueId,
  kind,
  label,
  icon,
  disabled,
}: {
  issueId: string;
  kind: IssueEvidenceKind;
  label: string;
  icon: "alarm" | "cloud" | "database" | "server";
  disabled?: boolean;
}) {
  return (
    <form action={issueTriageAction}>
      <input type="hidden" name="issueId" value={issueId} />
      <input type="hidden" name="intent" value="request_evidence" />
      <input type="hidden" name="evidenceKind" value={kind} />
      <button className={disabled ? "btn btn-ghost w-full justify-start" : "btn btn-secondary w-full justify-start"} type="submit" disabled={disabled}>
        {evidenceIcon(icon)}
        {label}
      </button>
    </form>
  );
}

function triageIcon(icon: "app" | "classify" | "clarify" | "human" | "kb") {
  if (icon === "classify") return <GitBranch size={16} aria-hidden="true" />;
  if (icon === "kb") return <SearchCheck size={16} aria-hidden="true" />;
  if (icon === "clarify") return <HelpCircle size={16} aria-hidden="true" />;
  if (icon === "app") return <ShieldAlert size={16} aria-hidden="true" />;
  return <BotMessageSquare size={16} aria-hidden="true" />;
}

function evidenceIcon(icon: "alarm" | "cloud" | "database" | "server") {
  if (icon === "alarm") return <AlarmClock size={16} aria-hidden="true" />;
  if (icon === "cloud") return <Cloud size={16} aria-hidden="true" />;
  if (icon === "server") return <Server size={16} aria-hidden="true" />;
  return <Database size={16} aria-hidden="true" />;
}

function ReminderAlarmReports({ reports }: { reports: ReminderAlarmReport[] }) {
  return (
    <div className="mt-4 grid gap-4 rounded-md border border-line bg-white p-3">
      <div className="field-label">Reminder/alarm trigger history</div>
      {reports.map((report, index) => (
        <div key={`${report.windowLabel ?? "reminder-alarm"}-${index}`} className="grid gap-3">
          <div className="grid gap-2 text-xs muted">
            {report.narrowingReason ? (
              <div>
                <span className="font-semibold text-slate-700">Narrowing: </span>
                {report.narrowingReason}
              </div>
            ) : null}
            {report.windowLabel ? (
              <div>
                <span className="font-semibold text-slate-700">Window: </span>
                {report.windowLabel}
              </div>
            ) : null}
            {report.timezone ? (
              <div>
                <span className="font-semibold text-slate-700">Timezone: </span>
                {report.timezone}
              </div>
            ) : null}
          </div>
          <ReminderAlarmHitRate report={report} />
          <ReminderAlarmTriggerTable rows={report.triggerHistory} />
        </div>
      ))}
    </div>
  );
}

function ReminderAlarmHitRate({ report }: { report: ReminderAlarmReport }) {
  const stats = [
    ["Candidates", report.hitRate.totalCandidates],
    ["Scheduler matched", report.hitRate.schedulerMatched],
    ["Triggered", report.hitRate.schedulerTriggered],
    ["Skipped/failed", report.hitRate.skipped],
    ["Plushie eligible", report.hitRate.plushieEligible],
    ["App delivered", report.hitRate.appDelivered],
    ["Plushie delivered", report.hitRate.plushieDelivered],
    ["Server playback", report.hitRate.serverPlaybackFound],
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stats.map(([label, value]) => (
        <div key={label} className="rounded-md border border-line bg-slate-50 p-2">
          <div className="text-[10px] font-bold uppercase text-slate-500">{label}</div>
          <div className="mt-1 text-sm font-semibold text-slate-800">{value}</div>
        </div>
      ))}
    </div>
  );
}

function ReminderAlarmTriggerTable({ rows }: { rows: ReminderAlarmTriggerRow[] }) {
  if (!rows.length) {
    return <div className="rounded-md border border-line bg-slate-50 p-3 text-xs muted">No trigger rows were stored.</div>;
  }

  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
        <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
          <tr>
            <th className="px-3 py-2">Candidate</th>
            <th className="px-3 py-2">Due time</th>
            <th className="px-3 py-2">Target</th>
            <th className="px-3 py-2">Scheduler</th>
            <th className="px-3 py-2">Server</th>
            <th className="px-3 py-2">Verdict</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="px-3 py-2 align-top">
                <div className="font-semibold text-slate-800">{row.label ?? shortId(row.id)}</div>
                <div className="muted">
                  {[row.kind, row.status, row.matchReason].filter(Boolean).join(" · ")}
                </div>
              </td>
              <td className="px-3 py-2 align-top">
                <div>{row.scheduledLocal ?? "Unknown local time"}</div>
                {row.scheduledUtc ? <div className="muted">{row.scheduledUtc}</div> : null}
              </td>
              <td className="px-3 py-2 align-top">
                <div>{row.includesPlushie ? "Plushie/device" : "App or unknown"}</div>
                <div className="muted">
                  {[...row.deliveryChannels, ...row.targetModes].filter(Boolean).join(", ") || "No target metadata"}
                </div>
              </td>
              <td className="px-3 py-2 align-top">
                <div className="font-semibold">{humanize(row.schedulerStatus)}</div>
                <div className="muted">{[row.schedulerAt, row.schedulerEvent].filter(Boolean).join(" · ")}</div>
              </td>
              <td className="px-3 py-2 align-top">
                <div className="font-semibold">{humanize(row.serverStatus)}</div>
                <div className="muted">{[row.serverAt, row.serverEvent].filter(Boolean).join(" · ")}</div>
              </td>
              <td className="px-3 py-2 align-top">
                <div>{row.verdict ?? deliveryVerdict(row)}</div>
                <div className="muted">
                  {[
                    row.appDeliveredAt ? `app ${row.appDeliveredAt}` : null,
                    row.plushieDeliveredAt ? `plushie ${row.plushieDeliveredAt}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function deliveryVerdict(row: ReminderAlarmTriggerRow) {
  if (row.includesPlushie && row.plushieDeliveredAt) return "Plushie delivered";
  if (row.includesPlushie && row.schedulerStatus === "skipped") return "Plushie skipped";
  if (row.includesPlushie && row.serverStatus === "no_playback") return "No server playback";
  if (row.appDeliveredAt) return "App delivered";
  return "Needs review";
}

function EvidenceAudioArtifacts({
  issueId,
  artifacts,
}: {
  issueId: string;
  artifacts: EvidenceAudioArtifact[];
}) {
  return (
    <div className="mt-4 rounded-md border border-line bg-white p-3">
      <div className="field-label mb-2">Conversation audio</div>
      <div className="grid gap-3">
        {artifacts.map((artifact) => {
          const src = evidenceAudioSrc(issueId, artifact);
          return (
            <div key={artifact.id} className="rounded-md border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{artifact.label}</div>
                  <div className="text-xs muted">
                    {[artifact.role, artifact.timestamp, artifact.sessionId ? `session ${shortId(artifact.sessionId)}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                {src ? (
                  <a className="text-xs font-semibold text-[#2f6f73]" href={src} download={artifact.fileName}>
                    Download
                  </a>
                ) : null}
              </div>
              {artifact.transcript ? (
                <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-700">{artifact.transcript}</p>
              ) : null}
              {src ? (
                <audio className="mt-2 w-full" controls preload="none" src={src}>
                  <a href={src}>Open audio</a>
                </audio>
              ) : (
                <p className="mt-2 text-xs muted">
                  {artifact.unavailableReason ?? "Audio metadata was recorded, but no playable file was attached."}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EvidenceConversationReplay({
  issueId,
  turns,
  audioArtifacts,
}: {
  issueId: string;
  turns: EvidenceConversationTurn[];
  audioArtifacts: EvidenceAudioArtifact[];
}) {
  return (
    <div className="mt-4 rounded-md border border-line bg-white p-3">
      <div className="field-label mb-2">Reproduction replay</div>
      <div className="grid gap-3">
        {turns.map((turn) => {
          const artifact = evidenceConversationTurnAudioArtifact(turn, audioArtifacts);
          const src = artifact ? evidenceAudioSrc(issueId, artifact) : null;
          const speaker = turn.speaker ?? turn.role ?? "event";
          return (
            <div key={turn.id} className="rounded-md border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{humanize(speaker)}</div>
                  <div className="text-xs muted">
                    {[
                      turn.timestamp,
                      turn.eventType,
                      turn.turnIndex !== undefined ? `turn ${turn.turnIndex}` : null,
                      turn.sessionId ? `session ${shortId(turn.sessionId)}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                {src ? (
                  <a className="text-xs font-semibold text-[#2f6f73]" href={src} download={artifact?.fileName}>
                    Download
                  </a>
                ) : null}
              </div>
              {turn.transcript ? (
                <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-700">{turn.transcript}</p>
              ) : null}
              {turn.sourceLine ? (
                <p className="mt-2 whitespace-pre-wrap rounded bg-slate-50 p-2 text-[11px] leading-5 muted">
                  {turn.sourceLine}
                </p>
              ) : null}
              {src ? (
                <audio className="mt-2 w-full" controls preload="none" src={src}>
                  <a href={src}>Open audio</a>
                </audio>
              ) : turn.audioUnavailableReason || artifact?.unavailableReason ? (
                <p className="mt-2 text-xs muted">
                  {turn.audioUnavailableReason ?? artifact?.unavailableReason}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function shortId(value: string) {
  return value.length > 8 ? `${value.slice(0, 8)}...` : value;
}

function humanize(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatDateTimeInput(date: Date | null) {
  if (!date) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return [
    date.getFullYear(),
    "-",
    pad(date.getMonth() + 1),
    "-",
    pad(date.getDate()),
    "T",
    pad(date.getHours()),
    ":",
    pad(date.getMinutes()),
  ].join("");
}

function formatEvidenceSources(value: unknown) {
  if (!value) return "[]";
  try {
    return JSON.stringify(redactedEvidenceSources(value), null, 2);
  } catch {
    return String(value);
  }
}
