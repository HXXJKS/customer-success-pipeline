import Link from "next/link";
import { ArrowRight, UserRoundPlus } from "lucide-react";
import { createCustomerProfileAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getRepository } from "@/lib/prisma-repository";

export default async function CustomerHistoryPage() {
  await requireUser();
  const profiles = await getRepository().listCustomerProfiles();

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Customer History</h1>
          <p className="mt-1 text-sm muted">Repair, return, and replacement records by customer profile.</p>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.9fr]">
        <section className="panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-bold">Profiles</h2>
            <span className="text-sm muted">{profiles.length} total</span>
          </div>
          <div className="overflow-hidden">
            {profiles.length === 0 ? (
              <div className="p-5 text-sm muted">No customer profiles yet.</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Discord</th>
                    <th>History</th>
                    <th>Recent Activity</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {profiles.map((profile) => (
                    <tr key={profile.id}>
                      <td>
                        <Link className="font-semibold text-[#2f6f73]" href={`/history/${profile.id}`}>
                          {profile.displayName}
                        </Link>
                        <div className="mt-1 text-xs muted">
                          {profile.email ?? profile.externalCustomerId ?? "No contact saved"}
                        </div>
                      </td>
                      <td>{profile.discordUsername ?? profile.discordUserId ?? "Unknown"}</td>
                      <td>{profile.historyEntryCount ?? 0}</td>
                      <td>{profile.recentActivityAt ? formatDate(profile.recentActivityAt) : "No history yet"}</td>
                      <td>
                        <Link className="btn btn-secondary" href={`/history/${profile.id}`}>
                          <ArrowRight size={16} aria-hidden="true" />
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="panel panel-pad">
          <h2 className="mb-4 font-bold">New profile</h2>
          <form action={createCustomerProfileAction} className="grid gap-4">
            <label className="field">
              <span className="field-label">Display name</span>
              <input className="input" name="displayName" required />
            </label>
            <label className="field">
              <span className="field-label">External customer ID</span>
              <input className="input" name="externalCustomerId" placeholder="Shopify, Stripe, or RMA customer id" />
            </label>
            <label className="field">
              <span className="field-label">Email</span>
              <input className="input" name="email" type="email" />
            </label>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="field">
                <span className="field-label">Discord user ID</span>
                <input className="input" name="discordUserId" />
              </label>
              <label className="field">
                <span className="field-label">Discord username</span>
                <input className="input" name="discordUsername" />
              </label>
            </div>
            <label className="field">
              <span className="field-label">Profile notes</span>
              <textarea className="textarea" name="notes" />
            </label>
            <button className="btn btn-primary" type="submit">
              <UserRoundPlus size={16} aria-hidden="true" />
              Create Profile
            </button>
          </form>
        </section>
      </div>
    </>
  );
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}
