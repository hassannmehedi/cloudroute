"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";

type CustomerLocation = { latitude: number; longitude: number; updated: string };

function FollowLocation({ latitude, longitude }: { latitude: number; longitude: number }) {
  const map = useMap();
  useEffect(() => { map.setView([latitude, longitude], 13, { animate: true }); }, [latitude, longitude, map]);
  return null;
}

export default function CustomerLocationMap({ location }: { location: CustomerLocation }) {
  const center: [number, number] = [location.latitude, location.longitude];
  return <div className="customer-location-map">
    <MapContainer center={center} zoom={13} scrollWheelZoom={false} style={{ height: 250, width: "100%" }}>
      <FollowLocation latitude={location.latitude} longitude={location.longitude} />
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <CircleMarker center={center} radius={10} pathOptions={{ color: "#fff", weight: 3, fillColor: "#2288c9", fillOpacity: 0.95 }}>
        <Popup>Approximate courier location<br />Updated {new Date(location.updated).toLocaleTimeString()}</Popup>
      </CircleMarker>
    </MapContainer>
  </div>;
}
