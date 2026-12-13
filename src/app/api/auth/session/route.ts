import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export async function GET() {
  const user = await currentUser();
  return NextResponse.json({ authenticated: !!user, user: user ? { name: user.name, email: user.email, role: user.role, driverName: user.driverName } : null });
}
