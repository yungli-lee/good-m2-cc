import assert from "node:assert/strict";
import { analyticsEventRequestSchema } from "../lib/analytics/schemas.ts";
import { aggregateRealPriceAnalytics } from "../lib/analytics-dashboard/real-price-aggregation.ts";
const req = {
  event_id: "00000000-0000-4000-8000-000000000001",
  visitor_id: "00000000-0000-4000-8000-000000000002",
  session_id: "00000000-0000-4000-8000-000000000003",
  event_name: "real_price_search", event_version: 1,
  occurred_at: "2026-12-12T02:00:00Z", page_path: "/real-price", device_class: "mobile",
  utm_source: "facebook", utm_content: "real_price_demo_01"
} as const;
for (const outcome of ["results", "empty", "error", "unavailable"]) {
  assert(analyticsEventRequestSchema.safeParse({ ...req, event_properties: { phase: "finished", dataset: "presale", outcome } }).success);
}
const start = { phase: "submitted", dataset: "sale" };
assert(analyticsEventRequestSchema.safeParse({ ...req, event_properties: start }).success);
for (const key of ["road", "address", "district", "section", "query", "filters", "transaction_id"]) {
  assert(!analyticsEventRequestSchema.safeParse({ ...req, event_properties: { ...start, [key]: "not collected" } }).success);
}
assert(!analyticsEventRequestSchema.safeParse({ ...req, page_path: "/real-price?road=private", event_properties: start }).success);
assert(!analyticsEventRequestSchema.safeParse({ ...req, utm_term: "private", event_properties: start }).success);
assert(!analyticsEventRequestSchema.safeParse({ ...req, property_id: req.event_id, event_properties: start }).success);
assert(!analyticsEventRequestSchema.safeParse({ ...req, event_properties: { ...start, outcome: "results" } }).success);
const { all, facebook, demo, direct } = aggregateRealPriceAnalytics([
  { ...req, event_name: "page_view", referrer: null, event_properties: {} },
  { ...req, event_name: "page_view", referrer: null, event_properties: {} },
  { ...req, event_name: "page_view", utm_source: "direct", referrer: null, event_properties: {} },
  { ...req, referrer: null, event_properties: start },
  { ...req, referrer: null, event_properties: { phase: "finished", dataset: "sale", outcome: "empty" } },
  { ...req, referrer: null, event_properties: { phase: "finished", dataset: "sale", outcome: "error" } }
]);
assert.deepEqual(all, { pageViews: 3, sessions: 1, searches: 1, results: 0, empty: 1, failed: 1 });
assert.equal(facebook.pageViews, 2);
assert.equal(facebook.sessions, 1);
assert.equal(demo.searches, 1);
assert.equal(direct.searches, 0);
console.log("real price analytics privacy, classification and aggregation tests passed");
