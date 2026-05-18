import Link from "next/link";
import { ArrowLeft, FileDown, Save } from "lucide-react";
import { createIssueAction } from "@/app/actions";
import { OwnerSelect, PrioritySelect } from "@/components/forms";
import { requireUser } from "@/lib/auth";
import { productAreaOptions } from "@/lib/domain";
import { getRepository } from "@/lib/prisma-repository";

export default async function NewIssuePage() {
  await requireUser();
  const users = await getRepository().listUsers();

  return (
    <>
      <header className="page-header">
        <div>
          <Link className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-[#2f6f73]" href="/issues">
            <ArrowLeft size={15} aria-hidden="true" />
            Issue Inbox
          </Link>
          <h1 className="page-title">New Discord Issue</h1>
        </div>
        <Link className="btn btn-secondary" href="/issues/import/notion">
          <FileDown size={16} aria-hidden="true" />
          Import From Notion
        </Link>
      </header>

      <form action={createIssueAction} className="grid gap-5">
        <section className="panel panel-pad">
          <h2 className="mb-4 font-bold">Discord source</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            <label className="field lg:col-span-2">
              <span className="field-label">Discord message or thread URL</span>
              <input className="input" name="discordUrl" type="url" required placeholder="https://discord.com/channels/..." />
            </label>
            <label className="field">
              <span className="field-label">Discord channel</span>
              <input className="input" name="discordChannelName" placeholder="support" />
            </label>
            <label className="field">
              <span className="field-label">Discord author</span>
              <input className="input" name="discordAuthorName" placeholder="reporter name" />
            </label>
            <label className="field lg:col-span-2">
              <span className="field-label">Paste dump</span>
              <textarea
                className="textarea min-h-44"
                name="rawDiscordText"
                placeholder="Paste customer text, repro notes, server log snippets, firmware clues, screenshots OCR, and anything else from triage."
              />
            </label>
          </div>
        </section>

        <section className="panel panel-pad">
          <h2 className="mb-4 font-bold">Issue facts</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            <label className="field">
              <span className="field-label">Customer or reporter</span>
              <input className="input" name="customerName" />
            </label>
            <label className="field">
              <span className="field-label">Short title</span>
              <input className="input" name="title" />
            </label>
            <label className="field lg:col-span-2">
              <span className="field-label">Customer-provided summary</span>
              <textarea className="textarea" name="summary" />
            </label>
          </div>
        </section>

        <section className="panel panel-pad">
          <h2 className="mb-4 font-bold">Internal triage</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            <label className="field">
              <span className="field-label">Product area</span>
              <select className="select" name="productArea" defaultValue="">
                <option value="">Unspecified</option>
                {productAreaOptions.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Priority</span>
              <PrioritySelect defaultValue="medium" />
            </label>
            <label className="field">
              <span className="field-label">Owner</span>
              <OwnerSelect users={users} />
            </label>
            <label className="flex items-end gap-2 text-sm font-semibold text-slate-700">
              <input name="customerWaiting" type="checkbox" />
              Customer waiting
            </label>
            <label className="field lg:col-span-2">
              <span className="field-label">Next action</span>
              <textarea
                className="textarea"
                name="nextAction"
                placeholder="Working root cause, missing evidence, or the next support/engineering action."
              />
            </label>
          </div>
        </section>

        <div className="flex justify-end">
          <button className="btn btn-primary" type="submit">
            <Save size={16} aria-hidden="true" />
            Create Issue
          </button>
        </div>
      </form>
    </>
  );
}
