import Link from "next/link";
import { AlertCircle, ArrowRight, Clock3, FileDown, Inbox, Plus, UserRoundX } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getRepository } from "@/lib/prisma-repository";
import { StatusPill } from "@/components/status-pill";

const statCards = [
  { key: "newIssues", label: "New Issues", icon: Inbox },
  { key: "unownedIssues", label: "Unowned", icon: UserRoundX },
  { key: "customerWaiting", label: "Customer Waiting", icon: AlertCircle },
  { key: "highPriority", label: "High/Urgent", icon: AlertCircle },
  { key: "nextWeekTasks", label: "Next Week Tasks", icon: ArrowRight },
  { key: "staleIssues", label: "Stale Issues", icon: Clock3 },
] as const;

export default async function DashboardPage() {
  await requireUser();
  const repo = getRepository();
  const [stats, issues, tasks] = await Promise.all([
    repo.getDashboardStats(),
    repo.listIssues({ status: "all" }),
    repo.listTasks(),
  ]);
  const attentionIssues = issues
    .filter((issue) => issue.status !== "closed" && (issue.customerWaiting || issue.priority === "high" || issue.priority === "urgent" || !issue.ownerId))
    .slice(0, 8);
  const nextWeekTasks = tasks.filter((task) => task.bucket === "next_week" && task.status !== "done").slice(0, 6);

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="mt-1 text-sm muted">Today&apos;s issue and planning queue.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="btn btn-secondary" href="/issues/new">
            <Plus size={16} aria-hidden="true" />
            Manual Issue
          </Link>
          <Link className="btn btn-primary" href="/issues/import/notion">
            <FileDown size={16} aria-hidden="true" />
            Import From Notion
          </Link>
        </div>
      </header>

      <section className="grid-fit mb-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.key} className="panel panel-pad">
              <div className="mb-2 flex items-center justify-between text-sm muted">
                <span>{card.label}</span>
                <Icon size={17} aria-hidden="true" />
              </div>
              <div className="text-3xl font-bold">{stats[card.key]}</div>
            </div>
          );
        })}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section className="panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-bold">Needs attention</h2>
            <Link className="text-sm font-semibold text-[#2f6f73]" href="/issues">
              View inbox
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {attentionIssues.length === 0 ? (
              <div className="p-5 text-sm muted">No open attention items.</div>
            ) : (
              attentionIssues.map((issue) => (
                <Link key={issue.id} href={`/issues/${issue.id}`} className="block p-5 hover:bg-slate-50">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <StatusPill value={issue.priority} />
                    <StatusPill value={issue.status} />
                    {issue.customerWaiting ? <StatusPill value="waiting" /> : null}
                  </div>
                  <div className="font-semibold">{issue.title}</div>
                  <div className="mt-1 line-clamp-2 text-sm muted">{issue.summary}</div>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-bold">Next week</h2>
            <Link className="text-sm font-semibold text-[#2f6f73]" href="/planning">
              Planning
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {nextWeekTasks.length === 0 ? (
              <div className="p-5 text-sm muted">No next-week tasks yet.</div>
            ) : (
              nextWeekTasks.map((task) => (
                <div key={task.id} className="p-5">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <StatusPill value={task.status} />
                    {task.owner ? <span className="pill">{task.owner.name}</span> : <span className="pill">Unassigned</span>}
                  </div>
                  <div className="font-semibold">{task.title}</div>
                  {task.issue ? (
                    <Link className="mt-1 inline-block text-sm font-semibold text-[#2f6f73]" href={`/issues/${task.issue.id}`}>
                      {task.issue.title}
                    </Link>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </>
  );
}
