import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notificationMode } from "@/lib/notifications";
import { toCustomerLocation } from "@/lib/customer-location";

type Context = { params: Promise<{ trackingId: string }> };
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest, context: Context) {
  const { trackingId: value } = await context.params;
  const parcel = await prisma.parcel.findFirst({ where: { OR: [{ trackingToken: value }, { trackingId: value.toUpperCase() }] }, include: { events: { orderBy: { createdAt: "asc" }, take: 30 }, notifications: { orderBy: { createdAt: "desc" }, take: 10 } } });
  if (!parcel) return NextResponse.json({ error: "We couldn't find that parcel. Check the link and try again." }, { status: 404 });
  const tokenMatch = value === parcel.trackingToken;
  const fix = tokenMatch && parcel.status === "In Transit"
    ? await prisma.driverLocation.findFirst({
        where: { trackingId: parcel.trackingId },
        orderBy: { updatedAt: "desc" },
        select: { latitude: true, longitude: true, updatedAt: true }
      })
    : null;
  const location = toCustomerLocation(fix, { secureLink: tokenMatch, status: parcel.status });
  return NextResponse.json({
    trackingId: parcel.trackingId, status: parcel.status, updated: parcel.updatedAt,
    destination: parcel.address.split(",").slice(-2).join(",").trim(), proof: parcel.proofNote,
    location,
    events: parcel.events.map(e => ({ status: e.status, proof: e.proofNote, at: e.createdAt })),
    notifications: parcel.notifications.map(n => ({ message: n.message, at: n.createdAt })), notificationMode: notificationMode()
  }, { headers: { "Cache-Control": "no-store, private" } });
}
