import { notFound } from "next/navigation";
import Dashboard, { type Section } from "@/components/dashboard";
import PublicInsights from "@/components/public-summary";
import { currentUser } from "@/lib/auth";

const sections:Section[]=["overview","dispatcher","driver","shipments","analytics","team","academy"];
export const dynamic="force-dynamic";
export default async function WorkspaceSection({params}:{params:Promise<{section:string}>}){
  const {section}=await params;
  if(!sections.includes(section as Section))notFound();
  if(["overview","analytics","academy"].includes(section)){
    let user = null;
    try { user = await currentUser(); } catch { /* public summary remains available if auth storage is unavailable */ }
    if(!user) return <PublicInsights section={section as "overview"|"analytics"|"academy"}/>;
  }
  return <Dashboard initialSection={section as Section}/>;
}
