import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const input = z.object({ driver: z.string().trim().min(2).max(120), address: z.string().trim().min(5).max(300) });
type Context = { params: Promise<{ trackingId: string }> };
export async function PATCH(request: NextRequest, context: Context) {
  const auth = await requireRoles(["ADMIN", "DISPATCHER"]);
  if (auth.response) return auth.response;
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid assignment and destination." }, { status: 400 });
  const { trackingId } = await context.params;
  try {
    const parcel = await prisma.parcel.update({ where: { trackingId: trackingId.toUpperCase() }, data: { driverName: parsed.data.driver, address: parsed.data.address } });
    return NextResponse.json({ trackingId: parcel.trackingId, driver: parcel.driverName, address: parcel.address });
  } catch {
    return NextResponse.json({ error: "Parcel not found." }, { status: 404 });
  }
}
