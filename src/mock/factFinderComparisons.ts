/**
 * Fact Finder Checker (2026-11-20, project owner: "add Fact Finder Checker which is available in
 * live"). The live platform's Fact Finder comparison (demo guide §6e, ADR-0010), on the mock API:
 * the placement desk uploads a broker's fact finder and every question in it is compared with one
 * of the organisation's own fact finder templates (Settings), not a fixed question set. The live
 * API's shapes, statuses and counting rules are kept (`FactFinderComparison`, `…Row`, `summary`).
 *
 * Nothing is read from the file (it never leaves the browser): "reading" it picks questions from
 * the shared question library (`mock/factFinders.ts`), varied by the file name so the same file
 * always gives the same result. Some come back in another broker's wording, a few ask for
 * something different (a shorter time period, a lower threshold), a few are asked in another way,
 * and a few are new. Every wording here is a made-up example.
 *
 * Kept per organisation (`Db.factFinderComparisons`, filled in on first use, so no schema change),
 * like the desk's risk scores.
 */
import type {
  FactFinderCategory,
  FactFinderComparison,
  FactFinderComparisonCreateRequest,
  FactFinderComparisonDocument,
  FactFinderComparisonReport,
  FactFinderComparisonRow,
  FactFinderDifferenceType,
  FactFinderTemplate,
} from "@/api/types";
import { loadDb, loadRoot, saveDb, uuid, type Db } from "@/mock/db";
import { BANK, SECTION_LABELS, type BankQuestion } from "@/mock/factFinders";
import { personNameAnywhere } from "@/mock/profiles";
import { firmOfPerson } from "@/mock/activityHistory";

type User = { id: string };
type Handler = (match: string[], request: { body: unknown; path: string }, user: User) => unknown;
type Route = (method: string, pattern: string, handler: Handler) => void;
type Fail = (status: number, detail: string, errorCode?: string) => never;

/** How long a comparison takes (live: 1–3 minutes). */
const COMPARE_MS = 6_000;

type AnswerFormat = NonNullable<FactFinderComparisonRow["theirs"]>["answer_format"];
type TheirQuestion = NonNullable<FactFinderComparisonRow["theirs"]>;

/** A comparison as stored: the live record, plus its Fact Finder and the latest run's rows. */
export interface StoredComparison extends FactFinderComparison {
  document: FactFinderComparisonDocument | null;
  rows: FactFinderComparisonRow[];
  /** The template the latest completed run was checked against, as it was then. */
  question_set: { id: string; name: string; version: string } | null;
}

function comparisonsOf(db: Db): StoredComparison[] {
  const withComparisons = db as Db & { factFinderComparisons?: StoredComparison[] };
  withComparisons.factFinderComparisons ??= [];
  return withComparisons.factFinderComparisons;
}

// --- Reading the uploaded fact finder ------------------------------------------------------------

function hash(text: string): number {
  return [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 11);
}

const FORMAT: Record<BankQuestion["type"], AnswerFormat> = {
  text: "text",
  long_text: "text",
  number: "number",
  currency: "number",
  date: "date",
  yes_no: "yes_no",
};

/**
 * How another broker's form may ask one of the library's questions differently. `different`: it
 * asks for something else (live's Different); otherwise it asks for the same thing in another way
 * (Matched, with the tags under "How it's asked").
 */
interface Variant {
  wording: string;
  category: "matched" | "different";
  types: FactFinderDifferenceType[];
  note: string;
  format?: AnswerFormat;
  options?: string[];
}

const VARIANTS: Record<string, Variant> = {
  claims_5yrs: {
    wording: "Have you had any claims or losses in the last 3 years?",
    category: "different",
    types: ["time_period"],
    note: "Asks about the last 3 years of claims, not 5.",
    format: "yes_no",
  },
  turnover: {
    wording: "Turnover for the last financial year (£)",
    category: "different",
    types: ["time_period"],
    note: "Asks for last year's turnover, not the coming year's estimate.",
  },
  pl_limit: {
    wording: "Do you need a public liability limit of at least £5,000,000?",
    category: "different",
    types: ["threshold", "answer_format"],
    note: "Asks whether the limit is at least £5m, not for the limit itself.",
    format: "yes_no",
  },
  young_drivers: {
    wording: "Are any of your drivers under 21?",
    category: "different",
    types: ["threshold"],
    note: "Asks about drivers under 21, not under 25.",
    format: "yes_no",
  },
  covers_in_place: {
    wording: "Which covers would you like quoted?",
    category: "different",
    types: ["scope"],
    note: "Asks for the covers wanted, not the covers already in place.",
  },
  employees: {
    wording: "Number of employees",
    category: "matched",
    types: ["answer_format"],
    note: "Asks for a range rather than the exact number.",
    format: "choice",
    options: ["1–10", "11–50", "51–250", "Over 250"],
  },
  security: {
    wording: "Is there an intruder alarm at the premises?",
    category: "matched",
    types: ["detail_level", "answer_format"],
    note: "Asks only whether there's an alarm, not for the security in place.",
    format: "yes_no",
  },
  claims_details: {
    wording: "Give the date and amount of each claim",
    category: "matched",
    types: ["detail_level"],
    note: "Leaves out the cause of each claim.",
    format: "table",
  },
};

/** Questions other brokers' forms ask that the library doesn't (every one a made-up example). */
const NEW_QUESTIONS: { section: string; wording: string; format: AnswerFormat }[] = [
  { section: "business", wording: "How many sites do you operate from?", format: "number" },
  { section: "business", wording: "Do you hold ISO 9001 or another quality accreditation?", format: "yes_no" },
  { section: "financials", wording: "What percentage of your work is subcontracted?", format: "number" },
  { section: "premises", wording: "Is any work carried out at height above 10 metres?", format: "yes_no" },
  { section: "insurance", wording: "Business interruption indemnity period required (months)", format: "choice" },
  { section: "declarations", wording: "Do you have a written health and safety policy?", format: "yes_no" },
  { section: "insurance", wording: "Do you hold a cyber insurance policy?", format: "yes_no" },
];

/** One question as the uploaded form asks it, with the library question it stands for. */
interface ReadQuestion {
  /** Library ids it asks for (more than one for a combined question); empty for a new one. */
  bankIds: string[];
  theirs: TheirQuestion;
  variant: Variant | null;
  /** Asks for several of our questions in one (live's "split or combined"). */
  combined: boolean;
}

/** The questions found in the uploaded fact finder, in its own order. */
function readUploadedFactFinder(fileName: string): {
  questions: ReadQuestion[];
  unverified: FactFinderComparison["unverified_questions"];
} {
  const seed = hash(fileName.toLowerCase());
  const motor = /fleet|motor|haul|vehicle|transport|lorry|van/i.test(fileName) || seed % 3 === 0;
  const combineContacts = seed % 2 === 0;
  const useAlt = seed % 4 < 2;
  const variantKeys = Object.keys(VARIANTS).filter((_, k) => (seed + k * 7) % 3 !== 0);
  const newOnes = NEW_QUESTIONS.filter((_, k) => (seed + k * 5) % 3 !== 1).slice(0, 5);

  const sectionKeys = Object.keys(SECTION_LABELS).filter((key) => key !== "motor" || motor);
  const questions: ReadQuestion[] = [];
  let page = 1;
  sectionKeys.forEach((sectionKey, sectionIndex) => {
    const sectionLabel = SECTION_LABELS[sectionKey];
    let number = 0;
    const ref = () => `${sectionIndex + 1}.${++number}`;
    const push = (read: Omit<ReadQuestion, "theirs"> & { wording: string; format: AnswerFormat; options?: string[] }) => {
      questions.push({
        bankIds: read.bankIds,
        variant: read.variant,
        combined: read.combined,
        theirs: {
          id: uuid(),
          ref: ref(),
          section: sectionLabel,
          wording: read.wording,
          answer_format: read.format,
          options: read.options ?? [],
          page,
        },
      });
    };
    let contactsAsked = false;
    for (const q of BANK.filter((x) => x.section === sectionKey)) {
      // Each form leaves out a few of the questions a fact finder might ask.
      if (!q.required && (seed + q.id.length * 3) % 4 === 0) continue;
      if ((seed + q.id.length) % 13 === 0) continue;
      if (combineContacts && q.id.startsWith("contact_")) {
        if (contactsAsked) continue;
        contactsAsked = true;
        push({
          bankIds: BANK.filter((x) => x.id.startsWith("contact_")).map((x) => x.id),
          variant: null,
          combined: true,
          wording: "Main contact's name, email address and phone number",
          format: "text",
        });
        continue;
      }
      const variant = variantKeys.includes(q.id) ? VARIANTS[q.id] : null;
      push({
        bankIds: [q.id],
        variant,
        combined: false,
        wording: variant?.wording ?? (useAlt && q.alt ? q.alt : q.label),
        format: variant?.format ?? FORMAT[q.type],
        options: variant?.options,
      });
    }
    for (const extra of newOnes.filter((x) => x.section === sectionKey)) {
      push({
        bankIds: [],
        variant: null,
        combined: false,
        wording: extra.wording,
        format: extra.format,
        options: extra.format === "choice" ? ["6", "12", "18", "24", "36"] : undefined,
      });
    }
    if (sectionIndex % 2 === 1) page += 1;
  });

  const unverified =
    seed % 3 === 0
      ? [
          {
            wording: "Details of any planned changes to the business in the next 12 months",
            ref: null,
            section: "Business details",
            page: 1,
          },
        ]
      : [];
  return { questions, unverified };
}

// --- Comparing --------------------------------------------------------------------------------------

const BEST: FactFinderCategory[] = ["matched", "different", "missing", "new"];
const better = (a: FactFinderCategory | undefined, b: FactFinderCategory) =>
  a === undefined || BEST.indexOf(b) < BEST.indexOf(a) ? b : a;

/**
 * Every question in the template beside the uploaded form's: the template's questions in template
 * order (each with what pairs with it, or a Missing row), then the uploaded form's new questions in
 * its own order, as the live report orders them.
 */
function compare(template: FactFinderTemplate, fileName: string) {
  const { questions, unverified } = readUploadedFactFinder(fileName);
  const seed = hash(fileName.toLowerCase());
  const rows: FactFinderComparisonRow[] = [];
  const oursBest = new Map<string, FactFinderCategory>();
  const theirsBest = new Map<string, FactFinderCategory>();
  let code = 0;

  for (const section of template.sections) {
    for (const ours of section.questions) {
      code += 1;
      const oursSide = {
        code: String(code),
        section: section.key,
        section_label: section.label,
        wording: ours.label,
        answer_type: ours.type,
      };
      const pairs = questions.filter((q) => q.bankIds.includes(ours.id));
      if (pairs.length === 0) {
        rows.push(row("missing", oursSide, null));
        oursBest.set(ours.id, better(oursBest.get(ours.id), "missing"));
        continue;
      }
      for (const pair of pairs) {
        const category = pair.variant?.category ?? "matched";
        const exact = !pair.variant && !pair.combined && pair.theirs.wording === ours.label;
        const confidence = exact ? 1 : (seed + code) % 9 === 0 ? 0.64 : 0.86 + ((seed + code) % 12) / 100;
        const types: FactFinderDifferenceType[] = pair.combined ? ["split_or_combined"] : (pair.variant?.types ?? []);
        const note = pair.combined
          ? "One question asks for all of the main contact's details."
          : (pair.variant?.note ?? null);
        rows.push({
          ...row(category, oursSide, pair.theirs),
          difference_types: types,
          difference_note: note,
          confidence,
          low_confidence: confidence < 0.7,
          match_method: exact ? "exact_text" : "ai",
        });
        oursBest.set(ours.id, better(oursBest.get(ours.id), category));
        theirsBest.set(pair.theirs.id, better(theirsBest.get(pair.theirs.id), category));
      }
    }
  }

  const ourIds = new Set(template.sections.flatMap((s) => s.questions.map((q) => q.id)));
  for (const q of questions) {
    // New: asks for nothing in the template (a library question the template doesn't ask, too).
    if (q.bankIds.some((id) => ourIds.has(id))) continue;
    rows.push({ ...row("new", null, q.theirs), confidence: 0.9, match_method: "ai" });
    theirsBest.set(q.theirs.id, "new");
  }

  const tally = (values: Iterable<FactFinderCategory>) => {
    const counts: Record<string, number> = { matched: 0, different: 0, new: 0, missing: 0, total: 0 };
    for (const v of values) {
      counts[v] += 1;
      counts.total += 1;
    }
    return counts;
  };
  const rowCounts: Record<string, number> = { all: rows.length, matched: 0, different: 0, new: 0, missing: 0 };
  for (const r of rows) rowCounts[r.category] += 1;
  const ours = tally(oursBest.values());
  delete ours.new;
  const theirs = tally(theirsBest.values());
  delete theirs.missing;

  return { rows, unverified, summary: { rows: rowCounts, ours, theirs } };
}

function row(
  category: FactFinderCategory,
  ours: FactFinderComparisonRow["ours"],
  theirs: FactFinderComparisonRow["theirs"],
): FactFinderComparisonRow {
  return {
    id: uuid(),
    category,
    ours,
    theirs,
    difference_types: [],
    difference_note: null,
    confidence: null,
    low_confidence: false,
    match_method: null,
  };
}

// --- Routes -----------------------------------------------------------------------------------------

const ACCEPTED = /\.(pdf|docx|xlsx|csv)$/i;
const OLD_OFFICE = /\.(doc|xls)$/i;

/** A finished run is settled when it's read, as the desk's analyses are. */
function settle(c: StoredComparison): void {
  if (c.status !== "processing" || !c.last_run_at) return;
  if (Date.now() - new Date(c.last_run_at).getTime() < COMPARE_MS) return;
  const template = loadDb().templates.find((t) => t.id === c.template_id);
  const now = new Date().toISOString();
  c.updated_at = now;
  if (!template || !c.document) {
    c.status = "failed";
    c.last_error = !template
      ? "The template it's checked against has been deleted. Choose another template and run it again."
      : "Upload the Fact Finder, then run it again.";
    saveDb();
    return;
  }
  const result = compare(template, c.document.original_filename);
  c.rows = result.rows;
  c.summary = result.summary;
  c.unverified_questions = result.unverified;
  c.question_set = { id: template.id, name: template.name, version: "" };
  c.template_name = template.name;
  c.run_number += 1;
  c.status = "completed";
  c.last_error = null;
  c.completed_at = now;
  saveDb();
}

/** The record without its stored rows and file, as the live API returns it. */
function publicView(c: StoredComparison): FactFinderComparison {
  const { document: _document, rows: _rows, question_set: _set, ...comparison } = c;
  return comparison;
}

export function registerFactFinderComparisonRoutes(route: Route, fail: Fail, ID: string) {
  const BASE = "/fact-finder-comparisons";
  const find = (id: string): StoredComparison => {
    const c = comparisonsOf(loadDb()).find((x) => x.id === id);
    if (!c) fail(404, "Comparison not found.");
    settle(c);
    return c;
  };

  route("GET", BASE, () => {
    const list = comparisonsOf(loadDb());
    list.forEach(settle);
    const items = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(publicView);
    return { items, total: items.length, page: 1, page_size: Math.max(100, items.length) };
  });

  route("POST", BASE, (_m, { body }, user) => {
    const request = (body ?? {}) as FactFinderComparisonCreateRequest;
    const name = request.insured_company_name?.trim();
    if (!name) fail(422, "Give the comparison a name.");
    const db = loadDb();
    const template = request.template_id
      ? db.templates.find((t) => t.id === request.template_id)
      : (db.templates.find((t) => t.is_default) ?? db.templates[0]);
    if (!template)
      fail(422, request.template_id ? "That template no longer exists." : "Add a fact finder template in Settings first.");
    const root = loadRoot();
    const brokerId = request.broker_contact_id ?? null;
    const brokerName = brokerId ? personNameAnywhere(Object.values(root.workspaces), brokerId) : null;
    const now = new Date().toISOString();
    const comparison: StoredComparison = {
      id: uuid(),
      company_id: "",
      broker_contact_id: brokerId,
      broker_contact: brokerId
        ? { id: brokerId, contact_name: brokerName ?? "Broker", company_name: firmOfPerson(root, brokerId)?.name || null }
        : null,
      insured_company_name: name.slice(0, 255),
      insured_company_number: request.insured_company_number?.trim() || null,
      notes: request.notes?.trim() || null,
      status: "draft",
      last_error: null,
      run_number: 0,
      summary: null,
      unverified_questions: [],
      model_id: null,
      created_by: user.id,
      created_at: now,
      updated_at: now,
      last_run_at: null,
      completed_at: null,
      template_id: template.id,
      template_name: template.name,
      document: null,
      rows: [],
      question_set: null,
    };
    comparisonsOf(db).push(comparison);
    saveDb();
    return publicView(comparison);
  });

  route("GET", `${BASE}/${ID}`, ([id]) => publicView(find(id)));

  route("DELETE", `${BASE}/${ID}`, ([id]) => {
    const c = find(id);
    if (c.status === "processing") fail(409, "Wait for the comparison to finish before deleting it.");
    const db = loadDb();
    const list = comparisonsOf(db);
    list.splice(list.indexOf(c), 1);
    saveDb();
    return undefined;
  });

  route("GET", `${BASE}/${ID}/documents`, ([id]) => {
    const c = find(id);
    return c.document ? [c.document] : [];
  });

  route("POST", `${BASE}/${ID}/documents`, ([id], { body }, user) => {
    const c = find(id);
    if (c.status === "processing") fail(409, "You can replace the file once the comparison finishes.");
    const documents = ((body ?? {}) as { documents?: { filename: string; content_type: string; size_bytes: number; role: string }[] }).documents ?? [];
    const list = documents.filter((d) => d.role === "question_list");
    if (list.length !== 1) fail(400, "Upload one Fact Finder at a time.");
    const file = list[0];
    if (OLD_OFFICE.test(file.filename))
      fail(400, "This is an older Word or Excel file. Open it and save it as .docx or .xlsx, then upload it again.");
    if (!ACCEPTED.test(file.filename)) fail(400, "Upload the Fact Finder as a PDF, Word .docx, Excel .xlsx or CSV file.");
    const now = new Date().toISOString();
    c.document = {
      id: uuid(),
      comparison_id: c.id,
      role: "question_list",
      original_filename: file.filename,
      content_type: file.content_type,
      size_bytes: file.size_bytes,
      uploaded_by: user.id,
      uploaded_at: now,
      // Files never leave the browser in the demo, so there's nothing to download.
      download_url: null,
      download_url_expires_at: null,
    };
    c.updated_at = now;
    saveDb();
    return { uploads: [{ document: c.document, upload_url: `mock://upload/${c.document.id}`, upload_fields: {} }] };
  });

  route("POST", `${BASE}/${ID}/run`, ([id], { body }) => {
    const c = find(id);
    if (c.status === "processing") fail(409, "This comparison is already running.");
    if (!c.document) fail(400, "Upload the Fact Finder first.");
    const templateId = (body as { template_id?: string } | null)?.template_id;
    const db = loadDb();
    if (templateId) {
      const template = db.templates.find((t) => t.id === templateId);
      if (!template) fail(422, "That template no longer exists.");
      c.template_id = template.id;
      c.template_name = template.name;
    } else if (!db.templates.some((t) => t.id === c.template_id)) {
      fail(422, "The template it was checked against has been deleted. Choose another one.");
    }
    const now = new Date().toISOString();
    c.status = "processing";
    c.last_error = null;
    c.last_run_at = now;
    c.updated_at = now;
    saveDb();
    return publicView(c);
  });

  route("GET", `${BASE}/${ID}/report`, ([id], request) => {
    const c = find(id);
    const category = new URLSearchParams(request.path.split("?")[1] ?? "").get("category") ?? "all";
    const report: FactFinderComparisonReport = {
      comparison: publicView(c),
      question_set: c.question_set,
      category: category as FactFinderComparisonReport["category"],
      summary: c.summary,
      rows: category === "all" ? c.rows : c.rows.filter((r) => r.category === category),
    };
    return report;
  });
}
