import { apiFetch } from "@/api/client";
import type { MarketIntelligenceResponse } from "@/api/types";

/** Market Intelligence (2026-11-13). Served by the demo's mock API only (`src/mock/`). */
export function getMarketIntelligence(): Promise<MarketIntelligenceResponse> {
  return apiFetch<MarketIntelligenceResponse>("/market-intelligence");
}
