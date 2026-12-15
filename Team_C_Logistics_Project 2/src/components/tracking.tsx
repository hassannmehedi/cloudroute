"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, Bell, CheckCircle2, Clock3, Package, PackageCheck, Search, Truck } from "lucide-react";

type Tracking = {
  trackingId: string;
  status: string;
  updated: string;
  destination: string;
  proof: string;
  events: { status: string; proof: string; at: string }[];
  notifications: { message: string; at: string }[];
  notificationMode: string;
  location: { latitude: number; longitude: number; updated: string } | null;
};
const progressSteps = ["Pending", "In Transit", "Delivered"];
const CustomerLocationMap = dynamic(() => import("@/components/customer-location-map"), {
  ssr: false,
  loading: () => <div className="customer-location-map-loading">Loading map…</div>
});

export default function TrackingPage({ trackingId: initial = "", compact = false }: { trackingId?: string; compact?: boolean }) {
  const [trackingId, setTrackingId] = useState(initial);
  const [result, setResult] = useState<Tracking | null>(null);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancelAlertOpen, setCancelAlertOpen] = useState(false);
  const lookupKey = useRef(initial);
  const cancelledAlertFor = useRef<string | null>(null);
  const trackingInput = useRef<HTMLInputElement>(null);

  const lookup = useCallback(async (id: string, keepCurrent = false) => {
    if (!keepCurrent) lookupKey.current = id.trim();
    setBusy(!keepCurrent);
    if (!keepCurrent) setError("");
    try {
      const response = await fetch(`/api/track/${encodeURIComponent(id.trim())}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Parcel was not found");
      setResult(data);
      if (data.status === "Cancelled" && cancelledAlertFor.current !== data.trackingId) {
        cancelledAlertFor.current = data.trackingId;
        setCancelAlertOpen(true);
      }
      if (!keepCurrent) setTrackingId(data.trackingId);
      setRefreshError("");
    } catch (cause) {
      const message = (cause as Error).message;
      if (keepCurrent) setRefreshError(message);
      else { setResult(null); setError(message); }
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!initial) return;
    const timer = window.setTimeout(() => void lookup(initial), 0);
    return () => window.clearTimeout(timer);
  }, [initial, lookup]);

  useEffect(() => {
    if (!result) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void lookup(lookupKey.current, true);
    }, 20000);
    return () => window.clearInterval(timer);
  }, [result, lookup]);

  const failed = result?.status === "Failed";
  const cancelled = result?.status === "Cancelled";
  const progress = result ? cancelled ? -1 : failed ? 2 : Math.max(0, progressSteps.indexOf(result.status)) : 0;
  function trackAnother() {
    setResult(null);
    setError("");
    setRefreshError("");
    setTrackingId("");
    lookupKey.current = "";
    cancelledAlertFor.current = null;
    setCancelAlertOpen(false);
    requestAnimationFrame(() => trackingInput.current?.focus());
  }
  const Container = compact ? "div" : "main";

  return (
    <Container className={compact ? "tracking-embed" : undefined} style={{ minHeight: compact ? "auto" : "100vh", padding: compact ? "12px 14px 28px" : "25px 14px", background: "radial-gradient(circle at 75% 0%,#e8f5f5 0,transparent 30%),#f6f8fb" }}>
      <div className="tracking-card">
        {!compact && <div className="tracking-logo"><span className="brand-mark"><Truck size={18} /></span><div>CloudRoute<div className="brand-sub" style={{ color: "#8291a0" }}>Team C · Mehedi & Friends</div></div></div>}
        <div className="tracking-hero">
          <div className="eyebrow" style={{ color: "#79dbce" }}>Customer parcel tracking</div>
          <h1>Where is your delivery?</h1>
          <div style={{ fontSize: 10, color: "#c6d8e5" }}>Open your sender&apos;s tracking link or enter a tracking number. No account is needed.</div>
          <form className="tracking-form" onSubmit={event => { event.preventDefault(); void lookup(trackingId); }}>
            <input ref={trackingInput} className="tracking-id-input" aria-label="Tracking ID" value={trackingId} onChange={event => setTrackingId(event.target.value)} placeholder="Enter tracking ID (e.g. CR-1002)" required />
            <button className="button button-primary" disabled={busy}><Search size={13} />{busy ? "Checking…" : "Track parcel"}</button>
          </form>
        </div>

        {error && <div className="notice error" role="alert" style={{ marginTop: 14 }}>{error}</div>}
        {result && <section aria-live="polite" style={{ paddingTop: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
            <div><div className="eyebrow">Tracking result</div><h2 style={{ fontSize: 17, margin: "4px 0", letterSpacing: "-.3px" }}>{result.trackingId}</h2><div className="hint">Destination area · {result.destination || "—"}</div></div>
            <span className={`status status-${result.status.toLowerCase().replaceAll(" ", "")}`}>{result.status}</span>
          </div>

          <div className="timeline" aria-label={`Parcel status: ${result.status}`}>
            {progressSteps.map((step, index) => {
              const failedStep = failed && index === 2;
              const StepIcon = failedStep ? AlertTriangle : index === 2 ? PackageCheck : index === 1 ? Truck : Package;
              return <div key={step} className={`timeline-step ${progress >= index ? "done" : ""} ${progress === index ? "current" : ""} ${failedStep ? "failed" : ""} ${result.status === "Delivered" && index === 2 ? "delivered-step" : ""}`}>
                <div className="timeline-dot"><StepIcon size={12}/></div>
                <div className="timeline-label">{failedStep ? "Delivery attempt failed" : step}</div>
              </div>;
            })}
          </div>
          <div className="tracking-update-row"><span>Last update · {new Date(result.updated).toLocaleString()}</span><span><Clock3 size={12} /> Refreshes every 20 seconds</span></div>
          {refreshError && <div className="notice" role="status" style={{ marginTop: 10 }}>The last refresh could not reach CloudRoute. Your current result is still shown; retry your tracking link in a moment.</div>}

          {failed && <div className="notice tracking-failed" role="status" style={{ marginTop: 14 }}><AlertTriangle size={15} /><div><b>Delivery attempt missed</b><br />The courier recorded a failed attempt. See the delivery note and latest event below.</div></div>}
          {cancelled && <div className="notice tracking-cancelled" role="status" style={{ marginTop: 14 }}><b>This shipment was cancelled.</b><br />Contact the sender if you need more information.</div>}
          {result.proof && <div className="notice" style={{ marginTop: 14 }}><b>Latest delivery note</b><br />{result.proof}</div>}

          {result.status === "In Transit" && <section className="customer-location-panel" aria-label="Live parcel location">
            <div className="tracking-section-heading"><Truck size={14} /><div><b>Live parcel location</b><div className="activity-meta">Approximate courier position · tracking ID lookup</div></div></div>
            {result.location ? <><div className="activity-meta" style={{ marginBottom: 9 }}>Last location update · {new Date(result.location.updated).toLocaleString()}</div><CustomerLocationMap location={result.location} /></> : <div className="notice">Live location is temporarily unavailable. It appears only while the parcel is In Transit and the driver has location sharing active. Try again when the driver&apos;s latest location is available.</div>}
          </section>}

          <section className="tracking-notifications" aria-label="Delivery notifications">
            <div className="tracking-section-heading"><Bell size={14} /><div><b>Delivery notifications</b><div className="activity-meta">{result.notificationMode === "simulated" ? "Simulated in CloudRoute only; no SMS or email is sent." : "Notification activity for this parcel."}</div></div></div>
            {result.notifications.length ? result.notifications.map((notification, index) => <div className="tracking-event" key={`${notification.at}-${index}`}><div className="activity-title">{notification.message}</div><div className="activity-meta">{new Date(notification.at).toLocaleString()}</div></div>) : <div className="hint">No status notification has been recorded yet. A delivery update will appear here after the courier records one.</div>}
          </section>

          <section className="tracking-events" aria-label="Delivery status history">
            <div className="tracking-section-heading"><CheckCircle2 size={14} /><b>Delivery status history</b></div>
            {result.events.length ? result.events.map((event, index) => <div className="tracking-event" key={`${event.at}-${index}`}><div className="activity-title">{event.status}</div><div className="activity-meta">{new Date(event.at).toLocaleString()}</div>{event.proof && <div className="proof tracking-proof">Delivery note · {event.proof}</div>}</div>) : <div className="hint">No delivery events have been recorded yet.</div>}
          </section>
        </section>}

        <div style={{ borderTop: "1px solid #edf1f5", marginTop: 22, paddingTop: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}><button type="button" className="button" onClick={trackAnother}><Search size={12} /> Track another parcel</button><span className="hint">No sign-in required</span></div>
      </div>
      {cancelAlertOpen && result?.status === "Cancelled" && <div className="tracking-alert-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setCancelAlertOpen(false); }}>
        <section className="tracking-cancel-alert" role="alertdialog" aria-modal="true" aria-labelledby="tracking-cancel-title" aria-describedby="tracking-cancel-description">
          <span className="tracking-cancel-alert-icon"><AlertTriangle size={22}/></span>
          <div className="eyebrow">Parcel update</div>
          <h2 id="tracking-cancel-title">This parcel was cancelled</h2>
          <p id="tracking-cancel-description">Tracking ID <b>{result.trackingId}</b> has been cancelled. Contact the sender if you need more information.</p>
          <button className="button button-primary" onClick={() => setCancelAlertOpen(false)}>Got it</button>
        </section>
      </div>}
    </Container>
  );
}
