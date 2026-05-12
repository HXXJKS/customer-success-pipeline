import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { loginAction } from "@/app/actions";
import { getCurrentUser } from "@/lib/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/");

  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-10">
      <section className="panel w-full max-w-sm panel-pad">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#2f6f73] text-white">
            <LockKeyhole size={19} aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Team login</h1>
            <p className="text-sm muted">Discord Issue Tracker</p>
          </div>
        </div>
        {error ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            Invalid email or password.
          </div>
        ) : null}
        <form action={loginAction} className="grid gap-4">
          <label className="field">
            <span className="field-label">Email</span>
            <input className="input" name="email" type="email" autoComplete="email" required />
          </label>
          <label className="field">
            <span className="field-label">Password</span>
            <input className="input" name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="btn btn-primary" type="submit">
            Sign in
          </button>
        </form>
      </section>
    </main>
  );
}
