export const CUSTOMER_LOCATION_MAX_AGE_MS = 2 * 60 * 1000;

type LocationFix = {
  latitude: number;
  longitude: number;
  updatedAt: Date;
};

export function toCustomerLocation(
  fix: LocationFix | null,
  options: { secureLink: boolean; status: string; now?: number }
) {
  if (!fix || !options.secureLink || options.status !== "In Transit") return null;

  const age = (options.now ?? Date.now()) - fix.updatedAt.getTime();
  if (age < -30_000 || age > CUSTOMER_LOCATION_MAX_AGE_MS) return null;

  return {
    latitude: Math.round(fix.latitude * 1000) / 1000,
    longitude: Math.round(fix.longitude * 1000) / 1000,
    updated: fix.updatedAt.toISOString()
  };
}
