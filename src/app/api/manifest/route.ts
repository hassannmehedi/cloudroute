import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { manifestParcelInput } from "@/lib/validation";
import { z } from "zod";

const manifestEnvelope = z.object({
  partnerName: z.string().trim().min(2).max(120).default("Partner shop"),
  reference: z.string().trim().max(120).default("Daily manifest"),
  rows: z.array(z.unknown()).min(1).max(500)
});

export async function POST(request: NextRequest) {
  const auth = await requireRoles(["ADMIN", "DISPATCHER"]);
  if (auth.response) return auth.response;
  const parsed = manifestEnvelope.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid manifest" }, { status: 400 });
  const { rows, partnerName, reference } = parsed.data;
  const seen = new Set<string>();
  let imported = 0;
  let skipped = 0;
  const errors: { row: number; trackingId: string; reason: string }[] = [];
  for (const [index, raw] of rows.entries()) {
    const parsedRow = manifestParcelInput.safeParse(raw);
    if (!parsedRow.success) {
      skipped++;
      const trackingId = raw && typeof raw === "object" && "trackingId" in raw ? String(raw.trackingId).slice(0, 40) : "—";
      errors.push({ row: index + 1, trackingId, reason: parsedRow.error.issues[0]?.message || "Invalid parcel row" });
      continue;
    }
    const row = parsedRow.data;
    const id = row.trackingId.toUpperCase();
    if (seen.has(id)) { skipped++; errors.push({ row: index + 1, trackingId: id, reason: "Duplicate within manifest" }); continue; }
    seen.add(id);
    try {
      await prisma.parcel.create({ data: {
        trackingId: id, customerName: row.customer, address: row.address, driverName: row.driver,
        status: row.status, customerEmail: row.email, customerPhone: row.phone,
        trackingToken: randomBytes(24).toString("base64url")
      } });
      imported++;
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") { skipped++; errors.push({ row: index + 1, trackingId: id, reason: "Tracking ID already exists; existing parcel and status preserved" }); }
      else { skipped++; errors.push({ row: index + 1, trackingId: id, reason: "Could not save this row" }); }
    }
  }
  await prisma.manifest.create({ data: {
    partnerName, reference, rowCount: rows.length, imported, skipped,
    errors, createdBy: auth.user?.email || "unknown"
  } });
  return NextResponse.json({ imported, skipped, total: rows.length, errors }, { status: 201 });
}

export async function GET() {
  const auth = await requireRoles(["ADMIN", "DISPATCHER"]);
  if (auth.response) return auth.response;
  return NextResponse.json(await prisma.manifest.findMany({ orderBy: { createdAt: "desc" }, take: 25 }));
}
