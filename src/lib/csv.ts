export type ManifestRow = { trackingId:string; customer:string; address:string; driver:string; status:string; email:string; phone:string };

export function parseManifestCsv(csv:string):ManifestRow[]{
  const records:string[][]=[];let row:string[]=[],cell="",quoted=false;
  for(let i=0;i<csv.length;i++){
    const c=csv[i];
    if(c==='"'&&quoted&&csv[i+1]==='"'){cell+='"';i++}
    else if(c==='"')quoted=!quoted;
    else if(c===","&&!quoted){row.push(cell);cell=""}
    else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&csv[i+1]==="\n")i++;row.push(cell);if(row.some(v=>v.trim()))records.push(row);row=[];cell=""}
    else cell+=c;
  }
  if(quoted)throw new Error("Manifest CSV contains an unfinished quoted field.");
  row.push(cell);if(row.some(v=>v.trim()))records.push(row);
  if(records.length<2)throw new Error("Manifest CSV must include a header and at least one parcel row.");
  const headers=records.shift()!.map(v=>v.trim().toLowerCase());
  const pick=(record:Record<string,string>,...keys:string[])=>keys.map(k=>record[k]).find(v=>v?.trim())?.trim()||"";
  return records.map(values=>{const record=Object.fromEntries(headers.map((h,i)=>[h,(values[i]||"").trim()]));return {
    trackingId:pick(record,"trackingid","tracking id"),customer:pick(record,"customer","recipient"),address:pick(record,"address","destination"),
    driver:pick(record,"driver")||"Unassigned",status:pick(record,"status")||"Pending",email:pick(record,"email"),phone:pick(record,"phone")
  }});
}
