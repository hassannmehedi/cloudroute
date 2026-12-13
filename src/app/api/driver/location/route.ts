import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRoles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const locationInput = z.object({ trackingId: z.string().min(4).max(40), latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), accuracy: z.number().min(0).max(50000).default(0) });

export async function GET() {
  const auth = await requireRoles(["ADMIN", "DISPATCHER", "DRIVER"]);
  if (auth.response) return auth.response;
  const where = auth.user?.role === "DRIVER" ? { driverName: auth.user.driverName || "" } : {};
  const locations = await prisma.driverLocation.findMany({ where, include: { parcel: true }, orderBy: { updatedAt: "desc" } });
  const fresh = locations.filter(l => Date.now() - l.updatedAt.getTime() < 2 * 60_000);
  return NextResponse.json(fresh.map(l => ({ driver: l.driverName, trackingId: l.trackingId, latitude: l.latitude, longitude: l.longitude, accuracy: l.accuracy, updated: l.updatedAt, status: l.parcel.status })));
}

export async function POST(request: NextRequest) {
  const auth = await requireRoles(["ADMIN", "DRIVER"]);
  if (auth.response) return auth.response;
  const parsed = locationInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Provide a valid location fix." }, { status: 400 });
  const parcel = await prisma.parcel.findUnique({ where: { trackingId: parsed.data.trackingId.toUpperCase() } });
  if (!parcel || parcel.status !== "In Transit") return NextResponse.json({ error: "Location sharing requires an in-transit parcel." }, { status: 404 });
  const driverName = auth.user?.role === "DRIVER" ? auth.user.driverName : parcel.driverName;
  if (!driverName || parcel.driverName !== driverName) return NextResponse.json({ error: "This parcel is not assigned to your driver account." }, { status: 403 });
  await prisma.driverLocation.upsert({
    where: { driverName },
    create: { driverName, trackingId: parcel.trackingId, latitude: parsed.data.latitude, longitude: parsed.data.longitude, accuracy: parsed.data.accuracy },
    update: { trackingId: parcel.trackingId, latitude: parsed.data.latitude, longitude: parsed.data.longitude, accuracy: parsed.data.accuracy, updatedAt: new Date() }
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireRoles(["ADMIN", "DRIVER"]);
  if (auth.response) return auth.response;
  const trackingId = request.nextUrl.searchParams.get("trackingId")?.trim().toUpperCase();
  if (auth.user?.role === "DRIVER") {
    await prisma.driverLocation.deleteMany({ where: { driverName: auth.user.driverName || "", ...(trackingId ? { trackingId } : {}) } });
  } else {
    if (!trackingId) return NextResponse.json({ error: "Choose a parcel before stopping location sharing." }, { status: 400 });
    const parcel = await prisma.parcel.findUnique({ where: { trackingId } });
    if (!parcel) return NextResponse.json({ error: "Parcel not found." }, { status: 404 });
    await prisma.driverLocation.deleteMany({ where: { driverName: parcel.driverName, trackingId } });
  }
  return NextResponse.json({ ok: true });
}
