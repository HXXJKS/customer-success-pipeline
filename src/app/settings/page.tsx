import { Database, ExternalLink, UploadCloud, UserPlus } from "lucide-react";
import { createMemberAction, importNotionNewKbAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { productAreaOptions, userRoles } from "@/lib/domain";
import { getKbAdminState } from "@/lib/kb-admin";
import { getRepository } from "@/lib/prisma-repository";

export default async function SettingsPage() {
  const currentUser = await requireUser();
  const repo = getRepository();
  const [users, tags, kbState] = await Promise.all([repo.listUsers(), repo.listTags(), getKbAdminState()]);
  const isAdmin = currentUser.role === "admin";

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="mt-1 text-sm muted">Team members, tags, and product areas.</p>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <section className="panel panel-pad">
          <h2 className="mb-4 font-bold">Team members</h2>
          <div className="mb-6 overflow-hidden rounded-md border border-line">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td className="font-semibold">{user.name}</td>
                    <td>{user.email}</td>
                    <td>{user.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {isAdmin ? (
            <form action={createMemberAction} className="grid gap-4 md:grid-cols-2">
              <label className="field">
                <span className="field-label">Name</span>
                <input className="input" name="name" required />
              </label>
              <label className="field">
                <span className="field-label">Email</span>
                <input className="input" name="email" type="email" required />
              </label>
              <label className="field">
                <span className="field-label">Role</span>
                <select className="select" name="role" defaultValue="member">
                  {userRoles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Temporary password</span>
                <input className="input" name="password" type="password" required />
              </label>
              <div className="md:col-span-2">
                <button className="btn btn-primary" type="submit">
                  <UserPlus size={16} aria-hidden="true" />
                  Add Member
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-md border border-line bg-slate-50 p-4 text-sm muted">Admin access is required to add members.</div>
          )}
        </section>

        <div className="grid content-start gap-6">
          <section className="panel panel-pad">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-bold">Knowledge base</h2>
                <p className="mt-1 text-sm muted">Vector-backed support guidance for AI suggestions.</p>
              </div>
              <Database size={18} className="text-slate-500" aria-hidden="true" />
            </div>

            {kbState.unavailableReason ? (
              <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                {kbState.unavailableReason}
              </div>
            ) : null}

            <form action={importNotionNewKbAction}>
              <button className="btn btn-primary w-full" type="submit" disabled={!isAdmin || Boolean(kbState.unavailableReason)}>
                <UploadCloud size={16} aria-hidden="true" />
                Import (New) Notion KB
              </button>
            </form>

            {!isAdmin ? (
              <p className="mt-3 text-sm muted">Admin access is required to import or refresh KB embeddings.</p>
            ) : null}

            <div className="mt-5 grid gap-3">
              {kbState.documents.length === 0 ? (
                <div className="rounded-md border border-line bg-slate-50 p-3 text-sm muted">No KB documents imported yet.</div>
              ) : (
                kbState.documents.map((document) => (
                  <div key={document.id} className="rounded-md border border-line p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold">{document.title}</div>
                        <div className="mt-1 text-xs muted">
                          {document.chunkCount} chunk{document.chunkCount === 1 ? "" : "s"} · {document.status}
                        </div>
                      </div>
                      {document.url ? (
                        <a className="btn btn-ghost h-8 w-8 p-0" href={document.url} target="_blank" rel="noreferrer" aria-label={`Open ${document.title}`}>
                          <ExternalLink size={15} aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="panel panel-pad">
            <h2 className="mb-4 font-bold">Tags</h2>
            <div className="flex flex-wrap gap-2">
              {tags.length === 0 ? (
                <span className="text-sm muted">No tags seeded.</span>
              ) : (
                tags.map((tag) => (
                  <span key={tag.id} className="pill" style={{ borderColor: tag.color }}>
                    {tag.name}
                  </span>
                ))
              )}
            </div>
          </section>

          <section className="panel panel-pad">
            <h2 className="mb-4 font-bold">Product areas</h2>
            <div className="flex flex-wrap gap-2">
              {productAreaOptions.map((area) => (
                <span key={area} className="pill">
                  {area}
                </span>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
