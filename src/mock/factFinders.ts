/**
 * Fact Finder Autofill demo data (2026-11-11). A question library shared by every template (so a
 * question means the same thing whoever's template asks it), the templates a broker "uploads", and
 * the read of last year's schedules that fills a fact finder in. All fictional.
 */
import type {
  Client,
  FactFinder,
  FactFinderAnswer,
  FactFinderDocument,
  FactFinderQuestion,
  FactFinderQuestionType,
  FactFinderTemplate,
  FactFinderTemplateSection,
  RiskScoreAnswer,
} from "@/api/types";
import { DEFAULT_BANDS, withDefaultScoring } from "@/mock/scoring";

export interface BankQuestion extends FactFinderQuestion {
  section: string;
  /** How another broker's template might word the same question. */
  alt?: string;
}

export const SECTION_LABELS: Record<string, string> = {
  business: "Business details",
  financials: "Financials and employees",
  premises: "Premises and property",
  insurance: "Current insurance",
  claims: "Claims history",
  declarations: "Declarations",
  motor: "Motor fleet",
};

const q = (
  section: string,
  id: string,
  label: string,
  type: FactFinderQuestionType,
  required = true,
  alt?: string,
): BankQuestion => ({ section, id, label, type, required, alt });

export const BANK: BankQuestion[] = [
  q("business", "business_name", "Business name", "text", true, "Proposer / insured name"),
  q("business", "trading_address", "Trading address", "text", true, "Main address of business"),
  q("business", "postcode", "Postcode", "text"),
  q("business", "trade", "Business description / trade", "long_text", true, "Full description of business activities"),
  q("business", "established", "Date the business was established", "date", true, "Year established"),
  q("business", "legal_status", "Legal status (Ltd, PLC, partnership, sole trader)", "text"),
  q("business", "company_number", "Company registration number", "text", false),
  q("business", "website", "Website", "text", false),
  q("business", "contact_name", "Main contact name", "text"),
  q("business", "contact_email", "Main contact email", "text"),
  q("business", "contact_phone", "Main contact phone", "text", false),
  q("financials", "turnover", "Annual turnover (£)", "currency", true, "Estimated turnover for the coming year (£)"),
  q("financials", "wage_roll", "Total wage roll (£)", "currency", true, "Annual wages including directors (£)"),
  q("financials", "employees", "Number of employees", "number", true, "Total staff (full and part time)"),
  q("financials", "us_sales", "Any sales or work in the USA or Canada?", "yes_no"),
  q("premises", "buildings_sum", "Buildings sum insured (£)", "currency"),
  q("premises", "contents_sum", "Contents sum insured (£)", "currency"),
  q("premises", "machinery_sum", "Machinery and plant sum insured (£)", "currency", false),
  q("premises", "stock_sum", "Stock sum insured (£)", "currency", false),
  q("premises", "construction", "Construction of the buildings (walls and roof)", "text", true, "Building construction"),
  q("premises", "security", "Intruder alarm and security", "long_text", true, "Security protections in place"),
  q("premises", "fire_protection", "Fire protection (alarms, sprinklers)", "text"),
  q("insurance", "current_insurer", "Current insurer", "text", true, "Existing insurer"),
  q("insurance", "policy_number", "Current policy number", "text", false),
  q("insurance", "renewal_date", "Renewal date", "date", true, "Policy expiry date"),
  q("insurance", "current_premium", "Current annual premium (£)", "currency", true, "Expiring premium (£)"),
  q("insurance", "covers_in_place", "Covers currently in place", "long_text"),
  q("insurance", "pl_limit", "Public liability limit of indemnity (£)", "currency"),
  q("insurance", "el_limit", "Employers liability limit of indemnity (£)", "currency"),
  q("insurance", "excesses", "Policy excesses", "text", true, "Excesses / deductibles"),
  q("claims", "claims_5yrs", "Any claims or losses in the last 5 years?", "yes_no", true, "Claims experience (5 years)"),
  q("claims", "claims_details", "Details of claims (date, cause, amount)", "long_text", false),
  q("claims", "declined", "Has any insurer declined, cancelled or imposed special terms?", "yes_no"),
  q("declarations", "convictions", "Any director or partner with a criminal conviction (other than motoring)?", "yes_no"),
  q("declarations", "bankruptcy", "Has any director ever been declared bankrupt or disqualified?", "yes_no"),
  q("declarations", "hazardous", "Are any hazardous materials stored or used?", "yes_no"),
  q("motor", "vehicle_count", "Number of vehicles", "number"),
  q("motor", "vehicle_types", "Types of vehicle (cars, vans, HGVs)", "text"),
  q("motor", "driver_count", "Number of drivers", "number"),
  q("motor", "young_drivers", "Any drivers under 25?", "yes_no"),
  q("motor", "goods_carried", "Goods carried", "text"),
  q("motor", "git_limit", "Goods in transit limit (£)", "currency", false),
];

function sectionsFrom(questions: BankQuestion[], useAlt: boolean, sectionLabels = SECTION_LABELS): FactFinderTemplateSection[] {
  const order = Object.keys(SECTION_LABELS);
  return withDefaultScoring(order
    .map((key) => ({
      key,
      label: sectionLabels[key] ?? SECTION_LABELS[key],
      questions: questions
        .filter((x) => x.section === key)
        .map(({ id, label, type, required, alt }) => ({ id, label: useAlt && alt ? alt : label, type, required })),
    }))
    .filter((s) => s.questions.length > 0));
}

function hash(text: string): number {
  return [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
}

/**
 * What "reading" an uploaded template finds: the broker's own version of the library, worded their
 * way. In the demo it's varied by the file name; a real reader would take it from the document.
 */
export function templateFromUpload(
  id: string,
  name: string,
  fileName: string,
  uploadedBy: string,
  now: string,
): FactFinderTemplate {
  const seed = hash(fileName.toLowerCase());
  const motor = /fleet|motor|haul|vehicle|transport/i.test(`${name} ${fileName}`);
  const questions = BANK.filter((x) => {
    if (x.section === "motor") return motor;
    // Each broker's form skips a few of the optional questions.
    return x.required || (seed + x.id.length) % 3 !== 0;
  });
  return {
    id,
    name,
    file_name: fileName,
    file_type: /\.docx?$/i.test(fileName) ? "word" : "pdf",
    uploaded_at: now,
    uploaded_by: uploadedBy,
    is_default: false,
    score_bands: DEFAULT_BANDS,
    sections: sectionsFrom(questions, seed % 2 === 1, {
      ...SECTION_LABELS,
      ...(seed % 2 === 1 ? { business: "About the proposer", insurance: "Existing insurance", claims: "Claims experience" } : {}),
    }),
  };
}

export function seedTemplates(now: number, uploadedBy: string): FactFinderTemplate[] {
  const at = (daysAgo: number) => new Date(now - daysAgo * 864e5).toISOString();
  return [
    {
      id: "f7e1a7e0-0000-4000-8000-000000000001",
      name: "Commercial fact finder",
      file_name: "Commercial Fact Finder v3.docx",
      file_type: "word",
      uploaded_at: at(30),
      uploaded_by: uploadedBy,
      is_default: true,
      score_bands: DEFAULT_BANDS,
      sections: sectionsFrom(
        BANK.filter((x) => x.section !== "motor"),
        false,
      ),
    },
    {
      id: "f7e1a7e0-0000-4000-8000-000000000002",
      name: "Fleet and motor fact finder",
      file_name: "Fleet Motor Fact Finder 2026.pdf",
      file_type: "pdf",
      uploaded_at: at(21),
      uploaded_by: uploadedBy,
      is_default: false,
      score_bands: DEFAULT_BANDS,
      sections: sectionsFrom(
        BANK.filter((x) => !["stock_sum", "machinery_sum", "construction", "fire_protection"].includes(x.id)),
        true,
        { ...SECTION_LABELS, business: "About the proposer", insurance: "Existing insurance", claims: "Claims experience" },
      ),
    },
  ];
}

// --- Reading the schedules ------------------------------------------------------------------------

const money = (n: number) => `£${Math.round(n).toLocaleString("en-GB")}`;

/** The pages a policy schedule pack usually has each answer on. */
const PAGE: Record<string, number> = {
  business: 1,
  insurance: 1,
  financials: 2,
  premises: 3,
  motor: 3,
  claims: 4,
  declarations: 4,
};

interface Read {
  value: string;
  confidence: number;
  quote?: string;
}

/**
 * The value last year's schedules give for each question, or null where schedules never say (the
 * declarations, contact names). Uses the client record when one is linked, so the read agrees with
 * Client Management.
 */
function readSchedule(id: string, client: Client | null, clientName: string, seed: number): Read | null {
  const pick = <T,>(options: T[]) => options[seed % options.length];
  const transport = client?.industry === "transport" || /logistic|haul|freight|transport|fleet/i.test(clientName);
  const turnover = client?.total_revenue ?? 2_000_000 + (seed % 9) * 1_100_000;
  const employees = client?.employee_count ?? 18 + (seed % 60);
  switch (id) {
    case "business_name":
      return { value: clientName, confidence: 0.99, quote: `Insured: ${clientName}` };
    case "trading_address":
      return client?.main_address ? { value: client.main_address, confidence: 0.97 } : { value: pick(["Unit 7, Riverside Park, Leeds", "14 Station Road, Reading"]), confidence: 0.9 };
    case "postcode":
      return client?.postcode ? { value: client.postcode, confidence: 0.97 } : null;
    case "trade":
      return {
        value: transport
          ? "General haulage and distribution of palletised goods across the UK."
          : client?.industry === "construction"
            ? "Building contractors: commercial new build and refurbishment."
            : client?.industry === "healthcare"
              ? "Research and development of pharmaceutical products."
              : "Business activities as described in the policy schedule.",
        confidence: 0.86,
        quote: "Business description:",
      };
    case "established":
      return client?.date_established ? { value: client.date_established, confidence: 0.8 } : { value: `${2000 + (seed % 20)}-01-01`, confidence: 0.62, quote: "Established: " + (2000 + (seed % 20)) };
    case "legal_status":
      return { value: client?.organisation_type ?? "Ltd", confidence: 0.92 };
    case "company_number":
      return { value: String(10_000_000 + (seed % 89_999_999)).padStart(8, "0"), confidence: 0.88 };
    case "website":
      return client?.website ? { value: client.website, confidence: 0.95 } : null;
    case "contact_name":
      return null;
    case "contact_email":
      return client?.contact_email ? { value: client.contact_email, confidence: 0.9 } : null;
    case "contact_phone":
      return client?.contact_phone ? { value: client.contact_phone, confidence: 0.9 } : null;
    case "turnover":
      return { value: String(turnover), confidence: 0.94, quote: `Turnover: ${money(turnover)}` };
    case "wage_roll":
      return { value: String(client?.wage_roll ?? Math.round(turnover * 0.28)), confidence: 0.9, quote: `Wageroll: ${money(client?.wage_roll ?? turnover * 0.28)}` };
    case "employees":
      return { value: String(employees), confidence: 0.85, quote: `Employees: ${employees}` };
    case "us_sales":
      return client?.sells_in_us != null ? { value: client.sells_in_us ? "yes" : "no", confidence: 0.7 } : { value: "no", confidence: 0.55, quote: "Territorial limits: UK, Channel Islands and Isle of Man" };
    case "buildings_sum":
      return client?.buildings_property_sum ? { value: String(client.buildings_property_sum), confidence: 0.96 } : { value: String(750_000 + (seed % 7) * 250_000), confidence: 0.93 };
    case "contents_sum":
      return { value: String(120_000 + (seed % 5) * 40_000), confidence: 0.91 };
    case "machinery_sum":
      return client?.machinery_value ? { value: String(client.machinery_value), confidence: 0.93 } : null;
    case "stock_sum":
      return transport ? null : { value: String(60_000 + (seed % 4) * 25_000), confidence: 0.88 };
    case "construction":
      return { value: "Brick walls, part metal-clad, sheeted roof", confidence: 0.64, quote: "Standard construction" };
    case "security":
      return null;
    case "fire_protection":
      return { value: "Automatic fire alarm", confidence: 0.58, quote: "Fire alarm: yes" };
    case "current_insurer":
      return client?.current_insurer ? { value: client.current_insurer, confidence: 0.99 } : { value: pick(["Aviva", "Allianz Commercial", "AXA Insurance"]), confidence: 0.97 };
    case "policy_number":
      return { value: `${pick(["CCP", "MTF", "COM"])}/${100000 + (seed % 899999)}/25`, confidence: 0.98 };
    case "renewal_date":
      return client?.renewal_date ? { value: client.renewal_date, confidence: 0.99 } : null;
    case "current_premium":
      return client?.current_premium_total ? { value: String(client.current_premium_total), confidence: 0.97, quote: `Total premium including IPT: ${money(client.current_premium_total * 1.12)}` } : { value: String(18_000 + (seed % 30) * 1000), confidence: 0.95 };
    case "covers_in_place":
      return {
        value: (client?.coverage_requirements?.length ? client.coverage_requirements : transport ? ["Commercial Motor", "Goods in Transit", "Employers Liability"] : ["Property", "Public Liability", "Employers Liability"]).join(", "),
        confidence: 0.9,
      };
    case "pl_limit":
      return { value: transport ? "5000000" : "10000000", confidence: 0.96 };
    case "el_limit":
      return { value: "10000000", confidence: 0.98 };
    case "excesses":
      return { value: transport ? "AD £1,000; F&T £1,000; windscreen £100" : "Standard £500; escape of water £1,000", confidence: 0.83 };
    case "claims_5yrs":
      return client?.claims_free != null ? { value: client.claims_free ? "no" : "yes", confidence: 0.75 } : { value: "yes", confidence: 0.6 };
    case "claims_details":
      return client?.recent_claims_details ? { value: client.recent_claims_details, confidence: 0.72 } : null;
    case "declined":
      return null;
    case "convictions":
    case "bankruptcy":
    case "hazardous":
      return null;
    case "vehicle_count":
      return transport ? { value: String(12 + (seed % 20)), confidence: 0.95, quote: "Vehicles on cover" } : null;
    case "vehicle_types":
      return transport ? { value: "HGVs (44t artics), 7.5t rigids, 2 vans", confidence: 0.82 } : null;
    case "driver_count":
      return transport ? { value: String(14 + (seed % 24)), confidence: 0.6 } : null;
    case "young_drivers":
      return transport ? { value: "yes", confidence: 0.55, quote: "Any driver over 21" } : null;
    case "goods_carried":
      return transport ? { value: "General palletised freight, building materials", confidence: 0.8 } : null;
    case "git_limit":
      return transport ? { value: "100000", confidence: 0.92 } : null;
    default:
      return null;
  }
}

/** Fills every question in `sections` from the documents. */
export function readDocuments(
  sections: FactFinderTemplateSection[],
  documents: FactFinderDocument[],
  client: Client | null,
  clientName: string,
  now: string,
): Record<string, FactFinderAnswer> {
  const seed = hash(clientName.toLowerCase());
  const scheduleDocs = documents.length ? documents : [{ name: "Policy schedule.pdf", size_bytes: 0, pages: 6 }];
  const answers: Record<string, FactFinderAnswer> = {};
  for (const section of sections) {
    for (const question of section.questions) {
      const read = readSchedule(question.id, client, clientName, seed + question.id.length);
      if (!read) {
        answers[question.id] = { value: null, source: null, confidence: null, evidence: null, confirmed: false, updated_at: null };
        continue;
      }
      // Claims answers come from a claims document when there is one; everything else from the
      // policy schedule (or the first document that isn't about claims).
      const isClaimsDoc = (d: FactFinderDocument) => /claim|cce|loss/i.test(d.name);
      const claimsDoc = scheduleDocs.find(isClaimsDoc);
      const scheduleDoc =
        scheduleDocs.find((d) => /schedule|policy/i.test(d.name) && !isClaimsDoc(d)) ??
        scheduleDocs.find((d) => !isClaimsDoc(d)) ??
        scheduleDocs[0];
      const document = section.key === "claims" && claimsDoc ? claimsDoc : scheduleDoc;
      const page = isClaimsDoc(document) ? 1 : (PAGE[section.key] ?? 1);
      answers[question.id] = {
        value: read.value,
        source: "ai",
        confidence: read.confidence,
        evidence: { document_name: document.name, location: `Page ${page}`, quote: scheduleLine(question.id, read) },
        confirmed: false,
        updated_at: now,
      };
    }
  }
  return answers;
}

/** How each answer is printed on a policy schedule: the line the evidence quotes. */
const SCHEDULE_LABEL: Record<string, string> = {
  trading_address: "Address",
  postcode: "Postcode",
  trade: "Business description",
  legal_status: "Status",
  company_number: "Company no",
  website: "Website",
  contact_email: "Email",
  contact_phone: "Telephone",
  buildings_sum: "Buildings",
  contents_sum: "Contents",
  machinery_sum: "Machinery and plant",
  stock_sum: "Stock",
  construction: "Construction",
  fire_protection: "Fire protection",
  current_insurer: "Insurer",
  policy_number: "Policy number",
  covers_in_place: "Sections in force",
  pl_limit: "Public liability limit",
  el_limit: "Employers liability limit",
  excesses: "Excesses",
  vehicle_count: "Vehicles on cover",
  vehicle_types: "Vehicle types",
  driver_count: "Drivers",
  goods_carried: "Goods carried",
  git_limit: "Goods in transit limit",
};

const MONEY_IDS = new Set(["buildings_sum", "contents_sum", "machinery_sum", "stock_sum", "pl_limit", "el_limit", "git_limit"]);

function scheduleLine(id: string, read: Read): string {
  if (id === "established") return `Established: ${read.value.slice(0, 4)}`;
  if (id === "renewal_date") {
    const date = new Date(read.value);
    return `Renewal date: ${date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`;
  }
  if (id === "us_sales") return "Territorial limits: Great Britain, Northern Ireland, Channel Islands and Isle of Man";
  if (id === "claims_5yrs")
    return read.value === "no" ? "Claims: nil claims in the last five years" : "Claims: see the claims listing";
  const label = SCHEDULE_LABEL[id];
  if (!label) return read.quote ?? read.value;
  return `${label}: ${MONEY_IDS.has(id) ? money(Number(read.value)) : read.value}`;
}

export function pagesFor(name: string, size: number): number {
  return Math.max(1, Math.min(24, Math.round(size / 60_000) || 1 + (hash(name) % 8)));
}

/** Two starting fact finders: one being checked, one finalised. */
export function seedFactFinders(
  now: number,
  templates: FactFinderTemplate[],
  clients: Client[],
  createdBy: string,
): FactFinder[] {
  const at = (daysAgo: number) => new Date(now - daysAgo * 864e5).toISOString();
  const make = (clientName: string, template: FactFinderTemplate, docs: string[], daysAgo: number, finalised: boolean): FactFinder => {
    const client = clients.find((c) => c.client_name === clientName) ?? null;
    const documents = docs.map((name, i) => ({ name, size_bytes: 240_000 + i * 180_000, pages: 4 + i * 2 }));
    const answers = readDocuments(template.sections, documents, client, clientName, at(daysAgo));
    if (finalised) {
      // What the broker got from the client before finalising; optional gaps stay blank.
      const fromClient: Record<string, string> = {
        contact_name: "Office manager",
        security: "Monitored intruder alarm and CCTV",
        declined: "no",
        convictions: "no",
        bankruptcy: "no",
        hazardous: "no",
      };
      for (const [id, answer] of Object.entries(answers)) {
        answers[id] =
          answer.value === null && fromClient[id]
            ? { ...answer, value: fromClient[id], source: "broker", confirmed: true, updated_at: at(daysAgo - 1) }
            : { ...answer, confirmed: answer.value !== null };
      }
    }
    return {
      id: `f7e1f111-0000-4000-8000-${String(hash(clientName) % 1e12).padStart(12, "0")}`,
      client_id: client?.id ?? null,
      client_name: clientName,
      template_id: template.id,
      template_name: template.name,
      status: finalised ? "finalised" : "in_review",
      documents,
      sections: template.sections,
      answers,
      created_at: at(daysAgo),
      updated_at: at(finalised ? daysAgo - 1 : daysAgo),
      created_by: createdBy,
      finalised_at: finalised ? at(daysAgo - 1) : null,
      finalised_by: finalised ? createdBy : null,
    };
  };
  return [
    make("Apex Logistics UK Ltd", templates[1], ["Apex Logistics motor schedule 2025.pdf", "Apex Logistics claims experience.pdf"], 0.4, false),
    make("Cotswold Estates Portfolio", templates[0], ["Cotswold Estates policy schedule 2025.pdf"], 6, true),
  ];
}

// --- Reading a client's completed fact finder (Risk Scoring, 2026-11-12) -----------------------

/**
 * What a client usually writes on the questions schedules never cover. Varied by client so the demo
 * risk scores differ; `client` details (claims, US sales) win where Client Management holds them.
 */
function clientWrote(id: string, client: Client | null, seed: number): string | null {
  const risky = seed % 3 === 0;
  switch (id) {
    case "contact_name":
      return "Office manager";
    case "security":
      return risky ? "Intruder alarm (not monitored), CCTV" : "Monitored intruder alarm and CCTV";
    case "declined":
      return "no";
    case "convictions":
      return "no";
    case "bankruptcy":
      return "no";
    case "hazardous":
      return risky || client?.industry === "healthcare" ? "yes" : "no";
    case "claims_details":
      return client?.recent_claims_details ?? null;
    default:
      return null;
  }
}

/**
 * Reads the fact finder a client filled in and sent back: every question in `sections`, with the
 * page and line it was found on. A couple of questions are left blank, as clients often do.
 */
export function readCompletedFactFinder(
  sections: FactFinderTemplateSection[],
  documents: FactFinderDocument[],
  client: Client | null,
  clientName: string,
  now: string,
): Record<string, RiskScoreAnswer> {
  const seed = hash(clientName.toLowerCase());
  const document = documents[0] ?? { name: "Completed fact finder.pdf", size_bytes: 0, pages: 6 };
  const read = readDocuments(sections, [document], client, clientName, now);
  const answers: Record<string, RiskScoreAnswer> = {};
  const blanks = new Set(sections.flatMap((s) => s.questions).filter((q) => !q.required).map((q) => q.id).filter((_, i) => (seed + i) % 4 === 0));
  sections.forEach((section, sectionIndex) => {
    for (const question of section.questions) {
      const value = blanks.has(question.id) ? null : (read[question.id]?.value ?? clientWrote(question.id, client, seed + question.id.length));
      answers[question.id] = {
        value,
        source: value === null ? null : "document",
        evidence:
          value === null
            ? null
            : { document_name: document.name, location: `Page ${Math.min(document.pages || 1, sectionIndex + 1)}`, quote: `${question.label}: ${value}` },
        updated_at: value === null ? null : now,
      };
    }
  });
  return answers;
}

/** A fact finder's answers, as Risk Scoring holds them. */
export function answersFromFactFinder(factFinder: FactFinder): Record<string, RiskScoreAnswer> {
  const answers: Record<string, RiskScoreAnswer> = {};
  for (const [id, a] of Object.entries(factFinder.answers)) {
    answers[id] = { value: a.value, source: a.value === null ? null : "fact_finder", evidence: a.evidence, updated_at: a.updated_at };
  }
  return answers;
}
