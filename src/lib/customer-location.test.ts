import { describe, expect, it } from "vitest";
import { toCustomerLocation } from "./customer-location";

const now = Date.parse("2026-12-14T00:00:00.000Z");
const freshFix = { latitude: 23.810301, longitude: 90.412345, updatedAt: new Date(now - 30_000) };

describe("public customer location", () => {
  it("shows only a rounded fresh fix for an in-transit parcel looked up by tracking ID", () => {
    expect(toCustomerLocation(freshFix, { status: "In Transit", now })).toEqual({
      latitude: 23.81,
      longitude: 90.412,
      updated: freshFix.updatedAt.toISOString()
    });
  });

  it("hides stale fixes and locations for parcels outside transit", () => {
    expect(toCustomerLocation({ ...freshFix, updatedAt: new Date(now - 121_000) }, { status: "In Transit", now })).toBeNull();
    expect(toCustomerLocation(freshFix, { status: "Delivered", now })).toBeNull();
  });
});
