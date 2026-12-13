import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireRoles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const input = z.object({ name: z.string().trim().min(2).max(120), email: z.string().email().max(254), password: z.string().min(12).max(200), role: z.enum(["ADMIN", "DISPATCHER", "DRIVER"]), driverName: z.string().trim().min(2).max(120).optional() });
export async function GET() {
  const auth = await requireRoles(["ADMIN"]);
  if (auth.response) return auth.response;
  return NextResponse.json(await prisma.user.findMany({ select: { id: true, name: true, email: true, role: true, driverName: true, active: true, createdAt: true }, orderBy: { createdAt: "desc" } }));
}
export async function POST(request: NextRequest) {
  const auth = await requireRoles(["ADMIN"]);
  if (auth.response) return auth.response;
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid team member details" }, { status: 400 });
  if (parsed.data.role === "DRIVER" && !parsed.data.driverName) return NextResponse.json({ error: "Driver accounts need an assigned driver name." }, { status: 400 });
  try {
    const user = await prisma.user.create({ data: {
      name: parsed.data.name, email: parsed.data.email.toLowerCase(), passwordHash: await bcrypt.hash(parsed.data.password, 12),
      role: parsed.data.role, driverName: parsed.data.role === "DRIVER" ? parsed.data.driverName : null
    }, select: { id: true, name: true, email: true, role: true, driverName: true } });
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return NextResponse.json({ error: "Email or driver name is already in use." }, { status: 409 });
    return NextResponse.json({ error: "Could not create team member." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireRoles(["ADMIN"]);
  if (auth.response) return auth.response;
  const parsed = z.object({ id: z.string().min(1), active: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid team account update." }, { status: 400 });
  if (parsed.data.id === auth.user?.id && !parsed.data.active) return NextResponse.json({ error: "You cannot deactivate your own account." }, { status: 409 });
  try {
    const updated = await prisma.user.update({ where: { id: parsed.data.id }, data: { active: parsed.data.active }, select: { id: true, active: true } });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Team member not found." }, { status: 404 });
  }
}
