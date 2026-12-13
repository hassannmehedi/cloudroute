import { describe, expect, it } from "vitest";
import { canTransitionStatus } from "./status";

describe("parcel status progression",()=>{
  it("allows the delivery lifecycle and a failed-attempt retry",()=>{
    expect(canTransitionStatus("Pending","In Transit")).toBe(true);
    expect(canTransitionStatus("In Transit","Delivered")).toBe(true);
    expect(canTransitionStatus("In Transit","Failed")).toBe(true);
    expect(canTransitionStatus("Failed","In Transit")).toBe(true);
  });
  it("blocks impossible transitions and changes after delivery",()=>{
    expect(canTransitionStatus("Pending","Delivered")).toBe(false);
    expect(canTransitionStatus("Delivered","Failed")).toBe(false);
  });
});
