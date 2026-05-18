import Link from "next/link";
import { ArrowLeft, ExternalLink, FileDown, Filter, Plus } from "lucide-react";
import { importNotionIssueAction } from "@/app/actions";
import { StatusPill } from "@/components/status-pill";
import { requireUser } from "@/lib/auth";
import {
  fetchNotionBugTrackerPreviews,
  filterAlreadyImportedNotionPreviews,
  type NotionBugTrackerPreviewFilters,
  type NotionIssuePreview,
} from "@/lib/notion-import";
import { getRepository } from "@/lib/prisma-repository";

export default async function NotionIssueImportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const params = await searchParams;
  const filters = filtersFromSearchParams(params);
  const repo = getRepository();
  const [{ previews, error }, issues] = await Promise.all([
    fetchNotionBugTrackerPreviews(filters),
    repo.listIssues({ status: "all" }),
  ]);
  const visiblePreviews = filterAlreadyImportedNotionPreviews(previews, issues);
  const hiddenImportedCount = previews.length - visiblePreviews.length;
  const yesterday = losAngelesDateOffset(-1);
  const hasActiveFilters = Boolean(filters.lastReportedDate || filters.excludeDischarged);

  return (
    <>
      <header className="page-header">
        <div>
          <Link className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-[#2f6f73]" href="/issues/new">
            <ArrowLeft size={15} aria-hidden="true" />
            New Issue
          </Link>
          <h1 className="page-title">Import From Notion</h1>
          <p className="mt-1 text-sm muted">
            {visiblePreviews.length} Server or Plushie rows ready for review
            {hiddenImportedCount ? `, ${hiddenImportedCount} already imported hidden` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className="btn btn-secondary"
            href={`/issues/import/notion?lastReportedDate=${yesterday}&excludeDischarged=true`}
          >
            <Filter size={16} aria-hidden="true" />
            Yesterday Open
          </Link>
          <Link className="btn btn-secondary" href="/issues/new">
            <Plus size={16} aria-hidden="true" />
            Manual Issue
          </Link>
        </div>
      </header>

      <section className="panel panel-pad mb-5">
        <form className="grid gap-3 lg:grid-cols-[1fr_auto_auto]" action="/issues/import/notion">
          <label className="field">
            <span className="field-label">Last reported date</span>
            <input className="input" type="date" name="lastReportedDate" defaultValue={filters.lastReportedDate ?? ""} />
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm font-semibold text-slate-700">
            <input
              name="excludeDischarged"
              type="checkbox"
              value="true"
              defaultChecked={filters.excludeDischarged}
            />
            Exclude discharged / 出院
          </label>
          <div className="flex items-end gap-2">
            <button className="btn btn-primary" type="submit">
              <Filter size={16} aria-hidden="true" />
              Apply Filter
            </button>
            {hasActiveFilters ? (
              <Link className="btn btn-secondary" href="/issues/import/notion">
                Clear
              </Link>
            ) : null}
          </div>
        </form>
        <p className="mt-3 text-sm muted">
          The importer always keeps App-only rows out of this queue. Use the date filter for daily pulls, then import only the matching cards below.
        </p>
      </section>

      {error ? (
        <section className="panel panel-pad mb-5 border-red-200 bg-red-50 text-red-800">
          <h2 className="font-bold">Notion import unavailable</h2>
          <p className="mt-2 text-sm">{error}</p>
        </section>
      ) : null}

      <section className="grid gap-4">
        {visiblePreviews.length === 0 && !error ? (
          <div className="panel panel-pad text-sm muted">
            {previews.length === 0
              ? "No Notion rows matched the current Server/Plushie import filters."
              : "All matching Notion rows already have issues."}
          </div>
        ) : null}

        {visiblePreviews.map((preview) => (
          <article key={preview.notionPageId} className="panel panel-pad">
            <div className="grid gap-4 lg:grid-cols-[1fr_240px]">
              <div>
                <div className="mb-2 flex flex-wrap gap-2">
                  <StatusPill value={preview.status} />
                  <StatusPill value={preview.priority} />
                  <span className="pill">{preview.productArea}</span>
                  {preview.platformLabels.map((platform) => (
                    <span key={platform} className="pill">
                      {platform}
                    </span>
                  ))}
                </div>
                <h2 className="text-lg font-bold leading-6">{preview.title}</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{preview.summary}</p>
                <dl className="mt-4 grid gap-3 text-sm md:grid-cols-3">
                  <div>
                    <dt className="field-label">Progress</dt>
                    <dd className="muted">{preview.progress ?? "Unknown"}</dd>
                  </div>
                  <div>
                    <dt className="field-label">Ticket</dt>
                    <dd className="muted">{preview.ticketId ?? "Unknown"}</dd>
                  </div>
                  <div>
                    <dt className="field-label">Last reported</dt>
                    <dd className="muted">{preview.lastReportedDate ?? "Unknown"}</dd>
                  </div>
                  <div>
                    <dt className="field-label">Release date</dt>
                    <dd className="muted">{preview.releaseDate ?? "Unknown"}</dd>
                  </div>
                  <div>
                    <dt className="field-label">Source</dt>
                    <dd>
                      <a className="inline-flex items-center gap-1 font-semibold text-[#2f6f73]" href={preview.sourceUrl} target="_blank" rel="noreferrer">
                        {preview.sourceKind}
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                </dl>
              </div>

              <form action={importNotionIssueAction} className="grid content-start gap-3">
                <HiddenPreviewFields preview={preview} />
                <button className="btn btn-primary" type="submit">
                  <FileDown size={16} aria-hidden="true" />
                  Create Issue
                </button>
              </form>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}

function HiddenPreviewFields({ preview }: { preview: NotionIssuePreview }) {
  return (
    <>
      <input type="hidden" name="notionPageId" value={preview.notionPageId} />
      <input type="hidden" name="title" value={preview.title} />
      <input type="hidden" name="summary" value={preview.summary} />
      <input type="hidden" name="sourceUrl" value={preview.sourceUrl} />
      <input type="hidden" name="sourceKind" value={preview.sourceKind} />
      <input type="hidden" name="discordChannelName" value={preview.discordChannelName ?? ""} />
      <input type="hidden" name="discordAuthorName" value={preview.discordAuthorName ?? ""} />
      <input type="hidden" name="customerName" value={preview.customerName ?? ""} />
      <input type="hidden" name="priority" value={preview.priority} />
      <input type="hidden" name="status" value={preview.status} />
      <input type="hidden" name="progress" value={preview.progress ?? ""} />
      <input type="hidden" name="ticketId" value={preview.ticketId ?? ""} />
      <input type="hidden" name="lastReportedDate" value={preview.lastReportedDate ?? ""} />
      <input type="hidden" name="releaseDate" value={preview.releaseDate ?? ""} />
      <input type="hidden" name="rawText" value={preview.rawText} />
      {preview.platformLabels.map((platform) => (
        <input key={platform} type="hidden" name="platformLabels" value={platform} />
      ))}
    </>
  );
}

function filtersFromSearchParams(
  params: Record<string, string | string[] | undefined>,
): NotionBugTrackerPreviewFilters {
  const lastReportedDate = firstParam(params.lastReportedDate);
  return {
    lastReportedDate: /^\d{4}-\d{2}-\d{2}$/.test(lastReportedDate) ? lastReportedDate : null,
    excludeDischarged: firstParam(params.excludeDischarged) === "true",
  };
}

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function losAngelesDateOffset(offsetDays: number): string {
  const now = new Date();
  const losAngelesNow = new Date(
    now.toLocaleString("en-US", {
      timeZone: "America/Los_Angeles",
    }),
  );
  losAngelesNow.setDate(losAngelesNow.getDate() + offsetDays);
  const year = losAngelesNow.getFullYear();
  const month = String(losAngelesNow.getMonth() + 1).padStart(2, "0");
  const day = String(losAngelesNow.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
