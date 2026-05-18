import Link from "next/link";
import { Check, FileDown, Plus, Search } from "lucide-react";
import { updateIssueAction } from "@/app/actions";
import { OwnerSelect, PrioritySelect, StatusSelect } from "@/components/forms";
import { StatusPill } from "@/components/status-pill";
import {
  issuePriorities,
  issueStatuses,
  productAreaOptions,
  type IssueFilters,
  type IssuePriority,
  type IssueStatus,
} from "@/lib/domain";
import { requireUser } from "@/lib/auth";
import { getRepository } from "@/lib/prisma-repository";

export default async function IssuesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireUser();
  const params = await searchParams;
  const filters = toIssueFilters(params);
  const repo = getRepository();
  const [issues, users] = await Promise.all([repo.listIssues(filters), repo.listUsers()]);
  const productAreas = [...new Set([...productAreaOptions, ...issues.map((issue) => issue.productArea).filter(Boolean)])];
  const currentPath = issuesPath(params);

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Issue Inbox</h1>
          <p className="mt-1 text-sm muted">{issues.length} matching issues</p>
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

      <section className="panel panel-pad mb-5">
        <form className="grid gap-3 lg:grid-cols-[1.2fr_repeat(6,minmax(128px,1fr))_auto]" action="/issues">
          <label className="field">
            <span className="field-label">Search</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 text-slate-400" size={16} aria-hidden="true" />
              <input className="input pl-9" name="search" defaultValue={filters.search ?? ""} placeholder="Title, customer, reporter" />
            </div>
          </label>
          <label className="field">
            <span className="field-label">Status</span>
            <select name="status" defaultValue={filters.status ?? "all"} className="select">
              <option value="all">All</option>
              {issueStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Priority</span>
            <select name="priority" defaultValue={filters.priority ?? "all"} className="select">
              <option value="all">All</option>
              {issuePriorities.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Owner</span>
            <select name="ownerId" defaultValue={filters.ownerId ?? "all"} className="select">
              <option value="all">All</option>
              <option value="unowned">Unowned</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Area</span>
            <select name="productArea" defaultValue={filters.productArea ?? "all"} className="select">
              <option value="all">All</option>
              {productAreas.map((area) => (
                <option key={area} value={area ?? ""}>
                  {area}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Waiting</span>
            <select name="customerWaiting" defaultValue={filters.customerWaiting ?? "all"} className="select">
              <option value="all">All</option>
              <option value="true">Waiting</option>
              <option value="false">Not waiting</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">Sort</span>
            <select name="sortBy" defaultValue={filters.sortBy ?? "default"} className="select">
              <option value="default">Default</option>
              <option value="status">State</option>
            </select>
          </label>
          <div className="flex items-end">
            <button className="btn btn-secondary w-full" type="submit">
              Apply
            </button>
          </div>
        </form>
      </section>

      <section className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Issue</th>
                <th>Source</th>
                <th>Status</th>
                <th>Triage</th>
                <th>Priority</th>
                <th>Owner</th>
                <th>Waiting</th>
                <th>Next Action</th>
              </tr>
            </thead>
            <tbody>
              {issues.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-sm muted">
                    No issues match the current filters.
                  </td>
                </tr>
              ) : (
                issues.map((issue) => (
                  <tr key={issue.id}>
                    <td className="min-w-[260px]">
                      <Link className="font-semibold text-[#2f6f73]" href={`/issues/${issue.id}`}>
                        {issue.title}
                      </Link>
                      <div className="mt-1 line-clamp-2 text-sm muted">{issue.summary}</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {issue.productArea ? <span className="pill">{issue.productArea}</span> : null}
                        {issue.customerName ? <span className="pill">{issue.customerName}</span> : null}
                      </div>
                    </td>
                    <td className="min-w-[160px] text-sm">
                      <a className="font-semibold text-[#2f6f73]" href={issue.discordUrl} target="_blank" rel="noreferrer">
                        Discord
                      </a>
                      <div className="muted">{issue.discordAuthorName ?? "Unknown reporter"}</div>
                    </td>
                    <td>
                      <form action={updateIssueAction} className="grid min-w-[150px] gap-2">
                        <input type="hidden" name="issueId" value={issue.id} />
                        <input type="hidden" name="returnTo" value={currentPath} />
                        <StatusSelect defaultValue={issue.status} />
                        <button className="btn btn-secondary" type="submit">
                          <Check size={15} aria-hidden="true" />
                          Save
                        </button>
                      </form>
                    </td>
                    <td className="min-w-[180px]">
                      <div className="flex flex-wrap gap-2">
                        <StatusPill value={issue.triageLane} />
                        <StatusPill value={issue.evidenceStatus} />
                      </div>
                    </td>
                    <td>
                      <form action={updateIssueAction} className="grid min-w-[150px] gap-2">
                        <input type="hidden" name="issueId" value={issue.id} />
                        <input type="hidden" name="returnTo" value={currentPath} />
                        <PrioritySelect defaultValue={issue.priority} />
                        <button className="btn btn-secondary" type="submit">
                          <Check size={15} aria-hidden="true" />
                          Save
                        </button>
                      </form>
                    </td>
                    <td>
                      <form action={updateIssueAction} className="grid min-w-[170px] gap-2">
                        <input type="hidden" name="issueId" value={issue.id} />
                        <input type="hidden" name="returnTo" value={currentPath} />
                        <OwnerSelect users={users} defaultValue={issue.ownerId} />
                        <button className="btn btn-secondary" type="submit">
                          <Check size={15} aria-hidden="true" />
                          Save
                        </button>
                      </form>
                    </td>
                    <td>
                      <form action={updateIssueAction} className="grid min-w-[130px] gap-2">
                        <input type="hidden" name="issueId" value={issue.id} />
                        <input type="hidden" name="returnTo" value={currentPath} />
                        <input type="hidden" name="customerWaitingPresent" value="true" />
                        <label className="flex items-center gap-2 text-sm">
                          <input name="customerWaiting" type="checkbox" defaultChecked={issue.customerWaiting} />
                          Waiting
                        </label>
                        <button className="btn btn-secondary" type="submit">
                          <Check size={15} aria-hidden="true" />
                          Save
                        </button>
                      </form>
                    </td>
                    <td className="min-w-[220px] text-sm">
                      {issue.nextAction ? issue.nextAction : <span className="muted">No next action</span>}
                      <div className="mt-2">
                        <StatusPill value={issue.priority} />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function toIssueFilters(params: Record<string, string | undefined>): IssueFilters {
  return {
    search: params.search || undefined,
    status: params.status as IssueStatus | "all" | undefined,
    priority: params.priority as IssuePriority | "all" | undefined,
    ownerId: params.ownerId || undefined,
    productArea: params.productArea || undefined,
    customerWaiting: params.customerWaiting as IssueFilters["customerWaiting"],
    sortBy: params.sortBy === "status" ? "status" : "default",
  };
}

function issuesPath(params: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const queryString = query.toString();
  return queryString ? `/issues?${queryString}` : "/issues";
}
