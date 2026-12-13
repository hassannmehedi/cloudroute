import { describe, expect, it } from "vitest";
import { parseManifestCsv } from "./csv";

describe("manifest CSV parsing",()=>{
  it("handles quoted commas, escaped quotes, CRLF and optional fields",()=>{
    const rows=parseManifestCsv('trackingId,customer,address,driver,status\r\nCR-1,"Rina, A.","2 Main St, Dhaka",Driver A,Pending\r\nCR-2,"Sam ""S"" Lee",Mirpur,,In Transit');
    expect(rows).toEqual([
      {trackingId:"CR-1",customer:"Rina, A.",address:"2 Main St, Dhaka",driver:"Driver A",status:"Pending",email:"",phone:""},
      {trackingId:"CR-2",customer:'Sam "S" Lee',address:"Mirpur",driver:"Unassigned",status:"In Transit",email:"",phone:""}
    ]);
  });
  it("rejects unclosed quotes and header-only manifests",()=>{
    expect(()=>parseManifestCsv('trackingId,customer\nCR-1,"Rina')).toThrow("unfinished quoted field");
    expect(()=>parseManifestCsv("trackingId,customer")).toThrow("header and at least one");
  });
});
