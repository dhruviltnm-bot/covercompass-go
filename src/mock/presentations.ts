/**
 * Presentation Builder on the mock API (2026-11-25): everything a broker has on a client, put
 * together in one format an insurer can review.
 *
 * What's real here: the client record, the broker's own words and the file names. The files
 * themselves never leave the browser and nothing is looked up online, so what a document "says" and
 * every public finding is an **example**, marked `example` and labelled on screen. Public findings
 * start left out: the broker ticks the ones they've checked are about this client. Pure, no storage.
 */
import type {
  Client,
  Presentation,
  PresentationDocument,
  PresentationDocumentCategory,
  PresentationItem,
  PresentationSection,
  PresentationSectionKey,
  PresentationSource,
} from "@/api/types";
import { categoryFor } from "@/lib/presentationDocuments";

/** How long putting a presentation together takes. */
export const PRESENTATION_BUILD_MS = 5_000;

const SECTION_TITLE: [PresentationSectionKey, string][] = [
  ["overview", "About the business"],
  ["risk", "The risk, in the broker's words"],
  ["insurance", "Insurance history"],
  ["claims", "Claims experience"],
  ["risk_management", "Risk management"],
  ["contracts", "Contracts and liabilities"],
  ["correspondence", "From the client's emails and other documents"],
  ["public", "Publicly available information"],
];

const CATEGORY_SECTION: Record<PresentationDocumentCategory, PresentationSectionKey> = {
  previous_schedule: "insurance",
  proposal_form: "overview",
  claims: "claims",
  risk_management: "risk_management",
  contract: "contracts",
  email: "correspondence",
  other: "correspondence",
};

/** Example findings for each kind of document: [label, text]. Made up, never read from the file. */
const EXAMPLE: Record<PresentationDocumentCategory, [string, string][]> = {
  previous_schedule: [
    ["Cover in force", "Material damage, business interruption, employers' and public liability."],
    ["Basis of cover", "Buildings and machinery insured on a reinstatement basis, with a 15% day one uplift."],
    ["Conditions", "Intruder alarm and fire extinguishment conditions apply at the main premises."],
  ],
  proposal_form: [
    ["Activities", "Main activities and any work away from the premises declared, with no hazardous processes."],
    ["Declarations", "No insurer has declined, cancelled or imposed special terms."],
  ],
  claims: [
    ["Claims summary", "Five years' experience supplied, with no large or open losses."],
    ["Lessons learned", "Action taken after each incident is recorded."],
  ],
  risk_management: [
    ["Health and safety", "Written policy reviewed every year, with a named competent person."],
    ["Fire and security", "Fire risk assessment in date; monitored intruder alarm and CCTV."],
    ["Continuity", "Business continuity plan in place and tested within the last 12 months."],
  ],
  contract: [
    ["Liability accepted", "Standard terms limit liability to the contract value; no penalty clauses found."],
    ["Insurance required", "Customer asks for £10m public liability and an indemnity to principals."],
  ],
  email: [["Client's comments", "Client confirms no change to activities and plans to grow turnover next year."]],
  other: [["Further information", "Supporting information supplied by the client."]],
};

type DraftItem = Omit<PresentationItem, "edited"> & { section: PresentationSectionKey };

const money = (n: number) => `£${n.toLocaleString("en-GB")}`;

function clientItems(client: Client): DraftItem[] {
  const source: PresentationSource = { kind: "client", name: "Client Management" };
  const amount = (n: number | null) => (n === null ? null : money(n));
  const rows: [string, PresentationSectionKey, string, string | null][] = [
    ["organisation", "overview", "Organisation type", client.organisation_type],
    ["established", "overview", "Established", client.date_established?.slice(0, 4) ?? null],
    ["address", "overview", "Main address", [client.main_address, client.postcode].filter(Boolean).join(", ") || null],
    ["territories", "overview", "Where it operates", client.geographies.join(", ") || null],
    ["employees", "overview", "Employees", client.employee_count === null ? null : String(client.employee_count)],
    ["turnover", "overview", "Turnover", amount(client.total_revenue)],
    ["wages", "overview", "Wage roll", amount(client.wage_roll)],
    ["buildings", "overview", "Buildings and property", amount(client.buildings_property_sum)],
    ["machinery", "overview", "Machinery", amount(client.machinery_value)],
    ["product", "insurance", "Product", client.coverage_type],
    ["covers", "insurance", "Cover wanted", client.coverage_requirements.join(", ") || null],
    ["insurer", "insurance", "Current insurer", client.current_insurer],
    ["premium", "insurance", "Current premium", amount(client.current_premium_total)],
    ["renewal", "insurance", "Renewal date", client.renewal_date ? new Date(client.renewal_date).toLocaleDateString("en-GB") : null],
    ["claims-free", "claims", "Claims free", client.claims_free === null ? null : client.claims_free ? "Yes" : "No"],
    ["claims-details", "claims", "Recent claims", client.recent_claims_details],
  ];
  return rows
    .filter((r): r is [string, PresentationSectionKey, string, string] => Boolean(r[3]))
    .map(([key, section, label, value]) => ({ id: `client-${key}`, section, label, value, source, example: false, included: true }));
}

function publicItems(p: Presentation): DraftItem[] {
  const items: DraftItem[] = [];
  const add = (id: string, name: string, label: string, value: string) =>
    items.push({ id: `public-${id}`, section: "public", label, value, source: { kind: "public", name }, example: true, included: false });
  if (p.sources.website && p.website) {
    add("web-about", "Client's website", "What they say they do", "Summary of the services, sectors and locations described on the website.");
    add("web-accreditations", "Client's website", "Accreditations", "ISO 9001 and a trade body membership shown on the website.");
  }
  if (p.sources.companies_house) {
    add("ch-status", "Companies House", "Company status", "Active, with accounts and confirmation statement up to date.");
    add("ch-officers", "Companies House", "Directors", "Two directors in post for more than five years; no disqualifications.");
    add("ch-charges", "Companies House", "Charges", "One outstanding charge, in favour of a bank.");
  }
  if (p.sources.news) add("news", "News and web search", "In the news", "No adverse coverage found in the last three years.");
  if (p.sources.reviews) add("reviews", "Customer reviews", "Reviews", "Mostly positive, with no recurring complaints.");
  return items;
}

/** The finished presentation. The broker's edits and choices are kept when it's put together again. */
export function buildPresentation(p: Presentation, client: Client | null, now: string): Presentation {
  const drafts: DraftItem[] = client ? clientItems(client) : [];
  if (p.risk_notes)
    drafts.push({
      id: "notes",
      section: "risk",
      label: "Broker's explanation",
      value: p.risk_notes,
      source: { kind: "broker", name: "Your explanation" },
      example: false,
      included: true,
    });
  for (const d of p.documents)
    EXAMPLE[d.category].forEach(([label, value], i) =>
      drafts.push({
        id: `doc-${d.id}-${d.category}-${i}`,
        section: CATEGORY_SECTION[d.category],
        label,
        value,
        source: { kind: "document", name: d.name },
        example: true,
        included: true,
      }),
    );
  drafts.push(...publicItems(p));

  const before = new Map(p.sections.flatMap((s) => s.items).map((i) => [i.id, i]));
  const sections: PresentationSection[] = SECTION_TITLE.map(([key, title]) => ({
    key,
    title,
    items: drafts
      .filter((d) => d.section === key)
      .map(({ section: _section, ...item }): PresentationItem => {
        const old = before.get(item.id);
        const included = old?.included ?? item.included;
        // An edited line keeps its wording; the broker's explanation is kept in `risk_notes` itself.
        return old?.edited && item.id !== "notes"
          ? { ...item, value: old.value, example: false, edited: true, included }
          : { ...item, edited: false, included };
      }),
  })).filter((s) => s.items.length > 0);

  return { ...p, status: "ready", sections, gaps: gapsIn(p, client), built_at: now, changed: false, updated_at: now };
}

/** What an insurer usually asks for that hasn't been supplied. */
function gapsIn(p: Presentation, client: Client | null): Presentation["gaps"] {
  const has = (c: PresentationDocumentCategory) => p.documents.some((d) => d.category === c);
  const gaps: Presentation["gaps"] = [];
  if (!p.risk_notes) gaps.push({ id: "notes", label: "Your explanation of the risk", hint: "What makes this client different, in your own words." });
  if (!has("previous_schedule")) gaps.push({ id: "schedule", label: "Previous insurance schedule", hint: "Shows the cover, sums insured and terms in force." });
  if (!has("proposal_form")) gaps.push({ id: "proposal", label: "Proposal form", hint: "The client's own declarations." });
  if (!has("claims") && !client?.recent_claims_details && client?.claims_free !== true)
    gaps.push({ id: "claims", label: "Claims experience", hint: "Usually the last five years, confirmed by the insurer." });
  if (!has("risk_management")) gaps.push({ id: "risk", label: "Risk management information", hint: "Health and safety, fire, security and continuity." });
  if (!client) gaps.push({ id: "client", label: "Client record", hint: "Not in Client Management, so there are no business details to include." });
  else if (!client.total_revenue) gaps.push({ id: "turnover", label: "Turnover", hint: "Add it to the client's record in Client Management." });
  return gaps;
}

/** One finished example for the demo brokerage. All fictional. */
export function seedPresentations(clients: Client[], by: string, now: number): Presentation[] {
  const client = clients.find((c) => c.client_name === "Apex Logistics UK Ltd");
  if (!client) return [];
  const at = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();
  const files: [string, number][] = [
    ["Apex Logistics - Policy Schedule 2025.pdf", 284_000],
    ["Apex Logistics - Proposal Form.docx", 96_000],
    ["Apex Logistics - Claims Experience 5 Years.xlsx", 41_000],
    ["Apex Logistics - Haulage Contract.pdf", 512_000],
    ["Email from Apex - renewal changes.eml", 18_000],
  ];
  const documents: PresentationDocument[] = files.map(([name, size_bytes], i) => ({
    id: `seed-${i}`,
    name,
    size_bytes,
    category: categoryFor(name),
    added_at: at,
    added_by: by,
  }));
  const draft: Presentation = {
    id: crypto.randomUUID(),
    client_id: client.id,
    client_name: client.client_name,
    website: client.website,
    company_number: null,
    status: "building",
    documents,
    risk_notes:
      "Family-run haulier that has invested heavily in driver training and telematics. The fleet is younger than most of its size, and night work is limited to two contracts. The client wants an insurer who will recognise what they've done to manage the risk.",
    sources: { website: true, companies_house: true, news: true, reviews: false },
    sections: [],
    gaps: [],
    build_started_at: at,
    built_at: null,
    changed: false,
    created_by: by,
    created_at: at,
    updated_at: at,
  };
  return [buildPresentation(draft, client, at)];
}
