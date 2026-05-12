import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getRepository } from "@/lib/prisma-repository";
import { verifyPassword } from "@/lib/password";
import type { UserRecord } from "@/lib/domain";

const cookieName = "discord_tracker_session";
const maxAgeSeconds = 60 * 60 * 24 * 30;

type SessionPayload = {
  userId: string;
  email: string;
  exp: number;
};

export async function getCurrentUser(): Promise<UserRecord | null> {
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(cookieName)?.value;
  const payload = verifySession(rawCookie);

  if (!payload) return null;

  const user = await getRepository().getUserById(payload.userId);
  return user;
}

export async function requireUser(): Promise<UserRecord> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireAdmin(): Promise<UserRecord> {
  const user = await requireUser();
  if (user.role !== "admin") {
    redirect("/");
  }
  return user;
}

export async function signIn(email: string, password: string): Promise<UserRecord | null> {
  const repo = getRepository();
  const user = await repo.getUserWithPasswordByEmail(email);

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return null;
  }

  const cookieStore = await cookies();
  cookieStore.set(cookieName, createSession(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  });

  return user;
}

export async function signOut(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(cookieName);
}

function createSession(user: Pick<UserRecord, "id" | "email">): string {
  const payload: SessionPayload = {
    userId: user.id,
    email: user.email,
    exp: Math.floor(Date.now() / 1000) + maxAgeSeconds,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = sign(body);
  return `${body}.${signature}`;
}

function verifySession(rawCookie: string | undefined): SessionPayload | null {
  if (!rawCookie) return null;

  const [body, signature] = rawCookie.split(".");
  if (!body || !signature) return null;

  const expected = sign(body);
  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(signature);

  if (expectedBuffer.length !== actualBuffer.length || !timingSafeEqual(expectedBuffer, actualBuffer)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function sign(value: string): string {
  const secret = process.env.APP_SESSION_SECRET;

  if (!secret || secret.length < 24) {
    throw new Error("APP_SESSION_SECRET must be set to a random string of at least 24 characters.");
  }

  return createHmac("sha256", secret).update(value).digest("base64url");
}
