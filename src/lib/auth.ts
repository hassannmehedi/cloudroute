import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export type UserRole = "ADMIN" | "DISPATCHER" | "DRIVER";
const COOKIE = "cloudroute_session";
const SESSION_MS = 1000 * 60 * 60 * 12;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MS);
  await prisma.session.create({ data: { id: digest(token), userId, expiresAt } });
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt });
}

export async function clearSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { id: digest(token) } });
  jar.delete(COOKIE);
}

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { id: digest(token) }, include: { user: true } });
  if (!session || session.expiresAt <= new Date() || !session.user.active) return null;
  return session.user;
}

export async function requireRoles(roles: UserRole[]) {
  const user = await currentUser();
  if (!user) return { user: null, response: NextResponse.json({ error: "Sign in required" }, { status: 401 }) };
  if (!roles.includes(user.role as UserRole)) return { user, response: NextResponse.json({ error: "You do not have access to this action" }, { status: 403 }) };
  return { user, response: null };
}

export async function bootstrapAdmin() {
  const email = (process.env.ADMIN_EMAIL || "admin@cloudroute.local").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || password.length < 12) return;
  const bcrypt = await import("bcryptjs");
  await prisma.user.upsert({
    where: { email }, update: {},
    create: { name: process.env.ADMIN_NAME || "CloudRoute Admin", email, passwordHash: await bcrypt.hash(password, 12), role: "ADMIN" }
  });
}
