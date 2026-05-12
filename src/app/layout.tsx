import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { NavShell } from "@/components/nav-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Discord Issue Tracker",
  description: "Internal Discord issue tracker",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();

  return (
    <html lang="en">
      <body>{user ? <NavShell user={user}>{children}</NavShell> : children}</body>
    </html>
  );
}
