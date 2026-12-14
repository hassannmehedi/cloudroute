const allowed:Record<string,string[]>={Pending:["In Transit"],"In Transit":["Delivered","Failed"],Failed:["In Transit"],Delivered:[]};
export function canTransitionStatus(from:string,to:string){return (allowed[from]||[]).includes(to)}

export function canEditParcelDetails(status:string){return ["Pending","In Transit","Failed"].includes(status)}
export function canCancelParcel(status:string){return ["Pending","In Transit","Failed"].includes(status)}
