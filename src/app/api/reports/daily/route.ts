import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export async function GET() {
  const auth = await requireRoles(["ADMIN", "DISPATCHER"]);
  if (auth.response) return auth.response;
  const timezone = "Asia/Dhaka";
  const dateText = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const start = new Date(`${dateText}T00:00:00+06:00`);
  const events = await prisma.deliveryEvent.findMany({ where: { createdAt: { gte: start } }, include: { parcel: true }, orderBy: { createdAt: "desc" } });
  const failed = events.filter(e => e.status === "Failed");
  const updatedParcels = new Set(events.map(e => e.trackingId));
  return NextResponse.json({
    date: start.toISOString(), total: updatedParcels.size,
    delivered: events.filter(e => e.status === "Delivered").length,
    failed: failed.length, proof_records: events.filter(e => e.proofNote.trim()).length,
    failedAttempts: failed.map(e => ({ trackingId: e.trackingId, customer: e.parcel.customerName, address: e.parcel.address, driver: e.parcel.driverName, note: e.proofNote, at: e.createdAt }))
  });
}
