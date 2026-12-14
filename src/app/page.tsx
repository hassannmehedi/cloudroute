import Link from "next/link";
import { ArrowRight, BarChart3, Check, ClipboardList, MapPinned, PackageCheck, Radio, Truck, Video } from "lucide-react";
import TrackingPage from "@/components/tracking";

const features = [
  { icon: MapPinned, title: "Dispatcher board", text: "Review active stops, assignments, fresh driver locations, and failed delivery notes." },
  { icon: Radio, title: "Driver portal", text: "Progress assigned parcels, record delivery proof, and share location while on route." },
  { icon: PackageCheck, title: "Customer tracking", text: "Customers can check status and available approximate location with a tracking number." },
  { icon: ClipboardList, title: "Shipments & manifest", text: "Create shipments or import a partner shop’s daily CSV manifest." },
  { icon: BarChart3, title: "Reports & analytics", text: "Review delivery performance, failed attempts, and daily proof records." },
  { icon: Video, title: "Video academy", text: "Watch the CloudRoute walkthrough and learn the delivery workflow." }
];

const workspaces = [
  { href: "/dispatcher", number: "01", icon: MapPinned, title: "Dispatcher", text: "Coordinate the day’s stops, assignments, and delivery exceptions.", action: "Open dispatcher workspace" },
  { href: "/driver", number: "02", icon: Radio, title: "Driver", text: "Manage assigned deliveries, status updates, proof, and optional location sharing.", action: "Open driver portal" },
  { href: "/overview", number: "03", icon: ClipboardList, title: "Admin", text: "Oversee shipments, team access, daily performance, and platform activity.", action: "Open admin workspace" }
];

export default function Home() {
  return <div className="public-site">
    <header className="public-home-nav">
      <Link href="/" className="public-home-brand" aria-label="CloudRoute home">
        <span className="brand-mark"><Truck size={19}/></span>
        <span><b>CloudRoute</b><small>Team C · Mehedi & Friends</small></span>
      </Link>
      <nav className="public-nav-links" aria-label="Main navigation">
        <a href="#platform">Platform</a>
        <a href="#how-it-works">How it works</a>
        <a href="#about">About</a>
      </nav>
      <div className="public-nav-actions">
        <a className="public-track-nav" href="#tracking">Track a parcel</a>
        <Link href="/login" className="button button-primary">Staff sign in <ArrowRight size={13}/></Link>
      </div>
    </header>

    <main>
      <section className="public-hero">
        <div className="public-hero-copy">
          <div className="eyebrow"><span className="public-live-dot"/> Connected delivery operations</div>
          <h1>Every parcel has a <em>clear path.</em></h1>
          <p>CloudRoute brings shipment planning, dispatch, driver updates, and customer tracking into one practical workspace.</p>
          <div className="public-hero-actions">
            <a href="#tracking" className="button button-primary">Track a delivery <ArrowRight size={14}/></a>
            <a href="#platform" className="public-text-link">Explore the platform <ArrowRight size={13}/></a>
          </div>
          <div className="public-hero-trust"><span><Check size={13}/> No account needed to track</span><span><Check size={13}/> Role-based staff access</span></div>
        </div>
        <div className="public-hero-art" aria-hidden="true">
          <div className="route-orbit orbit-one"/><div className="route-orbit orbit-two"/>
          <div className="route-stop stop-a"><span/><b>Pickup</b></div><div className="route-stop stop-b"><span/><b>On the way</b></div><div className="route-stop stop-c"><span/><b>Delivered</b></div>
          <div className="route-van"><Truck size={27}/></div>
          <div className="route-status-card"><span className="route-status-icon"><PackageCheck size={17}/></span><span><b>Delivery in progress</b><small>CloudRoute live status</small></span><i/></div>
        </div>
      </section>

      <section id="tracking" className="public-tracking-section">
        <div className="public-section-heading">
          <div className="eyebrow">For parcel recipients</div>
          <h2>Track your parcel</h2>
          <p>Enter the tracking number from your delivery message. Sign in is not required.</p>
        </div>
        <TrackingPage compact />
        <div className="public-tracking-note"><MapPinned size={14}/> Approximate driver location is shown during transit when the driver is sharing a recent location.</div>
      </section>

      <section id="platform" className="public-feature-section">
        <div className="public-section-heading">
          <div className="eyebrow">The CloudRoute platform</div>
          <h2>One delivery flow, clear tools for each team</h2>
          <p>Keep the same parcel record moving from the daily manifest through dispatch and final delivery.</p>
        </div>
        <div className="public-home-features" aria-label="CloudRoute platform features">
          {features.map(({ icon: Icon, title, text }) => <article key={title}><span className="public-feature-icon"><Icon size={17}/></span><b>{title}</b><span>{text}</span></article>)}
        </div>
      </section>

      <section id="how-it-works" className="public-how-section">
        <div className="public-section-heading">
          <div className="eyebrow">How it works</div>
          <h2>From scheduled stop to customer update</h2>
        </div>
        <div className="public-steps">
          <article><span>1</span><div><b>Schedule or import</b><p>Create a shipment or bring in the day’s stops from a partner CSV manifest.</p></div></article>
          <article><span>2</span><div><b>Dispatch and deliver</b><p>Assign stops, let drivers progress delivery status, and capture a note for a failed attempt.</p></div></article>
          <article><span>3</span><div><b>Keep customers informed</b><p>Customers look up a tracking number to view parcel status, history, and available approximate location.</p></div></article>
        </div>
      </section>

      <section className="public-portals">
        <div className="public-section-heading">
          <div className="eyebrow">Separate staff workspaces</div>
          <h2>Go to your role’s workspace</h2>
          <p>Sign in with your team account. The same delivery records power each role’s tools.</p>
        </div>
        <div className="public-portal-links">
          {workspaces.map(({ href, number, icon: Icon, title, text, action }) => <Link href={href} key={href}>
            <div className="portal-card-top"><span>{number}</span><Icon size={18}/></div>
            <b>{title}</b><small>{text}</small><span className="portal-card-action">{action}<ArrowRight size={13}/></span>
          </Link>)}
        </div>
      </section>

      <section id="about" className="public-about-section">
        <div className="public-about-mark"><Truck size={22}/></div>
        <div><div className="eyebrow">About CloudRoute</div><h2>Built around the whole parcel journey.</h2><p>CloudRoute is a smart logistics and parcel delivery platform created by <b>Team C – Mehedi & Friends</b>. It connects customers, drivers, dispatchers, and administrators through shared shipment status, delivery history, and operational reporting.</p></div>
      </section>

      <section className="public-faq-section" aria-label="Common questions">
        <div className="public-section-heading"><div className="eyebrow">Helpful details</div><h2>What to expect</h2></div>
        <div className="public-faq-grid">
          <article><h3>Do customers need an account?</h3><p>No. Enter a tracking number on this page to check parcel status and delivery history.</p></article>
          <article><h3>Why can’t I see a live location?</h3><p>The parcel must be In Transit and the driver must be sharing a recent location. The map shows an approximate position.</p></article>
          <article><h3>Are delivery notifications sent by SMS or email?</h3><p>Notifications shown in this version are simulated in CloudRoute; external SMS and email are not sent.</p></article>
        </div>
      </section>
    </main>

    <footer className="public-home-footer"><Link href="/" className="footer-brand">CloudRoute</Link><span>Team C – Mehedi & Friends</span><a href="#tracking">Track a parcel</a><Link href="/login">Staff sign in</Link></footer>
  </div>;
}
