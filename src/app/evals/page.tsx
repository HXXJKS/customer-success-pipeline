import { CheckCircle2, Database, ExternalLink, Save, UploadCloud } from "lucide-react";
import { importStrictAiEvalCasesAction, updateAiEvalCaseAction } from "@/app/actions";
import { StatusPill, humanize } from "@/components/status-pill";
import { aiEvalConsensusStatuses, aiEvalDispositions, getAiEvalStats, listAiEvalCases, type AiEvalCaseRecord } from "@/lib/ai-evals";
import { requireUser } from "@/lib/auth";

export default async function EvalCasesPage() {
  await requireUser();
  const [cases, stats] = await Promise.all([listAiEvalCases(), getAiEvalStats()]);

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">AI Eval Cases</h1>
          <p className="mt-1 text-sm muted">
            Resolved Plushie/Server samples for checking KB consensus, root cause, and future AI suggestions.
          </p>
        </div>
        <form action={importStrictAiEvalCasesAction}>
          <button className="btn btn-primary" type="submit">
            <UploadCloud size={16} aria-hidden="true" />
            Import Strict Cases
          </button>
        </form>
      </header>

      <section className="grid-fit mb-5">
        <Stat label="Visible cases" value={cases.length} />
        <Stat label="Active" value={stats.active} />
        <Stat label="Handled/hidden" value={stats.evicted} />
        <Stat label="Source of truth" value={stats.sourceOfTruth} />
        <Stat label="Needs review" value={stats.needsReview} />
        <Stat label="Unchecked" value={stats.unchecked} />
      </section>

      {cases.length === 0 ? (
        <section className="panel panel-pad">
          <div className="flex items-start gap-3">
            <Database className="mt-1 text-slate-500" size={20} aria-hidden="true" />
            <div>
              <h2 className="font-bold">No eval cases imported yet</h2>
              <p className="mt-1 text-sm muted">Import the 14 resolved strict cases from the repo fixture to start reviewing root cause and KB agreement.</p>
            </div>
          </div>
        </section>
      ) : (
        <div className="grid gap-5">
          {cases.map((item) => (
            <EvalCasePanel key={item.id} item={item} />
          ))}
        </div>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel panel-pad">
      <div className="text-sm muted">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
    </div>
  );
}

function EvalCasePanel({ item }: { item: AiEvalCaseRecord }) {
  const expected = asObject(item.expected);
  const sourceLinks = asObject(item.sourceLinks);
  const requiredCitations = asStringArray(expected.requiredCitations);
  const mustIncludeFacts = asStringArray(expected.mustIncludeFacts);
  const mustNotClaim = asStringArray(expected.mustNotClaim);
  const expectedAction = typeof expected.expectedAction === "string" ? expected.expectedAction : "review";

  return (
    <section className="panel panel-pad">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap gap-2">
            <span className="pill">#{item.sourceNotionTicketId}</span>
            <StatusPill value={item.scope} />
            <StatusPill value={item.category} />
            <StatusPill value={item.priority} />
            <StatusPill value={item.fixtureStatus} />
            <StatusPill value={item.kbConsensusStatus} />
            <StatusPill value={item.disposition} />
            {item.sourceOfTruth ? (
              <span className="pill pill-resolved">
                <CheckCircle2 size={13} aria-hidden="true" />
                Source of truth
              </span>
            ) : null}
          </div>
          <h2 className="text-lg font-bold leading-snug">{item.title}</h2>
          <p className="mt-1 text-sm muted">{item.summary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SourceLink label="Notion" href={item.sourceNotionUrl} />
          {Object.entries(sourceLinks).map(([label, href]) => (
            <SourceLink key={label} label={label} href={typeof href === "string" ? href : null} />
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <div className="grid content-start gap-4">
          <div className="rounded-md border border-line p-4">
            <h3 className="mb-2 text-sm font-bold">Sample input</h3>
            <p className="text-sm leading-6">{item.rawCustomerText}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {item.platformLabels.map((label) => (
                <span key={label} className="pill">
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-line p-4">
            <h3 className="mb-2 text-sm font-bold">Expected answer checks</h3>
            <div className="mb-3 text-sm">
              <span className="font-semibold">Expected action:</span> {humanize(expectedAction)}
            </div>
            <Checklist title="Must include" items={mustIncludeFacts} />
            <Checklist title="Must not claim" items={mustNotClaim} />
            <Checklist title="Required citations" items={requiredCitations} />
          </div>
        </div>

        <form action={updateAiEvalCaseAction} className="grid content-start gap-4 rounded-md border border-line p-4">
          <input type="hidden" name="caseId" value={item.id} />
          <div className="grid gap-3 md:grid-cols-2">
            <label className="field">
              <span className="field-label">KB consensus</span>
              <select className="select" name="kbConsensusStatus" defaultValue={item.kbConsensusStatus}>
                {aiEvalConsensusStatuses.map((status) => (
                  <option key={status} value={status}>
                    {humanize(status)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Eval disposition</span>
              <select className="select" name="disposition" defaultValue={item.disposition}>
                {aiEvalDispositions.map((disposition) => (
                  <option key={disposition} value={disposition}>
                    {humanize(disposition)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input name="sourceOfTruth" type="checkbox" defaultChecked={item.sourceOfTruth} />
              Verified source of truth
            </label>
          </div>
          <label className="field">
            <span className="field-label">Triage dump</span>
            <textarea
              className="textarea min-h-40"
              name="triageDump"
              defaultValue={item.triageDump ?? ""}
              placeholder="Paste review context, support notes, log hints, code clues, or why this case is stale/current."
            />
          </label>
          <label className="field">
            <span className="field-label">Root cause</span>
            <textarea
              className="textarea"
              name="rootCause"
              defaultValue={item.rootCause ?? ""}
              placeholder="Confirmed or suspected root cause after checking KB, CRM ticket, logs, or code."
            />
          </label>
          <label className="field">
            <span className="field-label">Final resolution</span>
            <textarea
              className="textarea"
              name="resolution"
              defaultValue={item.resolution ?? ""}
              placeholder="What fixed it, what support should say, or what follow-up remains."
            />
          </label>
          <label className="field">
            <span className="field-label">KB consensus notes</span>
            <textarea
              className="textarea"
              name="kbConsensusNotes"
              defaultValue={item.kbConsensusNotes ?? ""}
              placeholder="Does the KB agree with this sample? Note gaps, conflicts, missing article coverage, or needed KB edits."
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs muted">
              {item.reviewedAt ? `Last reviewed ${formatDate(item.reviewedAt)}${item.reviewedBy ? ` by ${item.reviewedBy.name}` : ""}` : "Not reviewed yet"}
            </div>
            <button className="btn btn-primary" type="submit">
              <Save size={16} aria-hidden="true" />
              Save Review
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

function Checklist({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mt-3">
      <div className="text-xs font-bold uppercase tracking-normal text-slate-500">{title}</div>
      {items.length === 0 ? (
        <p className="mt-1 text-sm muted">No explicit checks.</p>
      ) : (
        <ul className="mt-2 grid gap-2 text-sm">
          {items.map((item) => (
            <li key={item} className="rounded-md bg-slate-50 p-2 leading-5">
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SourceLink({ label, href }: { label: string; href: string | null }) {
  if (!href) return null;

  return (
    <a className="btn btn-secondary h-8 min-h-0 px-2 text-xs" href={href} target="_blank" rel="noreferrer">
      <ExternalLink size={13} aria-hidden="true" />
      {humanize(label)}
    </a>
  );
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}
