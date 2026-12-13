export function notificationMode() {
  return "simulated" as const;
}

export function statusMessage(trackingId: string, status: string, proof: string) {
  return `CloudRoute update: parcel ${trackingId} is now ${status}.${proof ? ` Note: ${proof}` : ""}`;
}
