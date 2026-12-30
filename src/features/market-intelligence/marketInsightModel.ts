import { Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import type { MarketSignal, MarketSource } from "@/api/types";

export const MARKET_PATH = "/market-intelligence";

export type Months = 3 | 6 | 12;
export const PERIODS: { value: `${Months}`; label: string }[] = [
  { value: "3", label: "3 months" },
  { value: "6", label: "6 months" },
  { value: "12", label: "12 months" },
];

/** The chosen period lives in the address, so it carries from the list to a market and back. */
export function monthsFrom(params: URLSearchParams): Months {
  const n = Number(params.get("months"));
  return n === 3 || n === 6 ? n : 12;
}

/** Falling isn't good or bad in itself, so direction is shown by an arrow and words, never by colour. */
export const DIRECTION: Record<MarketSignal, { label: string; icon: LucideIcon }> = {
  softening: { label: "Rates falling", icon: TrendingDown },
  firming: { label: "Rates rising", icon: TrendingUp },
  neutral: { label: "Rates level", icon: Minus },
};

export const OUTSIDE: Record<MarketSignal, string> = {
  softening: "Prices falling",
  firming: "Prices rising",
  neutral: "Prices level",
};

export const SOURCE_KIND: Record<MarketSource["kind"], string> = {
  article: "Article",
  report: "Report",
  interview: "Interview",
};

/** "−7.4%", "+3.1%", "0.0%". */
export function signed(n: number): string {
  const size = `${Math.abs(n).toFixed(1)}%`;
  return n < 0 ? `−${size}` : n > 0 ? `+${size}` : size;
}

export const gbp = (n: number) => `£${n.toLocaleString("en-GB")}`;
