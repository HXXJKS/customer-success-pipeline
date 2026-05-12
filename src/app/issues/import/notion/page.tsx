import Link from "next/link";
import { ArrowLeft, ExternalLink, FileDown, Plus } from "lucide-react";
import { importNotionIssueAction } from "@/app/actions";
import { StatusPill } from "@/components/status-pill";
import { requireUser } from "@/lib/auth";
import { fetchNotionBugTrackerPreviews, type NotionIssuePreview } from "@/lib/notion-import";

export default async function NotionIssueImportPage() {
  await requireUser();
  const { previews, error } = await fetchNotionBugTrackerPreviews();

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
            {previews.length} Server or Plushie rows ready for review
          </p>
        </div>
        <Link className="btn btn-secondary" href="/issues/new">
          <Plus size={16} aria-hidden="true" />
          Manual Issue
        </Link>
      </header>

      {error ? (
        <section className="panel panel-pad mb-5 border-red-200 bg-red-50 text-red-800">
          <h2 className="font-bold">Notion import unavailable</h2>
          <p className="mt-2 text-sm">{error}</p>
        </section>
      ) : null}

      <section className="grid gap-4">
        {previews.length === 0 && !error ? (
          <div className="panel panel-pad text-sm muted">
            No Notion rows matched Platform = Server or Plushie.
          </div>
        ) : null}

        {previews.map((preview) => (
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
      <input type="hidden" name="rawText" value={preview.rawText} />
      {preview.platformLabels.map((platform) => (
        <input key={platform} type="hidden" name="platformLabels" value={platform} />
      ))}
    </>
  );
}
