import TrackingPage from "@/components/tracking";
import Link from "next/link";
import { BarChart3, ClipboardList, MapPinned, PackageCheck, Radio, Video } from "lucide-react";

const features = [
  { icon: MapPinned, title: "Dispatcher board", text: "See active stops, assigned drivers, live location updates, and failed delivery notes." },
  { icon: Radio, title: "Driver portal", text: "Progress assigned parcels, record delivery proof, and share location while on route." },
  { icon: PackageCheck, title: "Customer tracking", text: "Customers can check a parcel by tracking number without creating an account." },
  { icon: ClipboardList, title: "Shipments & manifest", text: "Create shipments or import a partner shop’s daily CSV manifest." },
  { icon: BarChart3, title: "Reports & analytics", text: "Review delivery performance, failed attempts, and daily proof records." },
  { icon: Video, title: "Video academy", text: "Watch the CloudRoute walkthrough and learn the delivery workflow." }
];

export default function Home() {
  return <>
    <header className="public-home-nav">
      <Link href="/" className="public-home-brand"><span className="brand-mark">CR</span><span><b>CloudRoute</b><small>Team C · Mehedi & Friends</small></span></Link>
      <Link href="/login" className="button button-primary">Staff sign in <span aria-hidden="true">→</span></Link>
    </header>
    <section className="public-home-intro">
      <div className="eyebrow">Smart logistics · connected delivery</div>
      <h1>Every parcel has a clear path.</h1>
      <p>Track a delivery as a customer, or sign in to the right workspace for your role. CloudRoute connects dispatch, drivers, shipments, and delivery reports.</p>
    </section>
    <TrackingPage />
    <section className="public-feature-section">
      <div className="eyebrow">One platform for the whole delivery journey</div>
      <h2>Everything your team needs to move parcels</h2>
      <div className="public-home-features" aria-label="CloudRoute features">
        {features.map(({ icon: Icon, title, text }) => <article key={title}><span className="public-feature-icon"><Icon size={17}/></span><b>{title}</b><span>{text}</span></article>)}
      </div>
    </section>
    <section className="public-portals">
      <div className="eyebrow">Role based workspaces</div>
      <h2>Go to your workspace</h2>
      <p>Sign in with your team account. Your role controls which tools and parcel actions are available.</p>
      <div className="public-portal-links">
        <Link href="/dispatcher"><MapPinned size={17}/><span><b>Dispatcher workspace</b><small>Manage stops, assignments, and delivery exceptions</small></span><span aria-hidden="true">→</span></Link>
        <Link href="/driver"><Radio size={17}/><span><b>Driver portal</b><small>Update parcel progress and share route location</small></span><span aria-hidden="true">→</span></Link>
        <Link href="/overview"><ClipboardList size={17}/><span><b>Admin workspace</b><small>Manage shipments, team access, and reports</small></span><span aria-hidden="true">→</span></Link>
      </div>
    </section>
    <footer className="public-home-footer">CloudRoute · Team C – Mehedi & Friends <span>Customer tracking is available without an account.</span></footer>
  </>;
}
