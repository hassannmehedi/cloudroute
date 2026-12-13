import { describe, expect, it } from "vitest";
import { parcelInput, statusInput } from "./validation";

describe("parcel and delivery validation",()=>{
  it("requires proof when a delivery attempt fails",()=>{
    expect(statusInput.safeParse({status:"Failed",eventKey:"9c6f8a4e-5f83-4ed1-8c14-7b0c588cbe87",proof:""}).success).toBe(false);
    expect(statusInput.safeParse({status:"Failed",eventKey:"9c6f8a4e-5f83-4ed1-8c14-7b0c588cbe87",proof:"Customer unavailable"}).success).toBe(true);
  });
  it("rejects invalid contact details and initial terminal statuses",()=>{
    const input={trackingId:"CR-44",customer:"Rina Rahman",address:"Dhaka, Bangladesh",driver:"Unassigned",status:"Pending",email:"",phone:"abc"};
    expect(parcelInput.safeParse(input).success).toBe(false);
    expect(parcelInput.safeParse({...input,phone:"",status:"Delivered"}).success).toBe(false);
  });
});
