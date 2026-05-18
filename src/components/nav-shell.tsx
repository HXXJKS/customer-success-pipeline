import Link from "next/link";
import { ClipboardList, FlaskConical, History, Inbox, LayoutDashboard, LogOut, NotebookPen, Settings, UserRoundCheck } from "lucide-react";
import type { ReactNode } from "react";
import type { UserRecord } from "@/lib/domain";
import { logoutAction } from "@/app/actions";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/issues", label: "Issues", icon: Inbox },
  { href: "/history", label: "History", icon: History },
  { href: "/evals", label: "Evals", icon: FlaskConical },
  { href: "/notes", label: "Notes", icon: NotebookPen },
  { href: "/planning", label: "Planning", icon: ClipboardList },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function NavShell({ user, children }: { user: UserRecord; children: ReactNode }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="text-lg font-bold leading-tight">Discord Issue Tracker</div>
          <div className="mt-1 text-xs text-slate-300">Internal v1</div>
        </div>
        <nav className="grid gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="nav-item">
                <Icon size={17} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto grid gap-3 border-t border-white/10 pt-4">
          <div className="flex items-center gap-2 text-sm text-slate-200">
            <UserRoundCheck size={17} aria-hidden="true" />
            <div className="min-w-0">
              <div className="truncate font-semibold">{user.name}</div>
              <div className="truncate text-xs text-slate-400">{user.email}</div>
            </div>
          </div>
          <form action={logoutAction}>
            <button className="btn btn-ghost w-full justify-start" type="submit">
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="content-shell">{children}</main>
    </div>
  );
}
