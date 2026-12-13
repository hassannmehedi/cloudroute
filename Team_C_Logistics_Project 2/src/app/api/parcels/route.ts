import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parcelInput } from "@/lib/validation";

export const dynamic = "force-dynamic";
const staff = ["ADMIN", "DISPATCHER", "DRIVER"] as const;

export async function GET() {
  const auth = await requireRoles([...staff]);
  if (auth.response) return auth.response;
  const parcels = await prisma.parcel.findMany({
    where: auth.user?.role === "DRIVER" ? { driverName: auth.user.driverName || "" } : {},
    orderBy: { updatedAt: "desc" }, take: 500
  });
  return NextResponse.json(parcels.map(p => ({ trackingId: p.trackingId, customer: p.customerName, address: p.address, driver: p.driverName, status: p.status, proof: p.proofNote, ...(auth.user?.role !== "DRIVER" ? { email: p.customerEmail } : {}), phone: p.customerPhone, created: p.createdAt, updated: p.updatedAt, trackingLink: `/track/${p.trackingToken || p.trackingId}` })));
}

export async function POST(request: NextRequest) {
  const auth = await requireRoles(["ADMIN", "DISPATCHER"]);
  if (auth.response) return auth.response;
  const parsed = parcelInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid parcel details" }, { status: 400 });
  const data = parsed.data;
  try {
    const parcel = await prisma.parcel.create({ data: {
      trackingId: data.trackingId.toUpperCase(), customerName: data.customer, address: data.address,
      driverName: data.driver, status: data.status, customerEmail: data.email, customerPhone: data.phone,
      trackingToken: randomBytes(24).toString("base64url")
    } });
    return NextResponse.json({ trackingId: parcel.trackingId, trackingLink: `/track/${parcel.trackingToken}` }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return NextResponse.json({ error: "That tracking ID already exists." }, { status: 409 });
    return NextResponse.json({ error: "Could not save parcel." }, { status: 500 });
  }
}
