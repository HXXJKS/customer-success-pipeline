import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BotMessageSquare, ExternalLink, Plus, Save } from "lucide-react";
import { createNoteAction, createTaskAction, requestIssueAiSuggestionAction, updateIssueAction } from "@/app/actions";
import { BucketSelect, OwnerSelect, PrioritySelect, StatusSelect } from "@/components/forms";
import { StatusPill } from "@/components/status-pill";
import { requireUser } from "@/lib/auth";
import { productAreaOptions } from "@/lib/domain";
import { getRepository } from "@/lib/prisma-repository";

export default async function IssueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const repo = getRepository();
  const [issue, users] = await Promise.all([repo.getIssue(id), repo.listUsers()]);

  if (!issue) notFound();

  const isAiWorking =
    issue.aiSuggestionStatus === "requested" || issue.aiSuggestionStatus === "processing";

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
            {issue.rawDiscordText ? (
              <div className="mt-5 rounded-md border border-line bg-slate-50 p-4 text-sm">
                <div className="field-label mb-2">Raw Discord text</div>
                <p className="whitespace-pre-wrap">{issue.rawDiscordText}</p>
              </div>
            ) : null}
          </section>

          <section className="panel panel-pad">
            <h2 className="mb-4 font-bold">Internal interpretation</h2>
            <form action={updateIssueAction} className="grid gap-4">
              <input type="hidden" name="issueId" value={issue.id} />
              <div className="grid gap-4 md:grid-cols-2">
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
                  <span className="field-label">Next action</span>
                  <input className="input" name="nextAction" defaultValue={issue.nextAction ?? ""} />
                </label>
                <label className="field md:col-span-2">
                  <span className="field-label">Customer summary</span>
                  <textarea className="textarea" name="summary" defaultValue={issue.summary} />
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
        </aside>
      </div>
    </>
  );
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
