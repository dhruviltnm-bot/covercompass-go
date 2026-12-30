import { apiFetch } from "@/api/client";
import type { MarketInsightDetail, MarketInsightListResponse } from "@/api/types";

/** Market insight (2026-11-25, brokers only). Served by the demo's mock API only (`src/mock/`). */
export function listMarketInsights(months: number): Promise<MarketInsightListResponse> {
  return apiFetch<MarketInsightListResponse>(`/market-insights?months=${months}`);
}

export function getMarketInsight(key: string, months: number): Promise<MarketInsightDetail> {
  return apiFetch<MarketInsightDetail>(`/market-insights/${key}?months=${months}`);
}
