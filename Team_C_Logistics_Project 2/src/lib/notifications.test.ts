import { describe, expect, it } from "vitest";
import { statusMessage } from "./notifications";

describe("simulated customer notifications", () => {
  it("records the parcel status without copying private proof notes into the notification", () => {
    expect(statusMessage("CR-3001", "Failed")).toBe("CloudRoute update: parcel CR-3001 is now Failed.");
  });
});
