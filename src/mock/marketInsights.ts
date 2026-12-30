/**
 * Market insight on the mock API (2026-11-25): for each insurance market, what's being said outside
 * (articles, reports, interviews) and what the quotes going through placement show.
 *
 * - **Outside sources are examples.** Nothing is collected online: titles and takeaways are made up,
 *   named by kind only (no real publisher or person), and labelled Example on screen.
 * - **Rates are always calculated**, never typed in: from an example quote history (fixed seed, the
 *   same every visit) plus the demo's own placements that have an expiring and a new premium. The
 *   synopsis is written from those figures. Too few quotes means no rate at all.
 * - Only totals leave here: no client or insurer is named from another brokerage's quotes.
 *
 * Pure: no storage.
 */
import type {
  MarketInsight,
  MarketInsightDetail,
  MarketOwnQuote,
  MarketSignal,
  MarketSource,
  Placement,
} from "@/api/types";

const DAY = 24 * 60 * 60 * 1000;
const MONTH = 30.4375 * DAY;
/** Fewer quotes than this and no rate is shown. */
export const MIN_QUOTES = 10;
const MIN_GROUP = 5;

/** One renewal quoted: its expiring premium, the new quote, and how the exposure changed. */
export interface MarketQuote {
  at: number;
  industry: string;
  expiring: number;
  quoted: number;
  /** 1.05 = 5% more to insure (turnover, vehicles…), so price is compared like for like. */
  exposure: number;
  /** How many insurers quoted for it. */
  insurers: number;
}

type Say = [kind: MarketSource["kind"], title: string, daysAgo: number, takeaway: string];

interface Market {
  key: string;
  label: string;
  /** Placement classes that belong to it, first match wins. */
  matches: RegExp | null;
  premium: number;
  /** Example history: rate targets for the last eight quarters (oldest first) and quotes in each. */
  trend: number[];
  perQuarter: number;
  industries: string[];
  signal: MarketSignal;
  capacity: "Increasing" | "Steady" | "Reducing";
  outside: string;
  drivers: string[];
  clients: string[];
  sources: Say[];
}

const MARKETS: Market[] = [
  {
    key: "cyber",
    label: "Cyber",
    matches: /cyber/i,
    premium: 5_500,
    trend: [0.04, 0.01, -0.02, -0.04, -0.05, -0.07, -0.08, -0.09],
    perQuarter: 14,
    industries: ["Technology", "Healthcare", "Professional Services"],
    signal: "softening",
    capacity: "Increasing",
    outside: "The UK cyber market is showing heavy competition because more capacity has come into the market.",
    drivers: ["New insurers and backers have entered", "Better security controls are bringing claims down", "Insurers are competing on cover as well as price"],
    clients: ["Good time to ask for a higher limit for a similar premium", "Check whether cover for suppliers' outages is included", "Clients with strong security have the most to gain"],
    sources: [
      ["report", "Cyber capacity and pricing outlook", 12, "New capacity is expected to keep prices under pressure into next year."],
      ["article", "Insurers widen cover as cyber competition grows", 20, "Wider cover is being offered without extra premium."],
      ["interview", "A cyber underwriter on what wins business", 33, "Evidence of tested backups makes the most difference to terms."],
      ["article", "Ransomware claims: fewer, but larger", 47, "Large losses remain the main risk to softer pricing."],
    ],
  },
  {
    key: "motor",
    label: "Commercial motor",
    matches: /fleet|motor/i,
    premium: 38_000,
    trend: [0.11, 0.1, 0.09, 0.08, 0.07, 0.05, 0.04, 0.03],
    perQuarter: 16,
    industries: ["Transport / Logistics", "Construction", "Retail"],
    signal: "firming",
    capacity: "Steady",
    outside: "The UK commercial motor market is still firm because repairs and parts cost more, although increases are easing.",
    drivers: ["Repair costs and waiting times remain high", "Electric vehicle repairs cost more", "Telematics is starting to earn better terms"],
    clients: ["Start renewals early and present claims actions clearly", "Show telematics and driver training results", "Review excesses as a way to manage cost"],
    sources: [
      ["report", "Fleet repair cost review", 9, "Repair cost inflation has slowed but not stopped."],
      ["interview", "A fleet underwriter on telematics", 26, "Insurers want to see the data being acted on."],
      ["article", "Hauliers face longer repair times", 41, "Time off the road is adding to claim costs."],
    ],
  },
  {
    key: "property",
    label: "Property",
    matches: /^property/i,
    premium: 22_000,
    trend: [0.06, 0.05, 0.03, 0.01, -0.01, -0.02, -0.04, -0.05],
    perQuarter: 12,
    industries: ["Property / Real Estate", "Retail", "Hospitality / Leisure"],
    signal: "softening",
    capacity: "Increasing",
    outside: "The UK property market is becoming more competitive because insurers have appetite to grow.",
    drivers: ["Insurers have growth targets to meet", "Rebuild costs are rising more slowly", "Flood and escape of water remain difficult"],
    clients: ["Check sums insured before chasing price", "Ask about longer-term agreements", "Highlight water leak protection"],
    sources: [
      ["report", "Commercial property market update", 15, "More insurers are quoting for well-managed risks."],
      ["article", "Underinsurance remains widespread", 30, "Sums insured are the first thing to check."],
      ["interview", "A property insurer on flood", 52, "Resilience measures are now part of the conversation."],
    ],
  },
  {
    key: "combined",
    label: "Commercial combined",
    matches: /^commercial combined/i,
    premium: 14_000,
    trend: [0.05, 0.04, 0.03, 0.02, 0.01, 0, -0.01, -0.01],
    perQuarter: 15,
    industries: ["Manufacturing", "Retail", "Hospitality / Leisure"],
    signal: "neutral",
    capacity: "Steady",
    outside: "The UK commercial combined market is steady, with insurers choosing carefully between good and average risks.",
    drivers: ["Plenty of insurers, but selective", "Hot works and combustible buildings need more detail", "Service is as important as price"],
    clients: ["A clear presentation is the best way to stand out", "Check the length of business interruption cover", "Deal with survey requirements before renewal"],
    sources: [
      ["article", "SME insurers sharpen their appetite", 18, "Clean risks are getting quicker, better terms."],
      ["report", "Business interruption lengths", 37, "Many businesses need longer than 12 months."],
      ["interview", "A regional insurer on service", 58, "Complete submissions are quoted first."],
    ],
  },
  {
    key: "farm",
    label: "Farm combined",
    matches: /farm/i,
    premium: 9_500,
    trend: [0.07, 0.07, 0.06, 0.06, 0.05, 0.05, 0.04, 0.05],
    perQuarter: 10,
    industries: ["Agriculture"],
    signal: "firming",
    capacity: "Steady",
    outside: "The UK farm market is firm because rural theft and machinery values are pushing claims up.",
    drivers: ["GPS and machinery theft", "Higher machinery values", "Diversified farms need wider cover"],
    clients: ["Update machinery values", "List tracking and security on every machine", "Check diversification is covered"],
    sources: [
      ["report", "Rural theft review", 11, "Organised theft is the main concern."],
      ["article", "Diversification leaves gaps in cover", 29, "New activities are often not declared."],
      ["interview", "A farm insurer on machinery", 44, "Trackers are becoming expected."],
    ],
  },
  {
    key: "liability",
    label: "Public and employers' liability",
    matches: /^(public|employers)/i,
    premium: 7_200,
    trend: [0.04, 0.03, 0.03, 0.02, 0.02, 0.01, 0.01, 0],
    perQuarter: 13,
    industries: ["Construction", "Manufacturing", "Retail"],
    signal: "neutral",
    capacity: "Steady",
    outside: "The UK liability market is stable, with closer questions on higher-hazard work.",
    drivers: ["Claims numbers are steady", "Cost of serious injury claims is rising", "Work at height still draws questions"],
    clients: ["Keep risk assessments up to date", "Check contract limits against cover", "Explain how subcontractors are checked"],
    sources: [
      ["article", "Injury claim costs edge up", 22, "The largest claims are growing fastest."],
      ["report", "Liability market review", 40, "Most trades are seeing level terms."],
    ],
  },
  {
    key: "professional_indemnity",
    label: "Professional indemnity",
    matches: /professional|\bPI\b/i,
    premium: 7_500,
    trend: [0.02, 0, -0.02, -0.03, -0.04, -0.06, -0.06, -0.07],
    perQuarter: 12,
    industries: ["Professional Services", "Technology", "Healthcare"],
    signal: "softening",
    capacity: "Increasing",
    outside: "The UK professional indemnity market is softening because insurers are returning to professions they left.",
    drivers: ["More insurers for design and technology firms", "Fire safety exclusions are being narrowed", "Claims experience has improved"],
    clients: ["Revisit exclusions added in recent years", "Compare any one claim with total limits", "Check cover for past work"],
    sources: [
      ["report", "Professional indemnity outlook", 14, "Competition is strongest for lower-hazard professions."],
      ["article", "Fire safety cover slowly returns", 35, "Exclusions are narrowing for some firms."],
      ["interview", "An underwriter on design risks", 49, "Clear contracts make the biggest difference."],
    ],
  },
  {
    key: "directors",
    label: "Directors and officers",
    matches: /directors|d&o/i,
    premium: 6_000,
    // The outside view is that it's steadying; the example quotes are still falling.
    trend: [-0.06, -0.07, -0.08, -0.08, -0.07, -0.06, -0.06, -0.05],
    perQuarter: 9,
    industries: ["Professional Services", "Technology"],
    signal: "neutral",
    capacity: "Steady",
    outside: "The UK directors and officers market is said to be levelling out after a long run of reductions.",
    drivers: ["Insurers say prices have reached a floor", "Company failures are being watched closely", "Plenty of capacity for private companies"],
    clients: ["Use savings to improve limits", "Check employment claims cover", "Be ready for questions on finances"],
    sources: [
      ["interview", "A management liability insurer on pricing", 16, "Says reductions can't continue."],
      ["article", "Company failures keep directors in focus", 31, "Financial strength is the key question."],
    ],
  },
  {
    key: "construction",
    label: "Construction",
    matches: /\bCAR\b|contract works|construction/i,
    premium: 30_000,
    trend: [0, 0, 0, 0, 0.02, 0.02, 0.03, 0.02],
    perQuarter: 1,
    industries: ["Construction"],
    signal: "firming",
    capacity: "Reducing",
    outside: "The UK construction market is cautious because insurers are concerned about water damage and contractor failures.",
    drivers: ["Escape of water on site", "Contractor insolvency", "Timber buildings have few insurers"],
    clients: ["Include a water management plan", "Explain contractor checks", "Approach the market early"],
    sources: [
      ["report", "Contract works losses", 19, "Water is now the most common large loss."],
      ["article", "Fewer insurers for timber frame", 45, "Early engagement is essential."],
    ],
  },
];

/** A small seeded generator (mulberry32), so the example history is the same on every visit. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function exampleHistory(market: Market, index: number, now: number): MarketQuote[] {
  const next = random(20261125 + index * 97);
  return market.trend.flatMap((target, q) =>
    Array.from({ length: market.perQuarter }, (): MarketQuote => {
      const expiring = Math.round(market.premium * (0.5 + next()));
      const exposure = 1 + (next() - 0.4) * 0.12;
      const rate = target + (next() - 0.5) * 0.06;
      return {
        at: now - ((market.trend.length - 1 - q) * 3 + next() * 3) * MONTH,
        industry: market.industries[Math.floor(next() * market.industries.length)],
        expiring,
        quoted: Math.round(expiring * exposure * (1 + rate)),
        exposure,
        insurers: 2 + Math.floor(next() * (market.capacity === "Increasing" ? 4 : 3)),
      };
    }),
  );
}

function premiumOf(text: string | null): number | null {
  const digits = text?.match(/£\s*([\d,]+)/)?.[1]?.replace(/,/g, "");
  const n = digits ? Number(digits) : NaN;
  return n > 0 ? n : null;
}

function marketOf(placement: Placement): Market | null {
  return MARKETS.find((m) => m.matches?.test(placement.class_of_business)) ?? null;
}

/** A placement's expiring premium against its new quotes; null when it doesn't have both. */
function pricesOf(p: Placement): { expiring: number; quotes: number[] } | null {
  const expiring = premiumOf(p.insurers.find((i) => i.is_expiring)?.premium ?? null);
  const quotes = p.insurers.filter((i) => !i.is_expiring).map((i) => premiumOf(i.premium)).filter((n): n is number => n !== null);
  return expiring && quotes.length ? { expiring, quotes } : null;
}

function placementQuotes(market: Market, placements: Placement[]): MarketQuote[] {
  return placements
    .filter((p) => marketOf(p) === market)
    .flatMap((p) => {
      const prices = pricesOf(p);
      if (!prices) return [];
      return prices.quotes.map((quoted): MarketQuote => ({
        at: new Date(p.created_at).getTime(),
        industry: "Not given",
        expiring: prices.expiring,
        quoted,
        exposure: 1,
        insurers: p.insurers.length,
      }));
    });
}

/** Like-for-like rate change: quoted premium against expiring premium at today's exposure. */
export function rateChange(quotes: MarketQuote[]): number | null {
  const base = quotes.reduce((t, q) => t + q.expiring * q.exposure, 0);
  return base > 0 ? quotes.reduce((t, q) => t + q.quoted, 0) / base - 1 : null;
}

const between = (quotes: MarketQuote[], from: number, to: number) => quotes.filter((q) => q.at > from && q.at <= to);
const percent = (n: number) => Math.round(n * 1000) / 10;

/** Down, up or flat: within 1% either way is flat. */
function directionOf(rate: number | null): MarketSignal | null {
  if (rate === null) return null;
  return rate <= -0.01 ? "softening" : rate >= 0.01 ? "firming" : "neutral";
}

function quoteSentence(rate: number | null, count: number, months: number): string {
  if (rate === null) return `Only ${count} quote${count === 1 ? "" : "s"} in the last ${months} months, so it's too early to show a rate.`;
  const size = `${Math.abs(percent(rate)).toFixed(1)}%`;
  const direction = directionOf(rate);
  const moved = direction === "neutral" ? "rates are broadly flat" : `we are seeing a rate ${direction === "softening" ? "decline" : "increase"} of ${size}`;
  return `Across ${count} quotes through our placement in the last ${months} months, ${moved}, like for like.`;
}

function agreement(signal: MarketSignal, direction: MarketSignal | null): string | null {
  if (!direction) return null;
  return signal === direction ? "Our quotes support what the market is saying." : "Our quotes don't match what the market is saying yet.";
}

function build(index: number, months: number, placements: Placement[], now: number) {
  const market = MARKETS[index];
  const all = [...exampleHistory(market, index, now), ...placementQuotes(market, placements)];
  const period = between(all, now - months * MONTH, now);
  const before = between(all, now - 2 * months * MONTH, now - months * MONTH);
  const enough = period.length >= MIN_QUOTES;
  const rate = enough ? rateChange(period) : null;
  const previous = before.length >= MIN_QUOTES ? rateChange(before) : null;
  const direction = directionOf(rate);
  const insight: MarketInsight = {
    key: market.key,
    label: market.label,
    capacity: market.capacity,
    outside_signal: market.signal,
    rate_change: rate === null ? null : percent(rate),
    previous_rate_change: previous === null ? null : percent(previous),
    direction,
    quotes: period.length,
    sources: market.sources.length,
    synopsis: [market.outside, quoteSentence(rate, period.length, months), agreement(market.signal, direction)].filter((s): s is string => Boolean(s)),
  };
  return { market, all, period, enough, insight };
}

export function marketInsights(months: number, placements: Placement[], now: number): MarketInsight[] {
  return MARKETS.map((_m, i) => build(i, months, placements, now).insight);
}

/** One market. `own` are the signed-in broker's placements, named only for their own brokerage. */
export function marketInsight(key: string, months: number, placements: Placement[], own: Placement[], now: number): MarketInsightDetail | null {
  const index = MARKETS.findIndex((m) => m.key === key);
  if (index < 0) return null;
  const { market, all, period, enough, insight } = build(index, months, placements, now);

  const trend = Array.from({ length: 6 }, (_, i) => {
    const end = now - (5 - i) * 3 * MONTH;
    const quotes = between(all, end - 3 * MONTH, end);
    const rate = quotes.length >= MIN_GROUP ? rateChange(quotes) : null;
    return { to: new Date(end).toISOString(), rate_change: rate === null ? null : percent(rate), quotes: quotes.length };
  });

  const by_industry = market.industries
    .map((industry) => {
      const quotes = period.filter((q) => q.industry === industry);
      const rate = quotes.length >= MIN_GROUP ? rateChange(quotes) : null;
      return { industry, quotes: quotes.length, rate_change: rate === null ? null : percent(rate) };
    })
    .sort((a, b) => b.quotes - a.quotes);

  const own_quotes = own
    .filter((p) => marketOf(p) === market)
    .flatMap((p): MarketOwnQuote[] => {
      const prices = pricesOf(p);
      if (!prices) return [];
      const lowest = Math.min(...prices.quotes);
      return [{ placement_id: p.id, client_name: p.client_name, expiring: prices.expiring, lowest, change: percent(lowest / prices.expiring - 1) }];
    });

  const mean = (pick: (q: MarketQuote) => number) => (enough ? period.reduce((t, q) => t + pick(q), 0) / period.length : null);
  const averagePremium = mean((q) => q.quoted);
  const averageInsurers = mean((q) => q.insurers);
  return {
    ...insight,
    months,
    average_premium: averagePremium === null ? null : Math.round(averagePremium),
    insurers_per_risk: averageInsurers === null ? null : Math.round(averageInsurers * 10) / 10,
    trend,
    by_industry,
    own_quotes,
    drivers: market.drivers,
    for_clients: market.clients,
    articles: market.sources.map(([kind, title, daysAgo, takeaway], i) => ({
      id: `${market.key}-${i}`,
      kind,
      title,
      takeaway,
      published_at: new Date(now - daysAgo * DAY).toISOString(),
    })),
  };
}
