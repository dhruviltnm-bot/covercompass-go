/**
 * Demo quote comparisons (2026-11-10; three-stage check 2026-11-11: Error Checker, excesses, policy
 * wordings). Every client is fictional and the quotes are made up. The farm comparison follows the
 * prospective customer's notes: Progeny's one-animal livestock excess, Victor's £450 excess and the
 * Excess Waiver prompt, Intact's £0 excess, straying from confinement (Intact as standard, others
 * need Fatal Injury on Own Premises), impact by own animals and vehicles, and the Farm Combined key areas.
 */
import type {
  ComparisonChecklist,
  ComparisonInsurer,
  ComparisonRow,
  ComparisonStage,
  FindingSeverity,
  Placement,
  PlacementAuditEntry,
} from "@/api/types";
import { ERROR_PROMPTS } from "@/lib/errorChecker";

const DAY = 24 * 60 * 60 * 1000;
const ago = (now: number, days: number) => new Date(now - days * DAY).toISOString();
const ahead = (now: number, days: number) => new Date(now + days * DAY).toISOString().slice(0, 10);

export const STAGE_ORDER: ComparisonStage[] = ["quotes", "excesses", "wordings"];
export const STAGE_NAME: Record<ComparisonStage, string> = {
  quotes: "Error Checker",
  excesses: "Compare the Excesses",
  wordings: "Compare the Policy Wordings",
};

/** How a row reads when only two of the three insurers were quoted (rows that name the third). */
interface TwoInsurers {
  severity: FindingSeverity;
  finding: string;
  suggestion?: string;
}

/**
 * One row as written below: [area, item, values (one per insurer), severity, finding, suggestion?,
 * two-insurer version?]. Findings use {A}, {B} and {C} for the insurers, filled in when built.
 */
type RowSpec = [
  area: string,
  item: string,
  values: string[],
  severity: FindingSeverity,
  finding: string,
  suggestion?: string,
  two?: TwoInsurers,
];

function insurer(id: string, name: string, premium: string | null, documents: string[], isExpiring = false): ComparisonInsurer {
  return { id, name, premium, documents, is_expiring: isExpiring };
}

function rows(stage: ComparisonStage, insurers: ComparisonInsurer[], specs: RowSpec[]): ComparisonRow[] {
  const letters = ["A", "B", "C", "D"];
  const fill = (text: string) => letters.reduce((s, letter, i) => s.split(`{${letter}}`).join(insurers[i]?.name ?? letter), text);
  return specs.map(([area, item, values, severity, finding, suggestion, two], index) => {
    const useTwo = insurers.length < 3 && two;
    return {
      id: `${stage}-${index}`,
      stage,
      area,
      item,
      values: Object.fromEntries(insurers.map((ins, i) => [ins.id, values[i] ?? "Not stated"])),
      severity: useTwo ? two.severity : severity,
      finding: fill(useTwo ? two.finding : finding),
      suggestion: (useTwo ? two.suggestion : suggestion) ? fill((useTwo ? two.suggestion : suggestion) as string) : null,
      key_area: false,
    };
  });
}

/**
 * Marks the wording rows that cover the class's key areas (Settings → Comparison checklists), puts
 * them first in checklist order, and adds a row for any key area no wording mentions, so nothing on
 * the checklist is skipped.
 */
export function applyChecklist(placement: Placement, checklist: ComparisonChecklist | undefined): Placement {
  if (!checklist) return placement;
  const wordings = placement.rows.filter((r) => r.stage === "wordings" && !r.id.startsWith("wordings-key-")).map((r) => ({ ...r, key_area: false }));
  const keyed: ComparisonRow[] = [];
  checklist.areas.forEach((area, index) => {
    const matches = wordings.filter((r) => r.area.toLowerCase() === area.toLowerCase());
    if (matches.length) {
      for (const m of matches) keyed.push({ ...m, key_area: true });
    } else {
      keyed.push({
        id: `wordings-key-${index}`,
        stage: "wordings",
        area,
        item: area,
        values: Object.fromEntries(placement.insurers.map((ins) => [ins.id, "Not found in the wording"])),
        severity: "medium",
        finding: `None of the quotes says how ${area.toLowerCase()} is covered.`,
        suggestion: "Ask each insurer to confirm the cover and limit in writing.",
        key_area: true,
      });
    }
  });
  const others = wordings.filter((r) => !checklist.areas.some((a) => a.toLowerCase() === r.area.toLowerCase()));
  return { ...placement, rows: [...placement.rows.filter((r) => r.stage !== "wordings"), ...keyed, ...others] };
}

/** Works out the stage, status label and colour from what's been checked. */
export function deriveState(placement: Placement): Placement {
  if (placement.stage === "reading") return { ...placement, status_label: "Reading quotes", status_tone: "neutral" };
  const next = STAGE_ORDER.find((s) => !placement.stages_checked.includes(s));
  if (!next) {
    return {
      ...placement,
      stage: "complete",
      status_label: placement.signed_off_at ? "Signed off" : "Ready for sign-off",
      status_tone: "green",
    };
  }
  const open = placement.rows.filter((r) => r.stage === next && r.severity === "high").length;
  const label = { quotes: "Error Checker", excesses: "Excess review", wordings: "Wording review" }[next];
  return {
    ...placement,
    stage: next,
    status_label: open ? `${label} · ${open} to resolve` : next === "quotes" ? "Error Checker · all match" : label,
    status_tone: open ? (next === "quotes" ? "red" : "amber") : "neutral",
  };
}

/** A one-line result for the audit record, e.g. "6 to resolve, 3 to check". */
export function stageResult(placement: Placement, stage: ComparisonStage): string {
  const r = placement.rows.filter((row) => row.stage === stage);
  const high = r.filter((row) => row.severity === "high").length;
  const medium = r.filter((row) => row.severity === "medium").length;
  if (!high && !medium) return stage === "quotes" ? "All quotes match." : "No important differences.";
  return `${high} to resolve, ${medium} to check.`;
}

interface Build {
  id: string;
  client: string;
  reference: string;
  classOfBusiness: string;
  insurers: ComparisonInsurer[];
  quotes: RowSpec[];
  excesses: RowSpec[];
  wordings: RowSpec[];
  checked: ComparisonStage[];
  renewal: number;
  updated: number;
  owner: string;
  signedOff?: boolean;
}

function build(now: number, b: Build): Placement {
  const created = ago(now, b.updated + 3);
  const base: Placement = {
    id: b.id,
    client_name: b.client,
    reference: b.reference,
    class_of_business: b.classOfBusiness,
    insurers: b.insurers,
    stage: "quotes",
    stages_checked: b.checked,
    status_label: "",
    status_tone: "neutral",
    renewal_date: ahead(now, b.renewal),
    created_at: created,
    updated_at: ago(now, b.updated),
    rows: [...rows("quotes", b.insurers, b.quotes), ...rows("excesses", b.insurers, b.excesses), ...rows("wordings", b.insurers, b.wordings)],
    prompts_confirmed: {},
    audit: [],
    signed_off_at: b.signedOff ? ago(now, b.updated) : null,
    signed_off_by: b.signedOff ? b.owner : null,
  };
  // A believable audit record for the starting examples.
  const audit: PlacementAuditEntry[] = [
    { at: created, by: b.owner, action: "Comparison started", detail: `${b.insurers.length} insurers: ${b.insurers.map((i) => i.name).join(", ")}` },
    { at: ago(now, b.updated + 2.99), by: "Cover Compass", action: "Quotes read", detail: `${b.insurers.reduce((n, i) => n + i.documents.length, 0)} documents` },
  ];
  b.checked.forEach((stage, i) => {
    const at = ago(now, b.updated + 2 - i * 0.5);
    if (stage === "quotes") {
      for (const prompt of ERROR_PROMPTS) base.prompts_confirmed[prompt.id] = { by: b.owner, at };
      audit.push({ at, by: b.owner, action: "Error Checker prompts confirmed", detail: ERROR_PROMPTS.map((p) => p.text).join(" ") });
    }
    audit.push({ at, by: b.owner, action: `${STAGE_NAME[stage]} checked`, detail: stageResult(base, stage) });
  });
  if (b.signedOff) audit.push({ at: ago(now, b.updated), by: b.owner, action: "Signed off", detail: null });
  return deriveState({ ...base, audit });
}

// --- Farm Combined: the prospective customer's example ------------------------------------------

const FARM_PREMIUMS = ["£14,850 + IPT", "£13,920 + IPT", "£15,640 + IPT"];
const ALL_REGS = "CX19 TRF, CX21 HBN, DK17 PLM (tractors); YX68 TLH (telehandler); WN70 LRV (Land Rover); 2 quad bikes (unregistered)";

const FARM_QUOTES: RowSpec[] = [
  ["Sums insured", "Farm buildings", ["£1,250,000", "£1,250,000", "£1,250,000"], "ok", "Same on every quote."],
  ["Sums insured", "Farm contents and machinery", ["£420,000", "£385,000", "£420,000"], "high", "{B}'s figure is £35,000 lower than the others and last year's schedule.", "Check whether {B} has left an item off before quoting the client."],
  ["Sums insured", "Livestock", ["£1,240,000 (320 cattle, 900 sheep)", "£1,186,000 (302 cattle, 900 sheep)", "£1,240,000 (320 cattle, 900 sheep)"], "high", "{B} shows 18 fewer cattle than the client declared. Possible keying error.", "Ask {B} to correct the head count to 320 cattle."],
  ["Covers and perils", "Storm and flood on farm buildings", ["Included", "Storm included, flood excluded", "Included"], "high", "{B} excludes flood on the buildings. Two fields border the river.", "Ask {B} whether flood can be added, and at what cost."],
  ["Covers and perils", "Theft of livestock", ["Included", "Included", "Included"], "ok", "Same on every quote."],
  ["Sections", "Buildings, contents and livestock", ["Included", "Included", "Included"], "ok", "On every quote."],
  ["Sections", "Employers liability", ["£10,000,000", "£10,000,000", "£10,000,000"], "ok", "On every quote."],
  ["Sections", "Products liability (farm shop sales)", ["Included", "Not quoted", "Included"], "high", "{B} has dropped products liability, but the client sells meat through the farm shop. A cheaper quote that silently drops a section leaves the client uncovered.", "Ask {B} to quote products liability before comparing prices."],
  ["Sections", "Business interruption", ["12 months, £120,000", "12 months, £120,000", "Not quoted"], "high", "{C} has not quoted business interruption.", "Ask {C} to add business interruption.", { severity: "ok", finding: "On both quotes." }],
  ["Vehicles", "Registrations on cover", [ALL_REGS, "CX19 TRF, CX21 HBN, DK17 PLM (tractors); WN70 LRV (Land Rover); 2 quad bikes (unregistered)", ALL_REGS], "high", "{B} is missing YX68 TLH, the telehandler (£62,000). A missed vehicle once led to a £90,000 claim.", "Ask {B} to add YX68 TLH."],
  ["Drivers", "Named drivers", ["Gwyn Hughes, Eleri Hughes, Rhodri Hughes (22)", "Gwyn Hughes, Eleri Hughes (named drivers aged 25 and over)", "Any driver over 21"], "high", "{B} doesn't cover Rhodri Hughes (22), who drives the tractors.", "Ask {B} to add Rhodri as a named driver."],
  ["Working dogs", "Dogs listed", ["Fly, Meg, Bob, Jess", "Fly, Meg, Bob", "Fly, Meg, Bob, Jess"], "high", "{B} has left Jess off the list of working dogs.", "Ask {B} to add Jess."],
  ["Limits and conditions", "Public liability limit", ["£5,000,000", "£10,000,000", "£10,000,000"], "medium", "{A}'s limit is half the others'. Check what the client needs for the farm shop and public footpaths."],
  ["Limits and conditions", "Security condition on fuel tanks", ["None", "Lockable tank, kept locked overnight", "None"], "medium", "{B} adds a fuel security condition. Make sure the client can meet it."],
  ["Unrequested additions", "Legal expenses", ["Not included", "Added: £185", "Not included"], "medium", "{B} has added legal expenses, which the client didn't ask for.", "Ask the client whether they want it, or have it removed to save £185."],
  ["Unrequested additions", "Money", ["Added: £5,000 (no charge)", "Not included", "Not included"], "low", "{A} has included money cover automatically."],
  ["Premium", "Annual premium", FARM_PREMIUMS, "ok", "{B} is the cheapest, but it has dropped a section and missed a vehicle. Compare once the gaps are corrected."],
];

const FARM_EXCESSES: RowSpec[] = [
  ["Excesses", "Livestock", ["The value of one animal", "£450", "£0"], "high", "{A}'s one-animal excess is a major concern for a beef herd: with cattle typically worth around £3,000 a head, most cattle claims would fall within it. It matters less for sheep, where each animal is worth less. {C} has no livestock excess.", "For this client (320 cattle), {A}'s livestock cover may be unsuitable. Raise it before recommending.", { severity: "high", finding: "{A}'s one-animal excess is a major concern for a beef herd: with cattle typically worth around £3,000 a head, most cattle claims would fall within it. It matters less for sheep.", suggestion: "For this client (320 cattle), {A}'s livestock cover may be unsuitable. Raise it before recommending." }],
  ["Excesses", "Excess waiver", ["Not offered", "Available for an extra premium", "Not needed (no livestock excess)"], "medium", "{B}'s standard livestock excess is £450. Where an animal is worth less than the excess (a £200 ewe, say), the client can't claim, and will be unhappy at claim stage.", "Consider offering {B}'s Excess Waiver."],
  ["Excesses", "Buildings", ["£250", "£250", "£250"], "ok", "Same on every quote."],
  ["Excesses", "Machinery breakdown", ["£500", "£1,000", "£500"], "medium", "{B}'s excess is double the others'."],
  ["Excesses", "Theft of unsecured machinery", ["£1,000", "£2,500", "£1,000"], "medium", "{B}'s excess is £1,500 higher. Quad bike thefts are common on farms."],
  ["Excesses", "Subsidence", ["£1,000", "£1,000", "£1,000"], "ok", "Same on every quote."],
];

const FARM_WORDINGS: RowSpec[] = [
  ["Working dogs", "Working dogs: cover and limits", ["£1,500 per dog, up to 4 dogs", "£750 per dog, £2,000 in total", "£2,000 per dog, no total limit"], "high", "{B} pays half as much per dog and caps the total at £2,000. The client has 4 trained sheepdogs."],
  ["Livestock straying", "Straying from confinement", ["Only with the Fatal Injury on Own Premises extension (added: £95, £250 excess)", "Straying onto the highway from fenced land only. Fatal Injury on Own Premises not added", "Covered as standard"], "high", "Only {C} covers straying from confinement as standard. To match it, {A} and {B} need Fatal Injury on Own Premises adding, which means more premium and a higher excess. {B} hasn't added it, and the hill grazing is unfenced.", "Ask {B} to add Fatal Injury on Own Premises, and allow for the extra premium and excess when comparing prices.", { severity: "high", finding: "{B} only covers straying onto the highway from fenced land, and hasn't added Fatal Injury on Own Premises. The hill grazing is unfenced.", suggestion: "Ask {B} to add Fatal Injury on Own Premises, and allow for the extra premium and excess." }],
  ["Veterinary fees", "Vet fees after an insured event", ["£1,000 per animal, £5,000 per incident", "£500 per animal, £2,500 per incident", "£1,500 per animal, £7,500 per incident"], "medium", "{B}'s vet fee limits are the lowest."],
  ["Business definition", "Activities automatically included", ["Farming, B&B (up to 6 guests), farm shop, contracting up to £25,000", "Farming only. Other activities must be declared.", "Farming, B&B, farm shop, contracting and farm tours"], "high", "{B}'s business definition doesn't include the farm shop or B&B. They need declaring or they're not covered."],
  ["Impact perils", "Impact by own animals or vehicles", ["Included", "Own animals and own vehicles excluded", "Own animals and own vehicles included"], "high", "{B} excludes impact by the farmer's own animals and vehicles. Claims like this have been repudiated under this kind of wording; {C}'s wording covers them.", undefined, { severity: "high", finding: "{B} excludes impact by the farmer's own animals and vehicles. Claims like this have been repudiated under this kind of wording." }],
  ["Loss of metered water", "Limit and what's included", ["£5,000, troughs and irrigation included", "£2,500, troughs and irrigation excluded", "£5,000, troughs included, irrigation excluded"], "medium", "{B}'s limit is lower and excludes troughs and irrigation."],
  ["Fly tipping", "Removal of fly-tipped waste", ["Up to £5,000", "Not covered", "Up to £10,000"], "medium", "{B} doesn't cover the cost of clearing fly tipping from the farm."],
  ["Fire brigade charges", "Limit", ["£25,000", "£10,000", "£25,000"], "low", "{B}'s limit is lower."],
];

function farm(now: number, id: string, client: string, names: string[], docs: string[][], checked: ComparisonStage[], updated: number, owner: string): Placement {
  const insurers = names.slice(0, 3).map((name, i) => insurer(`ins-${"abc"[i]}`, name, FARM_PREMIUMS[i], docs[i] ?? []));
  return build(now, {
    id,
    client,
    reference: "FARM-" + id.slice(-6).toUpperCase(),
    classOfBusiness: "Farm Combined",
    insurers,
    quotes: FARM_QUOTES,
    excesses: FARM_EXCESSES,
    wordings: FARM_WORDINGS,
    checked,
    renewal: 21,
    updated,
    owner,
  });
}

// --- Commercial fleet ---------------------------------------------------------------------------

function fleet(now: number, id: string, client: string, names: [string, string], docs: [string[], string[]], checked: ComparisonStage[], updated: number, owner: string, renewal = 30, signedOff = false): Placement {
  const insurers = [insurer("ins-a", names[0], "£42,500 + IPT", docs[0], true), insurer("ins-b", names[1], "£36,200 + IPT", docs[1])];
  return build(now, {
    id,
    client,
    reference: "POL-" + id.slice(-6).toUpperCase(),
    classOfBusiness: "Commercial Fleet",
    insurers,
    quotes: [
      ["Sums insured", "Total fleet sums insured", ["£1,450,000", "£1,300,000"], "high", "{B}'s total is £150,000 lower. Check the vehicle schedule before binding."],
      ["Covers and perils", "Cover", ["Comprehensive, all vehicles", "Comprehensive, all vehicles"], "ok", "Same on both quotes."],
      ["Sections", "Goods in transit", ["£250,000 (UK and EU)", "Not quoted"], "high", "{B} has dropped goods in transit.", "Ask for goods in transit to be added by endorsement."],
      ["Vehicles", "Registrations on cover", ["22 vehicles incl. PN19 KXT", "21 vehicles: PN19 KXT missing"], "high", "{B} is missing PN19 KXT.", "Ask for PN19 KXT to be added."],
      ["Drivers", "Driver age restriction", ["Any driver over 21", "Any driver over 25"], "medium", "The client has one driver under 25."],
      ["Unrequested additions", "Legal expenses", ["Not included", "Added: £120"], "medium", "{B} has added legal expenses, which wasn't requested."],
      ["Premium", "Annual premium", ["£42,500 + IPT", "£36,200 + IPT"], "ok", "14.8% saving, before the gaps above are corrected."],
    ],
    excesses: [
      ["Excesses", "Accidental damage", ["£500", "£500"], "ok", "Same on both quotes."],
      ["Excesses", "Fire and theft", ["£500", "£1,500"], "high", "{B}'s fire and theft excess is three times higher."],
      ["Excesses", "Windscreen", ["£100", "£75"], "ok", "Better for the client."],
      ["Excesses", "Young driver (under 25)", ["£250", "£500"], "medium", "Higher excess for the one driver under 25."],
    ],
    wordings: [
      ["Unattended vehicle", "Unattended vehicle condition", ["Keys removed and vehicle locked", "Locked, and in a secure compound overnight"], "medium", "Stricter overnight condition. Check where the vehicles are parked."],
      ["Driving other vehicles", "Driving other vehicles", ["Named directors", "Not included"], "high", "{B} doesn't include driving other vehicles."],
      ["European use", "European use", ["90 days per trip", "180 days a year, no trip limit"], "ok", "Broader cover."],
    ],
    checked,
    renewal,
    updated,
    owner,
    signedOff,
  });
}

/** A simpler two-insurer comparison for the other classes in the demo list. */
function other(now: number, id: string, client: string, classOfBusiness: string, names: [string, string], premiums: [string, string], specs: { q: RowSpec[]; e: RowSpec[]; w: RowSpec[] }, checked: ComparisonStage[], updated: number, renewal: number, owner: string): Placement {
  const insurers = [insurer("ins-a", names[0], premiums[0], [`${names[0]} quote.pdf`], true), insurer("ins-b", names[1], premiums[1], [`${names[1]} quote.pdf`])];
  return build(now, { id, client, reference: "POL-" + id.slice(-6).toUpperCase(), classOfBusiness, insurers, quotes: specs.q, excesses: specs.e, wordings: specs.w, checked, renewal, updated, owner });
}

export function seedChecklists(now: number): ComparisonChecklist[] {
  const at = new Date(now - 14 * DAY).toISOString();
  return [
    {
      id: "chk-farm",
      class_of_business: "Farm Combined",
      areas: ["Working dogs", "Livestock straying", "Veterinary fees", "Business definition", "Impact perils", "Loss of metered water", "Fly tipping", "Passport"],
      updated_at: at,
    },
    {
      id: "chk-fleet",
      class_of_business: "Commercial Fleet",
      areas: ["Unattended vehicle", "Driving other vehicles", "European use", "Courtesy vehicle"],
      updated_at: at,
    },
    {
      id: "chk-combined",
      class_of_business: "Commercial Combined",
      areas: ["Unoccupancy", "Theft (forcible entry)", "Loss of rent", "Subsidence"],
      updated_at: at,
    },
  ];
}

export function seedPlacements(now: number, checklists: ComparisonChecklist[], owners: { roger: string; james: string; daniel: string }): Placement[] {
  const forClass = (p: Placement) => applyChecklist(p, checklists.find((c) => c.class_of_business === p.class_of_business));
  return [
    farm(
      now,
      "p0000009-0000-4000-8000-000000000009",
      "Pen-y-Bryn Farm",
      ["Progeny", "Victor", "Intact"],
      [["Progeny farm quote.pdf", "Progeny policy wording.pdf"], ["Victor farm quote.pdf", "Victor policy wording.pdf"], ["Intact farm quote.pdf", "Intact policy wording.pdf"]],
      [],
      0.1,
      owners.roger,
    ),
    fleet(now, "p0000001-0000-4000-8000-000000000001", "Apex Logistics UK Ltd", ["Allianz", "Aviva"], [["Allianz renewal.pdf"], ["Aviva quote.pdf"]], [], 0.2, owners.james, 24),
    other(now, "p0000002-0000-4000-8000-000000000002", "Titan Construction Holdings", "CAR & Liability", ["QBE", "AXA XL"], ["£96,400 + IPT", "£88,900 + IPT"], {
      q: [
        ["Sums insured", "Contract works sum insured", ["£8,000,000", "£8,000,000"], "ok", "Same on both quotes."],
        ["Limits and conditions", "Public liability limit", ["£10,000,000", "£5,000,000"], "high", "AXA XL's limit is half. The main contractor requires £10m."],
        ["Premium", "Annual premium", ["£96,400 + IPT", "£88,900 + IPT"], "ok", "7.8% saving, if the limit is matched."],
      ],
      e: [
        ["Excesses", "Contract works", ["£2,500", "£5,000"], "high", "AXA XL's excess is double."],
        ["Excesses", "Theft of plant", ["£1,000", "£1,000"], "ok", "Same on both quotes."],
      ],
      w: [["Heat condition", "Hot works", ["Standard hot works condition", "Permit plus 60-minute fire watch"], "medium", "Stricter hot works condition."]],
    }, ["quotes"], 1, 41, owners.james),
    other(now, "p0000003-0000-4000-8000-000000000003", "BioPharma Innovations", "Life Sciences PI / D&O", ["Travelers", "Chubb"], ["£58,750 + IPT", "£61,200 + IPT"], {
      q: [["Limits and conditions", "PI limit of indemnity", ["£5,000,000 any one claim", "£5,000,000 in the aggregate"], "medium", "Chubb's limit is aggregate. Explain the difference to the client."]],
      e: [["Excesses", "Clinical trials", ["£25,000", "£50,000"], "high", "Chubb's clinical trials excess is double."]],
      w: [
        ["Clinical trials", "Clinical trials exclusion", ["Excluded unless declared, Phase I carve-back", "Excluded, no carve-back"], "high", "Chubb has no carve-back for Phase I trials."],
        ["Cyber", "Cyber aggregate", ["£1,000,000", "£2,000,000 with automatic reinstatement"], "ok", "Broader cover."],
      ],
    }, ["quotes", "excesses"], 2, 12, owners.daniel),
    other(now, "p0000004-0000-4000-8000-000000000004", "Cotswold Estates Portfolio", "Commercial Combined", ["Hiscox", "RSA"], ["£31,900 + IPT", "£30,400 + IPT"], {
      q: [
        ["Sums insured", "Buildings sum insured", ["£12,600,000", "£12,600,000"], "ok", "Same on both quotes."],
        ["Covers and perils", "Loss of rent", ["24 months", "36 months"], "ok", "Broader cover."],
      ],
      e: [["Excesses", "Escape of water", ["£2,500", "£1,000"], "ok", "Better for the client."]],
      w: [["Unoccupancy", "Unoccupancy condition", ["Weekly inspections after 30 days", "Weekly inspections after 60 days"], "ok", "Broader cover."]],
    }, ["quotes", "excesses", "wordings"], 0.5, 9, owners.roger),
    fleet(now, "p0000006-0000-4000-8000-000000000006", "Northgate Freight Services Ltd", ["Aviva", "Allianz"], [["Aviva renewal.pdf"], ["Allianz quote.pdf"]], ["quotes"], 1.5, owners.roger, 18),
    fleet(now, "p0000008-0000-4000-8000-000000000008", "Kestrel Cold Chain Ltd", ["Allianz", "AXA XL"], [["Allianz renewal.pdf"], ["AXA XL quote.pdf"]], ["quotes", "excesses", "wordings"], 6, owners.daniel, 5, true),
  ].map(forClass);
}

// --- Comparisons started in a demo ----------------------------------------------------------------

const KNOWN_INSURERS = ["Progeny", "Victor", "Intact", "AGRi", "NFU Mutual", "Aviva", "Allianz", "AXA XL", "AXA", "QBE", "Zurich", "RSA", "Hiscox", "Chubb", "Travelers", "Beazley", "Markel", "Ecclesiastical", "Lycetts", "Ageas"];

/**
 * Groups the uploaded documents by insurer (from the file names; an unrecognised file is its own
 * insurer), and picks the client and class from them. A real reader would take all of this from the
 * documents themselves.
 */
export function placementFromDocuments(id: string, names: string[], checklists: ComparisonChecklist[], now: number, owner: string): Placement {
  const groups = new Map<string, string[]>();
  let unknown = 0;
  for (const name of names) {
    const insurerName =
      KNOWN_INSURERS.find((ins) => name.toLowerCase().includes(ins.toLowerCase())) ?? `Insurer ${String.fromCharCode(65 + unknown++)}`;
    groups.set(insurerName, [...(groups.get(insurerName) ?? []), name]);
  }
  if (groups.size === 1) groups.set(`Insurer ${String.fromCharCode(65 + unknown)}`, []);
  const entries = [...groups.entries()];
  // "Hafod Uchaf Farm - Progeny quotation.pdf": the part before " - " names the client, unless it's an insurer.
  const prefix =
    names
      .map((n) => (n.includes(" - ") ? n.split(" - ")[0].trim() : null))
      .find((p) => p && !KNOWN_INSURERS.some((k) => p.toLowerCase().includes(k.toLowerCase()))) ?? null;
  const isFarm = names.some((n) => /farm|agri|livestock|progeny|victor|intact|nfu/i.test(n));
  const placement = isFarm
    ? farm(now, id, prefix ?? "Hafod Uchaf Farm", entries.map(([n]) => n), entries.map(([, d]) => d), [], 0, owner)
    : fleet(now, id, prefix ?? "Ridgeway Transport Ltd", [entries[0][0], entries[1][0]], [entries[0][1], entries[1][1]], [], 0, owner);
  const withChecklist = applyChecklist(placement, checklists.find((c) => c.class_of_business === placement.class_of_business));
  const at = new Date(now).toISOString();
  return {
    ...withChecklist,
    stage: "reading",
    status_label: "Reading quotes",
    status_tone: "neutral",
    created_at: at,
    updated_at: at,
    audit: [{ at, by: owner, action: "Comparison started", detail: `${names.length} documents from ${entries.length} insurers: ${entries.map(([n]) => n).join(", ")}` }],
  };
}
