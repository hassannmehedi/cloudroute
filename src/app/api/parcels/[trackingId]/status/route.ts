import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { statusInput } from "@/lib/validation";
import { canTransitionStatus } from "@/lib/status";
import { statusMessage, notificationMode } from "@/lib/notifications";

type Context = { params: Promise<{ trackingId: string }> };
const staff = ["ADMIN", "DISPATCHER", "DRIVER"] as const;

export async function PATCH(request: NextRequest, context: Context) {
  const auth = await requireRoles([...staff]);
  if (auth.response) return auth.response;
  const parsed = statusInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update" }, { status: 400 });
  const { trackingId } = await context.params;
  try {
    const result = await prisma.$transaction(async tx => {
      const parcel = await tx.parcel.findUnique({ where: { trackingId: trackingId.toUpperCase() } });
      if (!parcel) throw Object.assign(new Error("Parcel not found"), { status: 404 });
      if (auth.user?.role === "DRIVER" && auth.user.driverName !== parcel.driverName) throw Object.assign(new Error("This parcel is not assigned to your driver account"), { status: 403 });
      const duplicate = await tx.deliveryEvent.findUnique({ where: { eventKey: parsed.data.eventKey } });
      if (duplicate) return { duplicateEvent: true, status: parcel.status };
      if (!canTransitionStatus(parcel.status, parsed.data.status)) throw Object.assign(new Error(`Cannot change status from ${parcel.status} to ${parsed.data.status}`), { status: 409 });
      await tx.deliveryEvent.create({ data: { eventKey: parsed.data.eventKey, trackingId: parcel.trackingId, status: parsed.data.status, proofNote: parsed.data.proof } });
      const updatedCount = await tx.parcel.updateMany({ where: { trackingId: parcel.trackingId, status: parcel.status }, data: { status: parsed.data.status, proofNote: parsed.data.proof, updatedAt: new Date() } });
      if (updatedCount.count !== 1) throw Object.assign(new Error("This parcel was updated by another dispatcher. Refresh and try again."), { status: 409 });
      await tx.notificationLog.create({ data: { eventKey: parsed.data.eventKey, trackingId: parcel.trackingId, message: statusMessage(parcel.trackingId, parsed.data.status, parsed.data.proof) } });
      return { duplicateEvent: false, status: parsed.data.status };
    });
    return NextResponse.json({ ...result, notification: { mode: notificationMode(), sent: 0 } });
  } catch (error) {
    const known = error as { status?: number; code?: string };
    if (known.code === "P2002") return NextResponse.json({ duplicateEvent: true, notification: { mode: notificationMode(), sent: 0 } });
    const status = known.status || 500;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not update parcel" }, { status });
  }
}
