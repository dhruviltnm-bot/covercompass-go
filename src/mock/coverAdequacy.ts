/**
 * Cover Adequacy Checker on the mock API (2026-11-25). Files never leave the browser, so what a
 * policy "says" is example data chosen from the file's name and marked `example`; the broker checks
 * and corrects it before anything is scored. The score itself is `lib/coverAdequacy.ts`. Pure.
 */
import type { Client, CoverCheck, CoverPolicy } from "@/api/types";
import { scoreCover } from "@/lib/coverAdequacy";

export const COVER_READ_MS = 4_000;
const DAY = 24 * 60 * 60 * 1000;

type Example = Pick<CoverPolicy, "cover" | "limit" | "extensions">;
const EXAMPLE: Record<string, Example> = {
  employers_liability: { cover: "employers_liability", limit: 10_000_000, extensions: ["Court attendance costs"] },
  public_liability: { cover: "public_liability", limit: 2_000_000, extensions: ["Products liability", "Indemnity to principals"] },
  property: { cover: "property", limit: 1_500_000, extensions: ["Accidental damage", "Theft"] },
  business_interruption: { cover: "business_interruption", limit: 500_000, extensions: ["Denial of access"] },
  cyber: { cover: "cyber", limit: 250_000, extensions: ["Incident response"] },
  management_liability: { cover: "management_liability", limit: 500_000, extensions: ["Employment practices"] },
  legal_expenses: { cover: "legal_expenses", limit: 100_000, extensions: ["Tax enquiries"] },
  professional_indemnity: { cover: "professional_indemnity", limit: 1_000_000, extensions: ["Loss of documents"] },
  motor: { cover: "motor", limit: null, extensions: ["Comprehensive"] },
  goods_in_transit: { cover: "goods_in_transit", limit: 50_000, extensions: ["Overnight parking"] },
};

/** Which covers a file holds, from its name. A combined policy holds several. */
const RULES: [RegExp, string[]][] = [
  [/combined|package/, ["property", "employers_liability", "public_liability"]],
  [/\bcyber\b/, ["cyber"]],
  [/management|directors|\bd ?& ?o\b/, ["management_liability"]],
  [/professional|indemnity|\bpi\b/, ["professional_indemnity"]],
  [/employers?|\bel\b/, ["employers_liability"]],
  [/public|\bpl\b|liability/, ["public_liability"]],
  [/interruption|\bbi\b/, ["business_interruption"]],
  [/transit|\bgit\b/, ["goods_in_transit"]],
  [/motor|fleet|vehicle/, ["motor"]],
  [/legal/, ["legal_expenses"]],
  [/property|building|contents/, ["property"]],
];

const INSURERS = ["Aviva", "AXA", "Allianz", "Zurich", "Hiscox", "RSA", "QBE", "Ecclesiastical"];

/** Example policies for one file. Nothing recognised gives one blank policy for the broker to fill in. */
export function readPolicies(documentId: string, name: string, now: number, id: () => string): CoverPolicy[] {
  const words = name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").toLowerCase();
  const keys = RULES.find(([pattern]) => pattern.test(words))?.[1] ?? [];
  const insurer = INSURERS.find((i) => words.includes(i.toLowerCase())) ?? "";
  const date = (days: number) => new Date(now + days * DAY).toISOString().slice(0, 10);
  const base = { document_id: documentId, document_name: name, insurer };
  if (!keys.length)
    return [{ ...base, id: id(), cover: null, limit: null, extensions: [], start_date: null, expiry_date: null, example: false }];
  return keys.map((k) => ({ ...base, ...EXAMPLE[k], id: id(), start_date: date(-200), expiry_date: date(165), example: true }));
}

/** Reads any documents not read yet, then hands over to the broker to check. */
export function finishReadingPolicies(check: CoverCheck, now: number, id: () => string): CoverCheck {
  const fresh = check.documents.filter((d) => !d.read).flatMap((d) => readPolicies(d.id, d.name, now, id));
  return {
    ...check,
    status: "review",
    documents: check.documents.map((d) => ({ ...d, read: true })),
    policies: [...check.policies, ...fresh],
    updated_at: new Date(now).toISOString(),
  };
}

/** Two examples for the demo brokerage: one scored, one waiting to be checked. All fictional. */
export function seedCoverChecks(clients: Client[], by: string, now: number): CoverCheck[] {
  const id = () => crypto.randomUUID();
  const at = (days: number) => new Date(now - days * DAY).toISOString();
  const make = (name: string, files: string[], daysAgo: number, scored: boolean): CoverCheck[] => {
    const client = clients.find((c) => c.client_name === name);
    if (!client) return [];
    const draft: CoverCheck = {
      id: id(),
      client_id: client.id,
      client_name: client.client_name,
      industry: client.industry,
      status: "reading",
      documents: files.map((f, i) => ({ id: id(), name: f, size_bytes: 180_000 + i * 41_000, read: false })),
      policies: [],
      result: null,
      reading_started_at: at(daysAgo),
      created_by: by,
      created_at: at(daysAgo),
      updated_at: at(daysAgo),
    };
    const read = finishReadingPolicies(draft, now - daysAgo * DAY, id);
    if (!scored) return [read];
    const policies = read.policies.map((p) => ({ ...p, example: false }));
    return [{ ...read, policies, status: "scored", result: scoreCover(policies, client.industry, at(daysAgo).slice(0, 10)) }];
  };
  return [
    ...make("Harbour View Hotels Group", ["RSA Commercial Combined Schedule.pdf", "Hiscox Management Liability.pdf", "Legal Expenses Certificate.pdf"], 1, true),
    ...make("Brightline Software Ltd", ["Hiscox Professional Indemnity.pdf", "Cyber Policy Schedule.pdf"], 2, false),
  ];
}
