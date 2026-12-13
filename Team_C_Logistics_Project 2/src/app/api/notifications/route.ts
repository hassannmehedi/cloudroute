import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export async function GET() {
  const auth = await requireRoles(["ADMIN", "DISPATCHER"]);
  if (auth.response) return auth.response;
  const rows = await prisma.notificationLog.findMany({ take: 30, orderBy: { createdAt: "desc" } });
  return NextResponse.json(rows.map(row => ({ id: row.id.toString(), eventKey: row.eventKey, trackingId: row.trackingId, message: row.message, createdAt: row.createdAt })));
}
