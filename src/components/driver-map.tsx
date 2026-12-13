"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";

type Fix={driver:string;trackingId:string;latitude:number;longitude:number;accuracy:number;updated:string;status:string};
function FitBounds({fixes}:{fixes:Fix[]}){
  const map=useMap();
  useEffect(()=>{
    if(!fixes.length)return;
    const points=fixes.map(f=>[f.latitude,f.longitude] as [number,number]);
    map.fitBounds(points as LatLngBoundsExpression,{padding:[35,35],maxZoom:13});
  },[fixes,map]);
  return null;
}

export default function DriverMap({locations}:{locations:Fix[]}){
  const center: [number,number]=locations.length?[locations[0].latitude,locations[0].longitude]:[23.8103,90.4125];
  return <MapContainer center={center} zoom={11} scrollWheelZoom={false} style={{height:280,width:"100%"}}>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
    {locations.map(fix=><CircleMarker key={fix.driver} center={[fix.latitude,fix.longitude]} radius={9} pathOptions={{color:"#fff",weight:3,fillColor:"#159a91",fillOpacity:.95}}><Popup><b>{fix.driver}</b><br/>Parcel {fix.trackingId}<br/>{fix.status}<br/>Updated {new Date(fix.updated).toLocaleTimeString()}</Popup></CircleMarker>)}
    <FitBounds fixes={locations}/>
  </MapContainer>;
}
