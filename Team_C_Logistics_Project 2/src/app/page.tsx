import Link from "next/link";
import { ArrowRight, BarChart3, Box, MapPinned, Radio, Truck, Video } from "lucide-react";
import TrackingPage from "@/components/tracking";
import { PublicSummary } from "@/components/public-summary";

export const dynamic = "force-dynamic";

const navigation = [
  { href: "/overview", label: "Overview" },
  { href: "/analytics", label: "Analytics & reports" },
  { href: "/shipments", label: "Shipments" },
  { href: "/team", label: "Team access" },
  { href: "/academy", label: "Video academy" },
  { href: "#tracking", label: "Track a parcel" },
  { href: "/dispatcher", label: "Dispatcher" },
  { href: "/driver", label: "Driver" }
];

export default function Home() {
  return <div className="public-site public-home-page">
    <header className="public-home-nav">
      <Link href="/" className="public-home-brand" aria-label="CloudRoute home"><span className="brand-mark"><Truck size={18}/></span><span><b>CloudRoute</b><small>Team C · Mehedi & Friends</small></span></Link>
      <nav className="public-nav-links" aria-label="All pages">{navigation.map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}</nav>
      <Link href="/login" className="button button-primary public-sign-in">Staff sign in <ArrowRight size={12}/></Link>
    </header>

    <main>
      <section className="public-workbench">
        <div className="public-home-copy">
          <div className="eyebrow"><span className="public-live-dot"/> SMART LOGISTICS PLATFORM</div>
          <h1>Clear delivery updates,<br/><em>all in one place.</em></h1>
          <p>CloudRoute connects customers, drivers, dispatchers, and administrators through one shared parcel workflow.</p>
          <div className="public-home-capabilities"><span><MapPinned size={14}/> Dispatch & live map</span><span><Radio size={14}/> Driver status updates</span><span><BarChart3 size={14}/> Reports & analytics</span></div>
          <div className="public-home-public-links"><Link href="/overview">Public overview <ArrowRight size={12}/></Link><Link href="/analytics">Daily reports <ArrowRight size={12}/></Link></div>
        </div>
        <section id="tracking" className="public-home-tracker">
          <div className="public-tracker-heading"><b>Customer parcel tracking</b><span>No account required</span></div>
          <TrackingPage compact />
          <div className="public-tracking-note"><MapPinned size={13}/> Approximate location appears during transit when driver sharing is active.</div>
        </section>
      </section>

      <PublicSummary compact />

      <section className="public-home-shortcuts" aria-label="Workspace and page links">
        <Link href="/dispatcher"><span className="shortcut-icon"><MapPinned size={16}/></span><span><b>Dispatcher</b><small>Stops, assignments, exceptions</small></span><ArrowRight size={13}/></Link>
        <Link href="/driver"><span className="shortcut-icon"><Radio size={16}/></span><span><b>Driver portal</b><small>Delivery progress and proof</small></span><ArrowRight size={13}/></Link>
        <Link href="/shipments"><span className="shortcut-icon"><Box size={16}/></span><span><b>Shipments</b><small>Create, edit, cancel, import</small></span><ArrowRight size={13}/></Link>
        <Link href="/academy"><span className="shortcut-icon"><Video size={16}/></span><span><b>Video academy</b><small>Product walkthroughs</small></span><ArrowRight size={13}/></Link>
      </section>

      <details className="public-home-about">
        <summary>About CloudRoute and what it includes</summary>
        <div className="public-about-content"><p><b>CloudRoute</b> is a smart logistics and parcel delivery platform created by <b>Team C – Mehedi & Friends</b>. It supports shipment creation, daily manifest imports, dispatcher assignments, driver delivery updates, customer tracking, approximate location sharing, failed-attempt proof, and analytics.</p><p>Overview, analytics, and video academy pages are available without staff sign-in. Shipment management and role-specific workspaces require an authorized staff account. Public reports contain aggregate totals only.</p><p>Customer status notifications shown by this build are simulated in CloudRoute; it does not send SMS or email.</p></div>
      </details>
    </main>
    <footer className="public-home-footer"><Link href="/" className="footer-brand">CloudRoute</Link><span>Team C – Mehedi & Friends</span><span>Customer tracking · No login required</span><Link href="/login">Staff sign in</Link></footer>
  </div>;
}
