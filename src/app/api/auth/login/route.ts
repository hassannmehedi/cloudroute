import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { bootstrapAdmin, createSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(200) });
const attempts = new Map<string, { count: number; reset: number }>();

export async function POST(request: NextRequest) {
  const key = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const current = attempts.get(key);
  if (current && current.reset > Date.now() && current.count >= 8) return NextResponse.json({ error: "Too many attempts. Try again shortly." }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  await bootstrapAdmin();
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (!user?.active || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    attempts.set(key, { count: (current?.count || 0) + 1, reset: current?.reset && current.reset > Date.now() ? current.reset : Date.now() + 15 * 60_000 });
    return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  }
  attempts.delete(key);
  await createSession(user.id);
  return NextResponse.json({ user: { name: user.name, email: user.email, role: user.role } });
}
