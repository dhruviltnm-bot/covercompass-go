/**
 * Attack Intelligence on the mock API (2026-11-13), rebuilt from the existing Cover Compass app
 * (cover-compass25: AttackingBrokerIntelligence, the attack-intelligence function and gap_analyses).
 *
 * A broker uploads the incumbent insurer's quote or policy; "reading" it finds the weaknesses a
 * rival broker can use to win the client. The demo picks its findings from a library by the client's
 * industry (or the file name), so they read like a real report. Unlike the original, the opportunity
 * score is the server's severity formula, and the benchmarks and carriers are all shown.
 */
import type {
  AppetiteGuide,
  AttackAnalysis,
  AttackPoint,
  AttackSeverity,
  Client,
  MarketBenchmark,
  RecommendedCarrier,
} from "@/api/types";
import { INDUSTRY_LABELS, matchClient } from "@/mock/insurerMatching";
import { blankDetails } from "@/mock/clients";

export const ATTACK_READ_MS = 6_000;

type Theme = "farm" | "motor" | "commercial" | "cyber";

type PointSeed = Omit<AttackPoint, "id" | "evidence"> & { clause: string; page: number };

const POINTS: Record<Theme, PointSeed[]> = {
  farm: [
    {
      issue: "Livestock excess is the value of one animal",
      section: "Livestock",
      impact: "A cattle farmer pays the first £3,000 or so of every livestock claim; most single-animal losses aren't worth claiming.",
      severity: "critical",
      clause: "Excess: the value of one animal in respect of each and every loss",
      page: 14,
      broker_talking_point: "Other farm insurers offer a fixed or £0 livestock excess. On a beef herd that's thousands of pounds back on every claim.",
    },
    {
      issue: "Straying only covered with an extra extension",
      section: "Livestock",
      impact: "Animals killed after straying from their field aren't covered unless Fatal Injury on Own Premises is bought, at extra premium and excess.",
      severity: "high",
      clause: "Straying is covered only where the Fatal Injury on Own Premises extension is shown in the schedule",
      page: 16,
      broker_talking_point: "Some markets cover straying from confinement as standard. The client gets that protection without paying for an extension.",
    },
    {
      issue: "Impact by the farmer's own animals or vehicles excluded",
      section: "Farm buildings",
      impact: "Damage to buildings by the farmer's own tractor or livestock is a common claim and would be refused.",
      severity: "high",
      clause: "Impact by any vehicle or animal belonging to or under the control of the Insured is excluded",
      page: 9,
      broker_talking_point: "We've seen claims repudiated under exactly this wording. A market that covers own-vehicle impact removes that risk.",
    },
    {
      issue: "Diversification not inside the business definition",
      section: "Business description",
      impact: "The B&B, farm shop or contracting work may not be insured at all unless declared and endorsed.",
      severity: "high",
      clause: "Business: Farmers, and no other activity",
      page: 2,
      broker_talking_point: "Let's make sure every income stream is covered automatically, not left to an endorsement that's easy to miss.",
    },
    {
      issue: "Working dogs capped at £1,000 each",
      section: "Livestock",
      impact: "A trained sheepdog can be worth several thousand pounds; the client would be underinsured on every dog.",
      severity: "medium",
      clause: "Working dogs: maximum £1,000 any one dog",
      page: 15,
      broker_talking_point: "Other wordings insure each working dog for its real value. Your dogs are part of the business.",
    },
    {
      issue: "Vet fees limited per incident",
      section: "Livestock",
      impact: "A disease outbreak across several animals counts as one incident, so the limit runs out quickly.",
      severity: "medium",
      clause: "Veterinary fees: £1,500 any one incident",
      page: 15,
      broker_talking_point: "We can find a per-animal limit that keeps paying when more than one animal is affected.",
    },
    {
      issue: "Loss of metered water excludes troughs",
      section: "Farm buildings",
      impact: "A burst trough or field pipe is the usual source of a large water bill and isn't covered.",
      severity: "medium",
      clause: "Loss of metered water: excluding troughs, field pipes and irrigation systems",
      page: 11,
      broker_talking_point: "Field troughs are where farm water leaks happen. Cover that includes them is available.",
    },
    {
      issue: "Low fly-tipping limit",
      section: "Farm buildings",
      impact: "Clearing a large fly-tip can cost more than the limit.",
      severity: "low",
      clause: "Removal of fly-tipped waste: £5,000 any one period of insurance",
      page: 12,
      broker_talking_point: "A higher fly-tipping limit costs little and avoids an uninsured clearance bill.",
    },
  ],
  motor: [
    {
      issue: "Unattended vehicle condition precedent",
      section: "Goods in transit",
      impact: "Any theft from a vehicle left unattended, even briefly, can be refused outright.",
      severity: "critical",
      clause: "It is a condition precedent to liability that no vehicle is left unattended unless all doors are locked and the alarm set",
      page: 21,
      broker_talking_point: "Condition precedent wording lets the insurer refuse the whole claim. Markets with a simple security warranty are fairer.",
    },
    {
      issue: "Goods in transit limit below typical loads",
      section: "Goods in transit",
      impact: "A full trailer is worth more than the per-vehicle limit, so a total loss is underinsured.",
      severity: "high",
      clause: "Limit any one vehicle: £50,000",
      page: 20,
      broker_talking_point: "Your loads regularly exceed the limit. We can match the limit to what you actually carry.",
    },
    {
      issue: "Cover limited to the UK",
      section: "Territorial limits",
      impact: "European runs are uninsured for goods and may need separate motor arrangements.",
      severity: "high",
      clause: "Territorial limits: Great Britain, Northern Ireland, the Isle of Man and the Channel Islands",
      page: 3,
      broker_talking_point: "You run to Europe. Cover that includes the EU removes the need for one-off arrangements.",
    },
    {
      issue: "£1,000 young driver excess",
      section: "Motor",
      impact: "Every claim involving a driver under 25 costs the client £1,000 first.",
      severity: "medium",
      clause: "Additional excess £1,000 where the driver is under 25 years of age",
      page: 7,
      broker_talking_point: "Other fleet markets apply a lower young driver excess, or none with telematics.",
    },
    {
      issue: "Hired-in plant not covered",
      section: "Property",
      impact: "Damage to hired equipment falls back on the client under the hire contract.",
      severity: "medium",
      clause: "Property hired in is excluded unless specifically noted",
      page: 10,
      broker_talking_point: "Hired-in plant cover is standard with several markets and removes a contract risk.",
    },
  ],
  commercial: [
    {
      issue: "Average (underinsurance) applies to buildings",
      section: "Material damage",
      impact: "If sums insured are below value, every claim is cut proportionally, even small ones.",
      severity: "critical",
      clause: "If the sum insured is less than the value of the property, the Insured shall be their own insurer for the difference",
      page: 8,
      broker_talking_point: "An average clause can cut even a small claim. We can arrange a day-one basis or waive average with a valuation.",
    },
    {
      issue: "12-month business interruption indemnity period",
      section: "Business interruption",
      impact: "A major loss usually takes longer than 12 months to recover from; income after that is lost.",
      severity: "high",
      clause: "Maximum indemnity period: 12 months",
      page: 18,
      broker_talking_point: "Most serious losses take 18 to 24 months to recover from. A longer indemnity period protects the business.",
    },
    {
      issue: "Liability limit below contract requirements",
      section: "Public liability",
      impact: "Contracts often require £10m; with £5m the client may be in breach.",
      severity: "high",
      clause: "Limit of indemnity: £5,000,000 any one occurrence",
      page: 24,
      broker_talking_point: "Check your contracts: many now ask for £10m. We can quote that limit.",
    },
    {
      issue: "Theft only covered with forcible entry",
      section: "Material damage",
      impact: "Theft by deception or without break-in damage is excluded.",
      severity: "medium",
      clause: "Theft is covered only following forcible and violent entry to or exit from the premises",
      page: 9,
      broker_talking_point: "Wider theft cover without the forcible entry condition is available.",
    },
    {
      issue: "Subsidence excluded",
      section: "Material damage",
      impact: "Subsidence damage is uninsured.",
      severity: "medium",
      clause: "Subsidence, heave and landslip are excluded",
      page: 9,
      broker_talking_point: "We can include subsidence cover subject to a survey.",
    },
    {
      issue: "Terrorism not included",
      section: "Extensions",
      impact: "A terrorism loss, including business interruption, is uninsured.",
      severity: "low",
      clause: "Terrorism: not insured",
      page: 26,
      broker_talking_point: "Terrorism cover is inexpensive for most premises and closes a gap.",
    },
  ],
  cyber: [
    {
      issue: "Ransomware sub-limit of £250,000",
      section: "Cyber & data",
      impact: "A ransomware attack usually costs more than the sub-limit once recovery and business interruption are added.",
      severity: "critical",
      clause: "Cyber extortion and ransomware: sub-limit £250,000 in the aggregate",
      page: 12,
      broker_talking_point: "Ransomware is the most likely large loss. Other markets give the full policy limit.",
    },
    {
      issue: "Regulatory fines excluded",
      section: "Cyber & data",
      impact: "Fines and penalties after a data breach aren't covered, where insurable by law.",
      severity: "high",
      clause: "Fines, penalties and regulatory awards are excluded",
      page: 13,
      broker_talking_point: "Regulatory fines are insurable in the UK in many cases. We can include them.",
    },
    {
      issue: "Retroactive date resets on change of insurer",
      section: "Professional indemnity",
      impact: "Claims arising from work done before the policy start aren't covered.",
      severity: "high",
      clause: "Retroactive date: inception of this policy",
      page: 4,
      broker_talking_point: "Moving with full prior acts cover protects past work. We'll make sure it's preserved.",
    },
    {
      issue: "Social engineering fraud capped at £25,000",
      section: "Crime",
      impact: "A single fake supplier invoice can cost more than the limit.",
      severity: "medium",
      clause: "Social engineering fraud: £25,000 any one claim",
      page: 15,
      broker_talking_point: "Invoice fraud is common. A higher limit is available for a small premium.",
    },
    {
      issue: "12-hour waiting period for business interruption",
      section: "Cyber & data",
      impact: "The first 12 hours of downtime are uninsured.",
      severity: "medium",
      clause: "Waiting period: 12 hours",
      page: 12,
      broker_talking_point: "Shorter waiting periods of 8 hours or less are available.",
    },
  ],
};

const BENCHMARKS: Record<Theme, MarketBenchmark[]> = {
  farm: [
    { metric: "Livestock excess", current_value: "Value of one animal", market_average: "£250", gap: "Higher than most farm markets" },
    { metric: "Working dog limit", current_value: "£1,000 per dog", market_average: "£2,500 per dog", gap: "£1,500 below average" },
    { metric: "Vet fees", current_value: "£1,500 per incident", market_average: "£2,500 per animal", gap: "Narrower basis" },
  ],
  motor: [
    { metric: "Goods in transit limit", current_value: "£50,000", market_average: "£100,000", gap: "£50,000 below average" },
    { metric: "Young driver excess", current_value: "£1,000", market_average: "£500", gap: "£500 above average" },
    { metric: "Territorial limits", current_value: "UK only", market_average: "UK and EU", gap: "EU trips uninsured" },
  ],
  commercial: [
    { metric: "BI indemnity period", current_value: "12 months", market_average: "24 months", gap: "12 months shorter" },
    { metric: "Public liability limit", current_value: "£5m", market_average: "£10m", gap: "£5m below average" },
    { metric: "Average clause", current_value: "Applies", market_average: "Waived with valuation", gap: "Claims can be cut" },
  ],
  cyber: [
    { metric: "Ransomware limit", current_value: "£250,000", market_average: "Full policy limit", gap: "Sub-limited" },
    { metric: "BI waiting period", current_value: "12 hours", market_average: "8 hours", gap: "4 hours longer" },
    { metric: "Social engineering", current_value: "£25,000", market_average: "£100,000", gap: "£75,000 below average" },
  ],
};

function themeFor(client: Client | null, documentName: string): Theme {
  const industry = client?.industry ?? "";
  const text = `${documentName} ${client?.coverage_type ?? ""}`.toLowerCase();
  if (industry === "agriculture" || /farm|livestock|agri|estate/.test(text)) return "farm";
  if (industry === "technology" || industry === "financial_services" || /cyber|pi\b|indemnity|tech/.test(text)) return "cyber";
  if (industry === "transport" || /fleet|motor|haulage|transit/.test(text)) return "motor";
  return "commercial";
}

const KNOWN = ["NFU Mutual", "Intact", "Victor", "AGRi", "Progeny", "Aviva", "Allianz", "AXA", "QBE", "Zurich", "RSA", "Hiscox", "Chubb", "Travelers", "Beazley", "Markel", "Ecclesiastical", "CFC"];

export function incumbentFrom(documentName: string, client: Client | null): string | null {
  const lower = documentName.toLowerCase();
  return KNOWN.find((k) => lower.includes(k.toLowerCase())) ?? client?.current_insurer ?? null;
}

/** Severity-based score, as the original attack-intelligence function worked it out. */
export function opportunityScore(points: AttackPoint[]): number {
  const count = (s: AttackSeverity) => points.filter((p) => p.severity === s).length;
  return Math.min(98, 40 + 15 * count("critical") + 10 * count("high") + 5 * count("medium"));
}

/** Fills in a finished analysis: what reading the incumbent's document found. */
export function completeAnalysis(analysis: AttackAnalysis, client: Client | null, guides: AppetiteGuide[]): AttackAnalysis {
  const theme = themeFor(client, analysis.document_name);
  const incumbent = analysis.incumbent_insurer ?? "the incumbent";
  const points: AttackPoint[] = POINTS[theme].map(({ clause, page, ...p }) => ({
    ...p,
    id: crypto.randomUUID(),
    evidence: `${analysis.document_name}, page ${page}: "${clause}"`,
  }));

  // Carriers: the matching engine against the appetite guides, leaving out the incumbent.
  const profile: Client =
    client ??
    ({
      ...blankDetails(analysis.client_name),
      id: "attack-profile",
      report_title: "",
      status: "quote_stage",
      coverage_type: theme === "farm" ? "Commercial Combined" : theme === "motor" ? "Commercial Motor" : theme === "cyber" ? "Cyber" : "Commercial Combined",
      current_insurer: null,
      industry: theme === "farm" ? "agriculture" : theme === "motor" ? "transport" : theme === "cyber" ? "technology" : null,
      created_at: analysis.created_at,
      updated_at: analysis.created_at,
    } as Client);
  const incumbentLower = analysis.incumbent_insurer?.toLowerCase() ?? "";
  const carriers: RecommendedCarrier[] = matchClient(profile, guides, 8)
    .filter((m) => !incumbentLower || !m.underwriter_name.toLowerCase().includes(incumbentLower))
    .slice(0, 3)
    .map((m) => ({ name: m.underwriter_name, match_score: m.match_score, reasons: m.reasons.slice(0, 2), source: "Appetite guide" }));

  const serious = points.filter((p) => p.severity === "critical" || p.severity === "high");
  const industry = profile.industry ? (INDUSTRY_LABELS[profile.industry] ?? "").toLowerCase() : "";
  const advantages = [
    carriers.length ? `${carriers.length} insurers with a stronger appetite for ${industry || "this risk"}` : null,
    `${serious.length} serious gaps ${incumbent} hasn't addressed`,
    `Below market on ${BENCHMARKS[theme].length} benchmarks`,
    "Evidence quoted from the incumbent's own wording",
  ].filter((a): a is string => Boolean(a));

  return {
    ...analysis,
    status: "complete",
    opportunity_score: opportunityScore(points),
    attack_points: points,
    key_weaknesses: serious.map((p) => p.issue),
    competitive_advantages: advantages,
    market_benchmarks: BENCHMARKS[theme],
    recommended_carriers: carriers,
    client_summary:
      `Your current cover with ${incumbent} leaves ${serious.length} important gaps. ` +
      `The most serious is: ${points[0].issue.toLowerCase()}. ` +
      "None of this shows until you make a claim, which is when it matters most. " +
      "We can place cover that closes these gaps, often for a similar premium.",
    attack_strategy:
      `Lead with the ${points.filter((p) => p.severity === "critical").length ? "critical" : "most serious"} gap: ${points[0].issue.toLowerCase()}, ` +
      `using the quoted wording as evidence. Then walk through the ${serious.length - 1} other serious gaps and the benchmarks. ` +
      (carriers.length
        ? `Approach ${carriers.map((c) => c.name).join(", ")}, whose appetite best fits the client, and present terms side by side with the current policy.`
        : "Present alternative terms side by side with the current policy."),
    updated_at: new Date().toISOString(),
  };
}
