import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getAnalyticsPeriod } from "./date-range.ts";
import type { AnalyticsRangePreset, DashboardEnvironment } from "./contracts.ts";
import { aggregateRealPriceAnalytics, type RealPriceEvent } from "./real-price-aggregation.ts";

export async function getRealPriceAnalytics(range: AnalyticsRangePreset, environment: DashboardEnvironment) {
  const db = createSupabaseAdminClient();
  const { start, end } = getAnalyticsPeriod(range);
  const rows: RealPriceEvent[] = [];
  const size = 500;
  for (let startRow = 0; startRow <= 5_000; startRow += size) {
    const { data, error } = await db.from("analytics_events")
      .select("event_name,session_id,utm_source,utm_content,referrer,event_properties")
      .in("event_name", ["page_view", "real_price_search"])
      .or("page_path.eq./real-price,page_path.eq./real-price/,page_path.like./real-price#*,page_path.like./real-price/#*")
      .eq("environment", environment).eq("is_bot", false).eq("is_internal", false)
      .gte("occurred_at", start).lt("occurred_at", end)
      .order("occurred_at", { ascending: true }).order("id", { ascending: true })
      .range(startRow, startRow + (startRow === 5_000 ? 0 : size - 1));
    if (error) throw new Error("real_price_analytics_unavailable");
    if (startRow === 5_000 && data?.length) throw new Error("real_price_analytics_range_too_large");
    rows.push(...(data ?? []));
    if (!data || data.length < size) return aggregateRealPriceAnalytics(rows);
  }
  return aggregateRealPriceAnalytics(rows);
}
