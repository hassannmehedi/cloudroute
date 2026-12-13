import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "CloudRoute — Smart Logistics",
  description: "A clearer way to plan, track and deliver every parcel. Team C – Mehedi & Friends.",
  applicationName: "CloudRoute"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
