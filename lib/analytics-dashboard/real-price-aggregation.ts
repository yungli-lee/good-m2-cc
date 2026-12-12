import { normalizeSource } from "./source-aggregation.ts";

export type RealPriceEvent = {
  event_name: string;
  session_id: string | null;
  utm_source: string | null;
  utm_content: string | null;
  referrer: string | null;
  event_properties: unknown;
};
type Totals = {
  pageViews: number; sessions: number; searches: number;
  results: number; empty: number; failed: number;
};
const row = () => ({ pageViews: 0, searches: 0, results: 0, empty: 0, failed: 0, sessions: new Set<string>() });

export function aggregateRealPriceAnalytics(events: RealPriceEvent[]) {
  const groups = { all: row(), facebook: row(), demo: row(), google: row(), direct: row(), other: row() };
  for (const e of events) {
    const source = normalizeSource(e.utm_source, e.referrer);
    const key = /^(?:facebook|(?:[a-z0-9-]+\.)*facebook\.com|fb|fb\.com)$/.test(source) ? "facebook"
      : /^(?:google|(?:[a-z0-9-]+\.)*google\.[a-z.]+)$/.test(source) ? "google"
      : source === "direct" ? "direct" : "other";
    const segments = [groups.all, groups[key]];
    if (key === "facebook" && e.utm_content === "real_price_demo_01") segments.push(groups.demo);
    for (const g of segments) {
      if (e.event_name === "page_view") {
        g.pageViews++;
        if (e.session_id) g.sessions.add(e.session_id);
      } else if (e.event_name === "real_price_search" && typeof e.event_properties === "object" && e.event_properties !== null) {
        const props = e.event_properties as Record<string, unknown>;
        if (props.phase === "submitted") g.searches++;
        else if (props.phase === "finished") {
          if (props.outcome === "results") g.results++;
          else if (props.outcome === "empty") g.empty++;
          else if (props.outcome === "unavailable" || props.outcome === "error") g.failed++;
        }
      }
    }
  }
  return Object.fromEntries(Object.entries(groups).map(([key, { sessions, ...counts }]) => [key, { ...counts, sessions: sessions.size }])) as Record<keyof typeof groups, Totals>;
}
