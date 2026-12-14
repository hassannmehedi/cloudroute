import TrackingPage from "@/components/tracking";
import Link from "next/link";

export default function Home() {
  return <>
    <header className="public-home-nav">
      <Link href="/" className="public-home-brand"><span className="brand-mark">CR</span><span><b>CloudRoute</b><small>Team C · Mehedi & Friends</small></span></Link>
      <Link href="/login" className="button button-primary">Staff sign in <span aria-hidden="true">→</span></Link>
    </header>
    <TrackingPage />
    <section className="public-home-features" aria-label="CloudRoute features">
      <div><b>Track without an account</b><span>Enter the tracking number from your parcel confirmation.</span></div>
      <div><b>Follow delivery progress</b><span>See current status, recent updates and delivery notes.</span></div>
      <div><b>View approximate location</b><span>During transit, see the latest shared driver location when available.</span></div>
    </section>
  </>;
}
