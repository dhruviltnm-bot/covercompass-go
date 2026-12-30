import { useQuery } from "@tanstack/react-query";
import { getMarketIntelligence } from "@/api/endpoints/marketIntelligence";

export function useMarketIntelligence() {
  return useQuery({ queryKey: ["market-intelligence"], queryFn: getMarketIntelligence, staleTime: Infinity });
}
