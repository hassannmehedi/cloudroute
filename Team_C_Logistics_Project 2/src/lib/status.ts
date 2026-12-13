const allowed:Record<string,string[]>={Pending:["In Transit"],"In Transit":["Delivered","Failed"],Failed:["In Transit"],Delivered:[]};
export function canTransitionStatus(from:string,to:string){return (allowed[from]||[]).includes(to)}
