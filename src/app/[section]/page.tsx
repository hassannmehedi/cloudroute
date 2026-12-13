import { notFound } from "next/navigation";
import Dashboard, { type Section } from "@/components/dashboard";

const sections:Section[]=["overview","dispatcher","driver","shipments","analytics","team","academy"];
export const dynamic="force-dynamic";
export default async function WorkspaceSection({params}:{params:Promise<{section:string}>}){
  const {section}=await params;
  if(!sections.includes(section as Section))notFound();
  return <Dashboard key={section} initialSection={section as Section}/>;
}
