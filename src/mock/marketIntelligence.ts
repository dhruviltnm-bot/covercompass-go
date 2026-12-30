/**
 * Market Intelligence on the mock API (2026-11-13), rebuilt from the existing Cover Compass app
 * (cover-compass25: MarketIntelligenceDashboard and the market_intelligence_aggregated view).
 *
 * The original aggregates the last 24 months of the firm's own placement outcomes. The demo has no
 * placement history, so it makes one up from a fixed seed: the same figures every time, and labelled
 * as demo data on screen. Each row is one insurer, class and industry; groups with fewer than three
 * placements are left out, and insurers are ranked within each class by win rate, then quote rate,
 * then placements, as in the original.
 */
import type { MarketIntelligenceResponse, MarketIntelligenceRow } from "@/api/types";

export const POLICY_TYPES = [
  "Farm Combined",
  "Commercial Combined",
  "Commercial Motor",
  "Property",
  "Public Liability",
  "Employers' Liability",
  "Professional Indemnity",
  "Cyber",
  "Directors & Officers",
];

/** Typical average premium for each class, before each insurer's own variation. */
const BASE_PREMIUM: Record<string, number> = {
  "Farm Combined": 9_500,
  "Commercial Combined": 14_000,
  "Commercial Motor": 38_000,
  Property: 22_000,
  "Public Liability": 6_500,
  "Employers' Liability": 8_000,
  "Professional Indemnity": 7_500,
  Cyber: 5_500,
  "Directors & Officers": 6_000,
};

/** Who writes what in the demo market, and how strong each insurer is (0-1). */
const MARKET: { name: string; strength: number; types: string[]; industries: string[] }[] = [
  { name: "NFU Mutual", strength: 0.8, types: ["Farm Combined", "Commercial Motor", "Property"], industries: ["Agriculture"] },
  { name: "Intact", strength: 0.72, types: ["Farm Combined", "Property"], industries: ["Agriculture"] },
  { name: "Victor", strength: 0.5, types: ["Farm Combined"], industries: ["Agriculture"] },
  { name: "AGRi", strength: 0.55, types: ["Farm Combined", "Commercial Motor"], industries: ["Agriculture"] },
  { name: "Progeny", strength: 0.62, types: ["Farm Combined", "Public Liability"], industries: ["Agriculture"] },
  {
    name: "Aviva",
    strength: 0.7,
    types: ["Commercial Combined", "Property", "Public Liability", "Employers' Liability", "Farm Combined"],
    industries: ["Manufacturing", "Retail", "Hospitality / Leisure", "Agriculture"],
  },
  {
    name: "Allianz Commercial",
    strength: 0.66,
    types: ["Commercial Motor", "Commercial Combined", "Property"],
    industries: ["Transport / Logistics", "Construction", "Manufacturing"],
  },
  {
    name: "AXA Insurance",
    strength: 0.6,
    types: ["Commercial Combined", "Commercial Motor", "Employers' Liability"],
    industries: ["Transport / Logistics", "Retail", "Construction"],
  },
  { name: "QBE Insurance", strength: 0.58, types: ["Public Liability", "Employers' Liability", "Commercial Motor"], industries: ["Construction", "Transport / Logistics"] },
  { name: "Zurich Insurance", strength: 0.64, types: ["Property", "Commercial Combined"], industries: ["Property / Real Estate", "Manufacturing"] },
  { name: "RSA Insurance Group", strength: 0.52, types: ["Commercial Combined", "Property"], industries: ["Hospitality / Leisure", "Retail", "Property / Real Estate"] },
  { name: "Hiscox", strength: 0.75, types: ["Professional Indemnity", "Cyber", "Directors & Officers"], industries: ["Professional Services", "Technology"] },
  { name: "CFC Underwriting", strength: 0.78, types: ["Cyber", "Professional Indemnity"], industries: ["Technology", "Healthcare"] },
  { name: "Beazley", strength: 0.63, types: ["Cyber", "Directors & Officers"], industries: ["Healthcare", "Technology"] },
  { name: "Ecclesiastical", strength: 0.57, types: ["Property", "Public Liability"], industries: ["Hospitality / Leisure", "Healthcare"] },
];

/** A small seeded generator (mulberry32), so the demo market is the same on every visit. */
function random(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cached: MarketIntelligenceResponse | null = null;

export function marketIntelligence(): MarketIntelligenceResponse {
  if (cached) return cached;
  const next = random(20261113);
  const rows: Omit<MarketIntelligenceRow, "competitiveness_ranking">[] = [];
  for (const insurer of MARKET) {
    for (const type of insurer.types) {
      for (const industry of insurer.industries) {
        // Farm Combined is only ever agricultural; other classes skip farms.
        if ((type === "Farm Combined") !== (industry === "Agriculture")) continue;
        const placements = Math.round(3 + next() * 40 * insurer.strength);
        const quoted = Math.round(placements * (0.55 + next() * 0.4));
        const wins = Math.min(quoted, Math.round(quoted * (0.3 + insurer.strength * 0.55 + (next() - 0.5) * 0.2)));
        rows.push({
          underwriter_name: insurer.name,
          policy_type: type,
          industry,
          total_placements: placements,
          win_rate_percentage: Math.round((wins / placements) * 1000) / 10,
          quote_rate_percentage: Math.round((quoted / placements) * 1000) / 10,
          avg_premium: Math.round((BASE_PREMIUM[type] * (0.7 + next() * 0.7)) / 50) * 50,
          avg_response_days: Math.round((2 + next() * 8 - insurer.strength * 2) * 10) / 10,
        });
      }
    }
  }
  const ranked: MarketIntelligenceRow[] = [];
  for (const type of POLICY_TYPES) {
    rows
      .filter((r) => r.policy_type === type)
      .sort(
        (a, b) =>
          b.win_rate_percentage - a.win_rate_percentage ||
          b.quote_rate_percentage - a.quote_rate_percentage ||
          b.total_placements - a.total_placements,
      )
      .forEach((r, i) => ranked.push({ ...r, competitiveness_ranking: i + 1 }));
  }
  cached = { rows: ranked, data_points: ranked.reduce((s, r) => s + r.total_placements, 0), period_months: 24 };
  return cached;
}
