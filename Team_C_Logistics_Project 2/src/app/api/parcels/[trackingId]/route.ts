import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireRoles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canCancelParcel, canEditParcelDetails } from "@/lib/status";
import { z } from "zod";

const input = z.object({
  driver: z.string().trim().min(2).max(120).optional(),
  address: z.string().trim().min(5).max(300).optional(),
  customer: z.string().trim().min(2).max(120).optional(),
  email: z.union([z.literal(""), z.string().email().max(254)]).optional(),
  phone: z.string().trim().max(40).optional()
}).refine(data => Object.values(data).some(value => value !== undefined), "Enter at least one parcel field to update.");
type Context = { params: Promise<{ trackingId: string }> };
export async function PATCH(request: NextRequest, context: Context) {
  const auth = await requireRoles(["ADMIN", "DISPATCHER"]);
  if (auth.response) return auth.response;
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid assignment and destination." }, { status: 400 });
  const { trackingId } = await context.params;
  try {
    const current = await prisma.parcel.findUnique({ where: { trackingId: trackingId.toUpperCase() } });
    if (!current) return NextResponse.json({ error: "Parcel not found." }, { status: 404 });
    if (!canEditParcelDetails(current.status)) return NextResponse.json({ error: `A ${current.status.toLowerCase()} parcel can no longer be edited.` }, { status: 409 });
    const data = {
      ...(parsed.data.driver !== undefined ? { driverName: parsed.data.driver } : {}),
      ...(parsed.data.address !== undefined ? { address: parsed.data.address } : {}),
      ...(parsed.data.customer !== undefined ? { customerName: parsed.data.customer } : {}),
      ...(parsed.data.email !== undefined ? { customerEmail: parsed.data.email.toLowerCase() } : {}),
      ...(parsed.data.phone !== undefined ? { customerPhone: parsed.data.phone } : {})
    };
    const changed = await prisma.parcel.updateMany({ where: { trackingId: current.trackingId, status: current.status }, data });
    if (!changed.count) return NextResponse.json({ error: "The parcel changed while you were editing it. Refresh and try again." }, { status: 409 });
    const parcel = await prisma.parcel.findUniqueOrThrow({ where: { trackingId: current.trackingId } });
    return NextResponse.json({ trackingId: parcel.trackingId, driver: parcel.driverName, address: parcel.address });
  } catch {
    return NextResponse.json({ error: "Parcel not found." }, { status: 404 });
  }
}

const cancelInput = z.object({ reason: z.string().trim().max(300).optional() }).optional();
export async function DELETE(request: NextRequest, context: Context) {
  const auth = await requireRoles(["ADMIN", "DISPATCHER"]);
  if (auth.response) return auth.response;
  const parsed = cancelInput.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid cancellation note." }, { status: 400 });
  const { trackingId } = await context.params;
  try {
    const result = await prisma.$transaction(async tx => {
      const parcel = await tx.parcel.findUnique({ where: { trackingId: trackingId.toUpperCase() } });
      if (!parcel) throw Object.assign(new Error("Parcel not found."), { status: 404 });
      if (!canCancelParcel(parcel.status)) throw Object.assign(new Error(`A ${parcel.status.toLowerCase()} parcel cannot be cancelled.`), { status: 409 });
      const reason = parsed.data?.reason || "Cancelled by dispatch.";
      const eventKey = `cancel-${randomUUID()}`;
      const updated = await tx.parcel.updateMany({ where: { trackingId: parcel.trackingId, status: parcel.status }, data: { status: "Cancelled", proofNote: reason, updatedAt: new Date() } });
      if (!updated.count) throw Object.assign(new Error("The parcel changed. Refresh and try again."), { status: 409 });
      await tx.driverLocation.deleteMany({ where: { trackingId: parcel.trackingId } });
      await tx.deliveryEvent.create({ data: { eventKey, trackingId: parcel.trackingId, status: "Cancelled", proofNote: reason } });
      await tx.notificationLog.create({ data: { eventKey, trackingId: parcel.trackingId, message: `${parcel.trackingId} was cancelled.` } });
      return { trackingId: parcel.trackingId, status: "Cancelled" };
    });
    return NextResponse.json(result);
  } catch (error) {
    const known = error as { status?: number };
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not cancel parcel." }, { status: known.status || 500 });
  }
}
