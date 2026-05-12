import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Plus } from "lucide-react";
import { createCustomerHistoryEntryAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { customerHistoryTypeLabels, customerHistoryTypes } from "@/lib/domain";
import { getRepository } from "@/lib/prisma-repository";

export default async function CustomerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const repo = getRepository();
  const [profile, timeline, issues] = await Promise.all([
    repo.getCustomerProfile(id),
    repo.listCustomerHistoryTimeline(id),
    repo.listIssues({ status: "all" }),
  ]);

  if (!profile) notFound();

  return (
    <>
      <header className="page-header">
        <div>
          <Link className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-[#2f6f73]" href="/history">
            <ArrowLeft size={15} aria-hidden="true" />
            Customer History
          </Link>
          <h1 className="page-title">{profile.displayName}</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            {profile.email ? <span className="pill">{profile.email}</span> : null}
            {profile.discordUsername ? <span className="pill">{profile.discordUsername}</span> : null}
            {profile.externalCustomerId ? <span className="pill">{profile.externalCustomerId}</span> : null}
          </div>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="grid gap-6">
          <section className="panel panel-pad">
            <h2 className="mb-4 font-bold">Timeline</h2>
            <div className="grid gap-4">
              {timeline.length === 0 ? (
                <div className="text-sm muted">No repair, return, or replacement history yet.</div>
              ) : (
                timeline.map((entry) => (
                  <article key={entry.id} className="border-l-2 border-[#2f6f73] pl-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="pill">{customerHistoryTypeLabels[entry.type]}</span>
                      <span className="text-sm muted">{formatDate(entry.occurredAt)}</span>
                    </div>
                    <h3 className="font-semibold">{entry.title}</h3>
                    {entry.notes ? <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{entry.notes}</p> : null}
                    {entry.linkedIssue ? (
                      <Link className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#2f6f73]" href={`/issues/${entry.linkedIssue.id}`}>
                        <ExternalLink size={14} aria-hidden="true" />
                        {entry.linkedIssue.title}
                      </Link>
                    ) : null}
                    <div className="mt-2 text-xs muted">
                      Added by {entry.createdBy?.name ?? "Team"} · {formatDate(entry.createdAt)}
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        </div>

        <aside className="grid content-start gap-6">
          <section className="panel panel-pad">
            <h2 className="mb-4 font-bold">Profile</h2>
            <dl className="grid gap-3 text-sm">
              <div>
                <dt className="field-label">Email</dt>
                <dd>{profile.email ?? "Unknown"}</dd>
              </div>
              <div>
                <dt className="field-label">Discord user ID</dt>
                <dd>{profile.discordUserId ?? "Unknown"}</dd>
              </div>
              <div>
                <dt className="field-label">Discord username</dt>
                <dd>{profile.discordUsername ?? "Unknown"}</dd>
              </div>
              <div>
                <dt className="field-label">Notes</dt>
                <dd className="whitespace-pre-wrap">{profile.notes ?? "No profile notes."}</dd>
              </div>
            </dl>
          </section>

          <section className="panel panel-pad">
            <h2 className="mb-4 font-bold">Add history</h2>
            <form action={createCustomerHistoryEntryAction} className="grid gap-4">
              <input type="hidden" name="customerProfileId" value={profile.id} />
              <label className="field">
                <span className="field-label">Type</span>
                <select className="select" name="type" defaultValue="repair">
                  {customerHistoryTypes.map((type) => (
                    <option key={type} value={type}>
                      {customerHistoryTypeLabels[type]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Occurred at</span>
                <input className="input" name="occurredAt" type="datetime-local" defaultValue={toDateTimeLocal(new Date())} required />
              </label>
              <label className="field">
                <span className="field-label">Title</span>
                <input className="input" name="title" required />
              </label>
              <label className="field">
                <span className="field-label">Linked issue</span>
                <select className="select" name="linkedIssueId" defaultValue="">
                  <option value="">No linked issue</option>
                  {issues.map((issue) => (
                    <option key={issue.id} value={issue.id}>
                      {issue.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Notes</span>
                <textarea className="textarea" name="notes" />
              </label>
              <button className="btn btn-primary" type="submit">
                <Plus size={16} aria-hidden="true" />
                Add Entry
              </button>
            </form>
          </section>
        </aside>
      </div>
    </>
  );
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function toDateTimeLocal(date: Date) {
  return date.toISOString().slice(0, 16);
}
