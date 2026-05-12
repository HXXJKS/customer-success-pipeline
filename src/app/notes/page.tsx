import Link from "next/link";
import { ArrowUpRight, Plus, Send } from "lucide-react";
import { createNoteAction, promoteNoteAction } from "@/app/actions";
import { BucketSelect, OwnerSelect } from "@/components/forms";
import { StatusPill } from "@/components/status-pill";
import { requireUser } from "@/lib/auth";
import { getRepository } from "@/lib/prisma-repository";

export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: "all" | "standalone" | "linked" }>;
}) {
  await requireUser();
  const { kind = "all" } = await searchParams;
  const repo = getRepository();
  const [notes, issues, users] = await Promise.all([repo.listNotes(kind), repo.listIssues(), repo.listUsers()]);

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Notes / Thoughts</h1>
          <p className="mt-1 text-sm muted">{notes.length} recent notes</p>
        </div>
      </header>

      <section className="panel panel-pad mb-6">
        <h2 className="mb-4 font-bold">Fast capture</h2>
        <form action={createNoteAction} className="grid gap-4">
          <textarea className="textarea" name="body" required autoFocus />
          <div className="grid gap-4 md:grid-cols-[1fr_auto]">
            <label className="field">
              <span className="field-label">Linked issue</span>
              <select className="select" name="issueId" defaultValue="">
                <option value="">Standalone note</option>
                {issues.map((issue) => (
                  <option key={issue.id} value={issue.id}>
                    {issue.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end">
              <button className="btn btn-primary" type="submit">
                <Plus size={16} aria-hidden="true" />
                Add Note
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="mb-5 flex flex-wrap gap-2">
        {[
          ["all", "All"],
          ["standalone", "Standalone"],
          ["linked", "Issue linked"],
        ].map(([value, label]) => (
          <Link
            key={value}
            className={`btn ${kind === value ? "btn-primary" : "btn-secondary"}`}
            href={`/notes?kind=${value}`}
          >
            {label}
          </Link>
        ))}
      </section>

      <section className="grid gap-4">
        {notes.length === 0 ? (
          <div className="panel panel-pad text-sm muted">No notes yet.</div>
        ) : (
          notes.map((note) => (
            <article key={note.id} className="panel panel-pad">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm muted">
                  {note.createdBy?.name ?? "Team"} · {formatDate(note.createdAt)}
                </div>
                {note.issue ? (
                  <Link className="inline-flex items-center gap-1 text-sm font-semibold text-[#2f6f73]" href={`/issues/${note.issue.id}`}>
                    {note.issue.title}
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                ) : (
                  <span className="pill">Standalone</span>
                )}
              </div>
              <p className="whitespace-pre-wrap text-sm leading-6">{note.body}</p>
              {note.promotedTask ? (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <StatusPill value={note.promotedTask.bucket} />
                  <span className="text-sm font-semibold">{note.promotedTask.title}</span>
                </div>
              ) : (
                <form action={promoteNoteAction} className="mt-4 grid gap-3 rounded-md border border-line bg-slate-50 p-3 md:grid-cols-[1.2fr_150px_170px_150px_auto]">
                  <input type="hidden" name="noteId" value={note.id} />
                  <label className="field">
                    <span className="field-label">Task title</span>
                    <input className="input" name="title" defaultValue={note.body.split(/\r?\n/)[0]?.slice(0, 80)} />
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
                  <div className="flex items-end">
                    <button className="btn btn-secondary w-full" type="submit">
                      <Send size={16} aria-hidden="true" />
                      Promote
                    </button>
                  </div>
                </form>
              )}
            </article>
          ))
        )}
      </section>
    </>
  );
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
