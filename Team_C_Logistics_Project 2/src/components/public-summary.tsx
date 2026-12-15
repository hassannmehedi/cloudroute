import Link from "next/link";
import { prisma } from "@/lib/prisma";

const statuses = ["Pending", "In Transit", "Delivered", "Failed", "Cancelled"];
type SummaryData = { parcels: Record<string, number>; events: Record<string, number>; total: number };

async function getSummaryData(): Promise<SummaryData | null> {
  try {
    const [parcelGroups, eventGroups] = await Promise.all([
      prisma.parcel.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.deliveryEvent.groupBy({
        by: ["status"],
        where: { createdAt: { gte: new Date(new Date().setUTCHours(0, 0, 0, 0)) } },
        _count: { _all: true }
      })
    ]);
    const parcels = Object.fromEntries(parcelGroups.map(group => [group.status, group._count._all])) as Record<string, number>;
    const events = Object.fromEntries(eventGroups.map(group => [group.status, group._count._all])) as Record<string, number>;
    return { parcels, events, total: Object.values(parcels).reduce((sum, count) => sum + count, 0) };
  } catch {
    return null;
  }
}

export async function PublicSummary({ compact = false }: { compact?: boolean }) {
  const data = await getSummaryData();
  if (!data) return <div className="notice">Public summary is temporarily unavailable. Parcel tracking remains available.</div>;
  const { parcels, events, total } = data;
  const max = Math.max(1, ...statuses.map(status => parcels[status] || 0));

  if (compact) return <section className="public-overview-strip" aria-label="Public delivery overview">
    <Link href="/overview"><small>All parcels</small><b>{total}</b></Link>
    <Link href="/analytics"><small>In transit</small><b>{parcels["In Transit"] || 0}</b></Link>
    <Link href="/analytics"><small>Delivered</small><b>{parcels.Delivered || 0}</b></Link>
    <Link href="/analytics"><small>Failed attempts</small><b>{events.Failed || parcels.Failed || 0}</b></Link>
  </section>;

  return <div className="public-summary">
    <div className="public-summary-cards">
      <article><small>Total parcels</small><b>{total}</b><span>Across all shipment statuses</span></article>
      <article><small>In transit</small><b>{parcels["In Transit"] || 0}</b><span>Currently moving through the network</span></article>
      <article><small>Delivered</small><b>{parcels.Delivered || 0}</b><span>Marked complete</span></article>
      <article><small>Failed attempts today</small><b>{events.Failed || 0}</b><span>Recorded since the start of today (UTC)</span></article>
    </div>
    <section className="public-status-report" aria-label="Parcel status summary">
      <div className="public-report-heading"><div><b>Parcel status overview</b><small>Aggregated counts only · no recipient details shown</small></div><Link href="/analytics">View analytics <span aria-hidden="true">→</span></Link></div>
      {statuses.map(status => <div className="public-status-row" key={status}><span>{status}</span><div><i className={`bar-${status.toLowerCase().replaceAll(" ", "-")}`} style={{ width: `${((parcels[status] || 0) / max) * 100}%` }}/></div><b>{parcels[status] || 0}</b></div>)}
    </section>
    <section className="public-status-report public-daily-report">
      <div className="public-report-heading"><div><b>Today’s delivery report</b><small>Daily status updates recorded in CloudRoute</small></div></div>
      <div className="public-report-events">{["In Transit", "Delivered", "Failed", "Cancelled"].map(status => <div key={status}><span>{status}</span><b>{events[status] || 0}</b></div>)}</div>
    </section>
  </div>;
}

export default async function PublicInsights({ section }: { section: "overview" | "analytics" | "academy" }) {
  if (section === "academy") return <main className="public-insights-page">
    <header className="public-insights-nav"><Link href="/">CloudRoute</Link><nav><Link href="/overview">Overview</Link><Link href="/analytics">Analytics & reports</Link><Link href="/login">Staff sign in</Link></nav></header>
    <div className="public-insights-title"><small>CloudRoute learning</small><h1>Video academy</h1><p>Short walkthroughs for the shared parcel workflow and role-specific tools.</p></div>
    <div className="public-video-grid"><article><h2>CloudRoute walkthrough</h2><video controls preload="metadata" poster="/media/cloudroute-story-hero.svg"><source src="/media/tutorial-voiceover.mp4" type="video/mp4"/></video><p>Website tour · US English AI voice · demonstration data</p></article><article><h2>CloudRoute story</h2><video controls preload="metadata" poster="/media/cloudroute-story-hero.svg"><source src="/media/advertisement-voiceover.mp4" type="video/mp4"/></video><p>Platform introduction · US English AI voice</p></article></div>
  </main>;

  const isAnalytics = section === "analytics";
  return <main className="public-insights-page">
    <header className="public-insights-nav"><Link href="/">CloudRoute</Link><nav><Link href="/overview">Overview</Link><Link href="/analytics">Analytics & reports</Link><Link href="/academy">Video academy</Link><Link href="/login">Staff sign in</Link></nav></header>
    <div className="public-insights-title"><small>Public operations summary</small><h1>{isAnalytics ? "Analytics & daily reports" : "Delivery overview"}</h1><p>Shareable, read-only parcel counts. Customer, recipient, and driver details remain private.</p></div>
    <PublicSummary />
    <footer className="public-insights-footer"><Link href="/">← Back to CloudRoute home</Link><span>Updated when you load this page</span></footer>
  </main>;
}
