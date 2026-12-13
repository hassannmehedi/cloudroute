import TrackingPage from "@/components/tracking";
export const dynamic="force-dynamic";
export default async function TrackOne({params}:{params:Promise<{trackingId:string}>}){const {trackingId}=await params;return <TrackingPage trackingId={trackingId}/>;}
