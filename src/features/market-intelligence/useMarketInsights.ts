import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getMarketInsight, listMarketInsights } from "@/api/endpoints/marketInsights";

export function useMarketInsights(months: number) {
  return useQuery({
    queryKey: ["market-insights", "list", months],
    queryFn: () => listMarketInsights(months),
    placeholderData: keepPreviousData,
  });
}

export function useMarketInsight(key: string, months: number) {
  return useQuery({
    queryKey: ["market-insights", key, months],
    queryFn: () => getMarketInsight(key, months),
    // Changing the period keeps the page; another market must never show this one's figures.
    placeholderData: (previous) => (previous?.key === key ? previous : undefined),
  });
}
