/**
 * Insurer Matching and appetite guides on the mock API (2026-11-13), rebuilt from the existing Cover
 * Compass app (cover-compass25: UnderwriterAppetiteManager, AppetiteGuidesViewer, InsurerMatching and
 * ClientInsurerMatching's rule score).
 *
 * The guides' contents are demo data, not the insurers' real appetite. Matching is the original's
 * rule-based score, not an AI guess: every point a match gets is a reason the broker can read.
 */
import type {
  AppetiteData,
  AppetiteGuide,
  Client,
  InsurerMatch,
  MatchConfidence,
  RiskAppetite,
} from "@/api/types";
export { COVERAGE_CATEGORIES } from "@/features/insurer-matching/insurerMatchingModel";

/** How long a newly uploaded guide takes to "read". */
export const GUIDE_READ_MS = 5_000;

/** Words that mark a sector or exclusion as being about each Client Management industry. */
export const INDUSTRY_KEYWORDS: Record<string, string[]> = {
  agriculture: ["agri", "farm", "rural", "livestock"],
  construction: ["construction", "contractor", "building trade"],
  education: ["education", "school"],
  energy: ["energy", "utilit"],
  financial_services: ["financial"],
  healthcare: ["health", "care home", "life science", "medical"],
  hospitality: ["hospitality", "leisure", "hotel"],
  manufacturing: ["manufactur", "engineering"],
  professional_services: ["professional"],
  property: ["property", "real estate", "landlord"],
  retail: ["retail", "shop"],
  technology: ["tech", "software", "saas"],
  transport: ["transport", "logistic", "haulage", "fleet"],
  other: [],
};

export const INDUSTRY_LABELS: Record<string, string> = {
  agriculture: "Agriculture",
  construction: "Construction",
  education: "Education",
  energy: "Energy / Utilities",
  financial_services: "Financial Services",
  healthcare: "Healthcare",
  hospitality: "Hospitality / Leisure",
  manufacturing: "Manufacturing",
  professional_services: "Professional Services",
  property: "Property / Real Estate",
  retail: "Retail",
  technology: "Technology",
  transport: "Transport / Logistics",
  other: "Other",
};

/** A typical premium for each Client Management revenue band, used when the client has no premium. */
const BAND_PREMIUM: Record<string, number> = {
  "0-500k": 2_500,
  "500k-1m": 5_000,
  "1-5m": 15_000,
  "5-10m": 25_000,
  "10-50m": 75_000,
  "50m+": 150_000,
};

type Seed = Omit<AppetiteGuide, "id" | "uploaded_by" | "created_at" | "updated_at" | "status" | "filename"> & {
  data: AppetiteData;
  daysAgo: number;
};

const FARM_PRODUCTS = ["Commercial Combined", "Property", "Commercial Motor", "Employers Liability", "Public Liability (PL)"];

const SEEDS: Seed[] = [
  {
    underwriter_name: "NFU Mutual",
    document_type: "appetite_guide",
    coverage_category: "Farm Combined",
    daysAgo: 12,
    data: {
      target_sectors: ["Agriculture", "Rural business", "Equestrian", "Estates"],
      specialty_focus: ["Livestock", "Farm machinery", "Diversification"],
      geographic_coverage: ["UK"],
      exclusions: ["Intensive poultry units over 100,000 birds", "Crop spraying for third parties"],
      additional_products: ["Farm motor", "Rural home", "Legal expenses"],
      products: FARM_PRODUCTS,
      minimum_premium: 1_000,
      maximum_premium: 250_000,
      maximum_limit: 10_000_000,
      risk_appetite: "moderate",
      placement_notes: "Prefers mixed farms with a clean five-year claims history.",
    },
  },
  {
    underwriter_name: "Intact",
    document_type: "appetite_guide",
    coverage_category: "Farm Combined",
    daysAgo: 20,
    data: {
      target_sectors: ["Agriculture", "Estates", "Rural property"],
      specialty_focus: ["Livestock straying as standard", "Working dogs", "Beef and sheep"],
      geographic_coverage: ["UK"],
      exclusions: ["Racehorse breeding"],
      additional_products: ["Excess waiver", "Farm motor"],
      products: FARM_PRODUCTS,
      minimum_premium: 1_500,
      maximum_premium: 150_000,
      maximum_limit: 10_000_000,
      risk_appetite: "aggressive",
      placement_notes: "£0 livestock excess on most schemes; strong on traditional beef and sheep farms.",
    },
  },
  {
    underwriter_name: "Victor",
    document_type: "product_brochure",
    coverage_category: "Farm Combined",
    daysAgo: 30,
    data: {
      target_sectors: ["Agriculture", "Arable", "Dairy"],
      specialty_focus: ["Arable", "Farm buildings"],
      geographic_coverage: ["UK"],
      exclusions: ["Unoccupied farm buildings over 60 days"],
      additional_products: ["Excess waiver"],
      products: ["Commercial Combined", "Property", "Public Liability (PL)"],
      minimum_premium: 2_000,
      maximum_premium: 100_000,
      maximum_limit: 5_000_000,
      risk_appetite: "conservative",
      placement_notes: "Standard livestock excess applies; consider offering the excess waiver.",
    },
  },
  {
    underwriter_name: "AGRi",
    document_type: "appetite_guide",
    coverage_category: "Farm Combined",
    daysAgo: 18,
    data: {
      target_sectors: ["Agriculture", "Agricultural contractors"],
      specialty_focus: ["Contracting", "Farm machinery"],
      geographic_coverage: ["UK"],
      exclusions: ["Forestry felling"],
      additional_products: ["Machinery breakdown"],
      products: FARM_PRODUCTS,
      minimum_premium: 1_000,
      maximum_premium: 80_000,
      maximum_limit: 5_000_000,
      risk_appetite: "moderate",
      placement_notes: null,
    },
  },
  {
    underwriter_name: "Progeny",
    document_type: "appetite_guide",
    coverage_category: "Farm Combined",
    daysAgo: 9,
    data: {
      target_sectors: ["Agriculture", "Dairy", "Poultry"],
      specialty_focus: ["Dairy", "Poultry"],
      geographic_coverage: ["UK"],
      exclusions: ["Fish farming"],
      additional_products: ["Legal expenses"],
      products: ["Commercial Combined", "Property", "Employers Liability", "Public Liability (PL)"],
      minimum_premium: 2_500,
      maximum_premium: 200_000,
      maximum_limit: 10_000_000,
      risk_appetite: "moderate",
      placement_notes: "Livestock excess is the value of one animal: check with cattle farmers.",
    },
  },
  {
    underwriter_name: "Aviva",
    document_type: "appetite_guide",
    coverage_category: "Commercial Combined",
    daysAgo: 40,
    data: {
      target_sectors: ["General commercial", "Manufacturing", "Retail", "Hospitality / Leisure", "Property owners"],
      specialty_focus: ["SME packages", "Mid-market manufacturing"],
      geographic_coverage: ["UK", "Europe"],
      exclusions: ["Waste recycling"],
      additional_products: ["Engineering inspection", "Terrorism"],
      products: ["Commercial Combined", "Property", "Employers Liability", "Public Liability (PL)", "Business Interruption"],
      minimum_premium: 2_500,
      maximum_premium: 500_000,
      maximum_limit: 25_000_000,
      risk_appetite: "moderate",
      placement_notes: null,
    },
  },
  {
    underwriter_name: "Allianz Commercial",
    document_type: "appetite_guide",
    coverage_category: "Commercial Motor",
    daysAgo: 25,
    data: {
      target_sectors: ["Transport / Logistics", "Construction", "Manufacturing"],
      specialty_focus: ["Fleets of 10 vehicles plus", "Goods in transit"],
      geographic_coverage: ["UK", "Europe"],
      exclusions: ["Hazardous chemicals haulage"],
      additional_products: ["Goods in transit", "Telematics discounts"],
      products: ["Commercial Motor", "Commercial Combined", "Property"],
      minimum_premium: 5_000,
      maximum_premium: 750_000,
      maximum_limit: 50_000_000,
      risk_appetite: "moderate",
      placement_notes: "Wants telematics data for fleets over 25 vehicles.",
    },
  },
  {
    underwriter_name: "QBE Insurance",
    document_type: "appetite_guide",
    coverage_category: "Liability",
    daysAgo: 33,
    data: {
      target_sectors: ["Construction", "Transport / Logistics", "Manufacturing"],
      specialty_focus: ["Contractors' liability", "Motor fleet"],
      geographic_coverage: ["UK", "Europe"],
      exclusions: ["Demolition over 15 metres"],
      additional_products: ["Contract works"],
      products: ["Public Liability (PL)", "Employers Liability", "Commercial Motor"],
      minimum_premium: 3_000,
      maximum_premium: 400_000,
      maximum_limit: 20_000_000,
      risk_appetite: "aggressive",
      placement_notes: null,
    },
  },
  {
    underwriter_name: "Zurich Insurance",
    document_type: "appetite_guide",
    coverage_category: "Property",
    daysAgo: 50,
    data: {
      target_sectors: ["Property / Real Estate", "Manufacturing", "Construction"],
      specialty_focus: ["Large property portfolios"],
      geographic_coverage: ["UK", "Europe", "Worldwide"],
      exclusions: ["Thatched buildings"],
      additional_products: ["Terrorism", "Engineering"],
      products: ["Property", "Commercial Combined", "Business Interruption"],
      minimum_premium: 10_000,
      maximum_premium: 2_000_000,
      maximum_limit: 100_000_000,
      risk_appetite: "conservative",
      placement_notes: "Minimum premium £10,000.",
    },
  },
  {
    underwriter_name: "Hiscox",
    document_type: "appetite_guide",
    coverage_category: "Professional Indemnity",
    daysAgo: 15,
    data: {
      target_sectors: ["Professional Services", "Technology", "Property / Real Estate"],
      specialty_focus: ["Consultants", "Surveyors"],
      geographic_coverage: ["UK", "Europe", "US"],
      exclusions: ["Financial advisers"],
      additional_products: ["Cyber", "Management liability"],
      products: ["Professional Indemnity (PI)", "Cyber", "Directors & Officers (D&O)"],
      minimum_premium: 500,
      maximum_premium: 150_000,
      maximum_limit: 10_000_000,
      risk_appetite: "aggressive",
      placement_notes: null,
    },
  },
  {
    underwriter_name: "CFC Underwriting",
    document_type: "appetite_guide",
    coverage_category: "Cyber",
    daysAgo: 7,
    data: {
      target_sectors: ["Technology", "Healthcare", "Financial Services", "Professional Services"],
      specialty_focus: ["Cyber incident response", "Tech E&O"],
      geographic_coverage: ["UK", "Europe", "US", "Worldwide"],
      exclusions: ["Crypto exchanges"],
      additional_products: ["Tech PI", "Crime"],
      products: ["Cyber", "Professional Indemnity (PI)"],
      minimum_premium: 750,
      maximum_premium: 300_000,
      maximum_limit: 10_000_000,
      risk_appetite: "aggressive",
      placement_notes: "Needs MFA and offline backups confirmed before quoting.",
    },
  },
  {
    underwriter_name: "Beazley",
    document_type: "terms_conditions",
    coverage_category: "Cyber",
    daysAgo: 60,
    data: {
      target_sectors: ["Healthcare", "Life sciences", "Technology"],
      specialty_focus: ["Healthcare liability", "Data breach"],
      geographic_coverage: ["UK", "Europe", "US", "Worldwide"],
      exclusions: ["Nuclear"],
      additional_products: ["Medical malpractice"],
      products: ["Cyber", "Professional Indemnity (PI)", "Directors & Officers (D&O)"],
      minimum_premium: 5_000,
      maximum_premium: 1_000_000,
      maximum_limit: 25_000_000,
      risk_appetite: "moderate",
      placement_notes: null,
    },
  },
  {
    underwriter_name: "Ecclesiastical",
    document_type: "appetite_guide",
    coverage_category: "Property",
    daysAgo: 45,
    data: {
      target_sectors: ["Education", "Heritage property", "Hospitality / Leisure", "Healthcare"],
      specialty_focus: ["Listed buildings", "Care homes"],
      geographic_coverage: ["UK"],
      exclusions: ["Nightclubs"],
      additional_products: ["Legal expenses"],
      products: ["Property", "Commercial Combined", "Public Liability (PL)"],
      minimum_premium: 1_500,
      maximum_premium: 300_000,
      maximum_limit: 25_000_000,
      risk_appetite: "conservative",
      placement_notes: null,
    },
  },
];

const DAY = 24 * 60 * 60 * 1000;

export function guideFilename(name: string, type: AppetiteGuide["document_type"]): string {
  const kind = { appetite_guide: "Appetite Guide", product_brochure: "Product Brochure", terms_conditions: "Terms and Conditions" }[type];
  return `${name} ${kind} 2026.pdf`;
}

export function seedGuides(now: number, uploadedBy: string): AppetiteGuide[] {
  return SEEDS.map(({ daysAgo, ...seed }) => {
    const at = new Date(now - daysAgo * DAY).toISOString();
    return {
      ...seed,
      id: crypto.randomUUID(),
      filename: guideFilename(seed.underwriter_name, seed.document_type),
      status: "processed",
      uploaded_by: uploadedBy,
      created_at: at,
      updated_at: at,
    };
  });
}

/** What "reading" a newly uploaded guide finds: the category's usual appetite (demo only). */
export function readGuide(name: string, category: string): AppetiteData {
  const known = SEEDS.find((s) => s.underwriter_name.toLowerCase() === name.trim().toLowerCase());
  if (known && known.coverage_category === category) return structuredClone(known.data);
  const sameCategory = SEEDS.find((s) => s.coverage_category === category) ?? SEEDS[5];
  return { ...structuredClone(sameCategory.data), placement_notes: null };
}

// --- Matching ------------------------------------------------------------------------------------

/** The client's risk level for matching: a clean claims record is low risk, recent claims high. */
function clientRisk(client: Client): "low" | "medium" | "high" {
  if (client.claims_free === true) return "low";
  if (client.claims_free === false) return "high";
  return "medium";
}

/** Which client risk levels each insurer appetite accepts. */
const APPETITE_ACCEPTS: Record<RiskAppetite, Array<"low" | "medium" | "high">> = {
  conservative: ["low"],
  moderate: ["low", "medium"],
  aggressive: ["low", "medium", "high"],
};

const GEOGRAPHY_WORDS: Record<string, string[]> = {
  UK: ["uk", "united kingdom", "europe", "worldwide"],
  EU: ["europe", "eu", "worldwide"],
  US: ["us", "united states", "worldwide"],
  ROW: ["worldwide"],
};

function money(n: number): string {
  return `£${n.toLocaleString("en-GB")}`;
}

function mentions(text: string, words: string[]): boolean {
  const lower = text.toLowerCase();
  return words.some((w) => lower.includes(w));
}

export function estimatedPremium(client: Client): number | null {
  if (client.current_premium_total) return client.current_premium_total;
  return client.revenue_band ? (BAND_PREMIUM[client.revenue_band] ?? null) : null;
}

/** Scores one guide against one client: the original Cover Compass rule score, with coverage added. */
export function scoreGuide(client: Client, guide: AppetiteGuide): Omit<InsurerMatch, "shortlisted"> | null {
  const data = guide.data;
  if (!data) return null;
  const reasons: string[] = [];
  const concerns: string[] = [];
  // Weights: sector 30, cover 15, premium 20, claims record 20, regions 10 (95), plus 5 for a
  // specialist. A detail the client record doesn't have scores as neutral, never as a match.
  let score = 0;
  const alignment = { industry_fit: 60, coverage_fit: 60, revenue_alignment: 70, risk_appetite_match: 60, geographic_match: 70 };

  // Industry
  const keywords = client.industry ? (INDUSTRY_KEYWORDS[client.industry] ?? []) : [];
  const label = client.industry ? (INDUSTRY_LABELS[client.industry] ?? client.industry) : null;
  if (!label || !keywords.length) {
    score += 15;
  } else if (mentions(data.target_sectors.join(" | "), keywords)) {
    score += 30;
    alignment.industry_fit = 95;
    reasons.push(`Targets ${label.toLowerCase()} risks`);
  } else if (mentions(data.target_sectors.join(" | "), ["general commercial", "sme"])) {
    score += 20;
    alignment.industry_fit = 70;
    reasons.push("Writes general commercial risks");
  } else {
    alignment.industry_fit = 30;
    concerns.push(`No stated appetite for ${label.toLowerCase()}`);
  }

  // Coverage the client needs
  if (!client.coverage_type || client.coverage_type === "Other") {
    score += 8;
  } else if (data.products.includes(client.coverage_type)) {
    score += 15;
    alignment.coverage_fit = 95;
    reasons.push(`Writes ${client.coverage_type}`);
  } else {
    alignment.coverage_fit = 25;
    concerns.push(`Doesn't list ${client.coverage_type} among its products`);
  }

  // Premium against the insurer's range
  const premium = estimatedPremium(client);
  const { minimum_premium: min, maximum_premium: max } = data;
  if (premium === null || (min === null && max === null)) {
    score += 10;
  } else if ((min === null || premium >= min) && (max === null || premium <= max)) {
    score += 20;
    alignment.revenue_alignment = 90;
    reasons.push(`Premium of about ${money(premium)} is within its range`);
  } else if (min !== null && premium < min) {
    alignment.revenue_alignment = 40;
    concerns.push(`Premium of about ${money(premium)} is below its ${money(min)} minimum`);
  } else if (max !== null) {
    alignment.revenue_alignment = 50;
    concerns.push(`Premium of about ${money(premium)} is above its ${money(max)} maximum`);
  }

  // Risk appetite
  const risk = clientRisk(client);
  if (!data.risk_appetite || client.claims_free === null) {
    score += 12;
  } else if (APPETITE_ACCEPTS[data.risk_appetite].includes(risk)) {
    score += 20;
    alignment.risk_appetite_match = 85;
    if (risk === "high") reasons.push("Open to risks with a recent claims history");
    else reasons.push(`A claims-free client suits its ${data.risk_appetite} appetite`);
  } else {
    score += 5;
    alignment.risk_appetite_match = 45;
    concerns.push(
      risk === "high" ? `Recent claims may sit outside its ${data.risk_appetite} appetite` : `Its appetite is ${data.risk_appetite}`,
    );
  }

  // Geography
  const needed = client.geographies.length ? client.geographies : ["UK"];
  const covered = data.geographic_coverage.join(" | ").toLowerCase();
  const missing = needed.filter((g) => !(GEOGRAPHY_WORDS[g] ?? [g.toLowerCase()]).some((w) => covered.includes(w)));
  if (!data.geographic_coverage.length) {
    score += 7;
  } else if (!missing.length) {
    score += 10;
    alignment.geographic_match = 90;
    if (needed.length > 1) reasons.push(`Covers every region the client trades in (${needed.join(", ")})`);
  } else {
    score += 3;
    alignment.geographic_match = 40;
    concerns.push(`Doesn't cover ${missing.join(", ")}`);
  }

  // Exclusions and specialty. An insurer that targets the sector but excludes part of it (e.g. fish
  // farming) gets a note; one that doesn't target it and excludes it is marked down.
  const excluded = keywords.length ? data.exclusions.filter((e) => mentions(e, keywords)) : [];
  if (excluded.length && alignment.industry_fit === 95) {
    score -= 3;
    concerns.push(`Excludes ${excluded.join(", ").toLowerCase()}: check this doesn't apply`);
  } else if (excluded.length) {
    score -= 20;
    concerns.push(`Its exclusions mention ${label?.toLowerCase()} risks: check the guide`);
  }
  if (keywords.length && mentions(data.specialty_focus.join(" | "), keywords)) {
    score += 5;
    reasons.push(`Specialist in ${data.specialty_focus.slice(0, 2).join(" and ").toLowerCase()}`);
  }

  const match_score = Math.max(0, Math.min(100, score));
  if (match_score <= 20) return null;
  const confidence: MatchConfidence = match_score >= 75 ? "high" : match_score >= 50 ? "medium" : "low";
  const recommended_approach =
    match_score >= 80
      ? "Priority submission: strong appetite alignment."
      : match_score >= 60
        ? "Standard submission, with the client's sector experience highlighted."
        : match_score >= 40
          ? "Careful submission: answer the considerations up front."
          : "Consider other markets first: limited appetite fit.";
  return {
    guide_id: guide.id,
    underwriter_name: guide.underwriter_name,
    coverage_category: guide.coverage_category,
    match_score,
    confidence,
    reasons: reasons.slice(0, 4),
    concerns: concerns.slice(0, 3),
    recommended_approach: data.placement_notes ? `${recommended_approach} ${data.placement_notes}` : recommended_approach,
    alignment,
  };
}

/** The best insurers for a client, highest score first. An insurer with several guides counts once. */
export function matchClient(client: Client, guides: AppetiteGuide[], limit = 6): Omit<InsurerMatch, "shortlisted">[] {
  const best = new Map<string, Omit<InsurerMatch, "shortlisted">>();
  for (const guide of guides) {
    if (guide.status !== "processed") continue;
    const match = scoreGuide(client, guide);
    if (!match) continue;
    const key = match.underwriter_name.toLowerCase();
    const current = best.get(key);
    if (!current || match.match_score > current.match_score) best.set(key, match);
  }
  return [...best.values()].sort((a, b) => b.match_score - a.match_score).slice(0, limit);
}
