/**
 * Risk Scoring demo records (2026-11-12): a client's completed fact finder scored against one of the
 * broker's templates. All clients fictional; all points the made-up examples in `scoring.ts`.
 */
import type { Client, FactFinder, FactFinderDocument, FactFinderTemplate, RiskScoreAnswer, RiskScoreRecord } from "@/api/types";
import { scoreAnswers } from "@/lib/templateScoring";
import { DEFAULT_BANDS } from "@/mock/scoring";
import { answersFromFactFinder, readCompletedFactFinder } from "@/mock/factFinders";

/** Recomputes a record's result from its answers (null while still being read). */
export function rescore(record: RiskScoreRecord): RiskScoreRecord {
  record.result = record.status === "reading" ? null : scoreAnswers(record.sections, record.score_bands, record.answers);
  return record;
}

export function newRiskScore(args: {
  id: string;
  client: Client | null;
  /** The name to show when there's no client record (a placement desk submission's insured). */
  clientName?: string;
  submissionId?: string | null;
  template: FactFinderTemplate;
  factFinder: FactFinder | null;
  documents: FactFinderDocument[];
  createdBy: string;
  now: string;
  /** Uploads are read first; a fact finder from Fact Finder Autofill scores straight away. */
  reading: boolean;
}): RiskScoreRecord {
  const { id, client, template, factFinder, documents, createdBy, now, reading } = args;
  const answers: Record<string, RiskScoreAnswer> = factFinder ? answersFromFactFinder(factFinder) : {};
  return rescore({
    id,
    submission_id: args.submissionId ?? null,
    client_id: client?.id ?? null,
    client_name: client?.client_name ?? args.clientName ?? "Unnamed client",
    template_id: template.id,
    template_name: template.name,
    source: {
      kind: factFinder ? "fact_finder" : "upload",
      fact_finder_id: factFinder?.id ?? null,
      documents: factFinder ? factFinder.documents : documents,
    },
    status: reading ? "reading" : "scored",
    sections: template.sections,
    score_bands: template.score_bands ?? DEFAULT_BANDS,
    answers,
    result: null,
    created_at: now,
    updated_at: now,
    created_by: createdBy,
    approved_at: null,
    approved_by: null,
  });
}

/** Finishes reading an uploaded fact finder. */
export function finishReading(record: RiskScoreRecord, client: Client | null, now: string): RiskScoreRecord {
  const read = readCompletedFactFinder(record.sections, record.source.documents, client, record.client_name, now);
  // Anything the broker typed while it was being read is kept.
  for (const [id, answer] of Object.entries(record.answers)) if (answer.source === "broker") read[id] = answer;
  record.answers = read;
  record.status = "scored";
  record.updated_at = now;
  return rescore(record);
}

const DAY = 24 * 60 * 60 * 1000;

export function seedRiskScores(
  now: number,
  clients: Client[],
  templates: FactFinderTemplate[],
  factFinders: FactFinder[],
  people: Record<"roger" | "james" | "daniel", { id: string; name: string }>,
): RiskScoreRecord[] {
  const at = (daysAgo: number) => new Date(now - daysAgo * DAY).toISOString();
  const [commercial, fleet] = templates;
  const records: RiskScoreRecord[] = [];
  const add = (
    n: number,
    clientName: string,
    template: FactFinderTemplate,
    from: { factFinder: FactFinder } | { file: string },
    daysAgo: number,
    by: { id: string; name: string },
    approved = false,
  ) => {
    const client = clients.find((c) => c.client_name === clientName);
    if (!client) return;
    const created = at(daysAgo);
    const factFinder = "factFinder" in from ? from.factFinder : null;
    const documents = "file" in from ? [{ name: from.file, size_bytes: 310_000 + n * 40_000, pages: 6 }] : [];
    let record = newRiskScore({
      id: `r15c0000-0000-4000-8000-${String(n).padStart(12, "0")}`,
      client,
      template,
      factFinder,
      documents,
      createdBy: by.id,
      now: created,
      reading: !factFinder,
    });
    if (!factFinder) record = finishReading(record, client, created);
    if (approved) {
      record.status = "approved";
      record.approved_at = at(daysAgo - 0.5);
      record.approved_by = by.name;
      record.updated_at = record.approved_at;
    }
    records.push(record);
  };

  const apex = factFinders.find((f) => f.client_name === "Apex Logistics UK Ltd");
  const cotswold = factFinders.find((f) => f.client_name === "Cotswold Estates Portfolio");
  add(1, "Northgate Freight Services Ltd", fleet, { file: "Northgate Freight completed fact finder.pdf" }, 8, people.roger, true);
  add(2, "Oakfield Care Homes", commercial, { file: "Oakfield Care Homes fact finder - signed.pdf" }, 5, people.james, true);
  if (cotswold) add(3, cotswold.client_name, commercial, { factFinder: cotswold }, 3, people.roger);
  add(4, "Harbour View Hotels Group", commercial, { file: "Harbour View Hotels returned fact finder.docx" }, 1.5, people.daniel);
  if (apex) add(5, apex.client_name, fleet, { factFinder: apex }, 0.3, people.roger);
  return records;
}
