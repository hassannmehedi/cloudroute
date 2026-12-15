import { z } from "zod";

export const statuses = ["Pending", "In Transit", "Delivered", "Failed"] as const;
export const parcelInput = z.object({
  trackingId: z.string().trim().min(4).max(40).regex(/^[A-Z0-9-]+$/i).optional(),
  customer: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(300),
  driver: z.string().trim().min(2).max(120).default("Unassigned"),
  status: z.enum(["Pending", "In Transit"]).default("Pending"),
  email: z.union([z.literal(""), z.string().email().max(254)]).default(""),
  phone: z.string().max(24).default("").refine(value => !value || /^\+[1-9]\d{7,14}$/.test(value), "Use an international phone number in +country-code format.")
});
export const manifestParcelInput = parcelInput.extend({
  trackingId: z.string().trim().min(4).max(40).regex(/^[A-Z0-9-]+$/i)
});

export const statusInput = z.object({
  status: z.enum(statuses), eventKey: z.string().uuid(), proof: z.string().trim().max(1000).default("")
}).superRefine((value, context) => {
  if (value.status === "Failed" && value.proof.length < 3) context.addIssue({ code: "custom", path: ["proof"], message: "Add a delivery note before recording a failed attempt." });
});


export function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Unexpected server error";
}
