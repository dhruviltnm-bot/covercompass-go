/**
 * The document library (2026-11-17), from the original Cover Compass's Document Management. It keeps
 * nothing of its own: every feature already records the names (and sometimes sizes) of the files
 * uploaded to it, so the library gathers those. The files themselves never leave the browser and
 * aren't kept, so they can't be downloaded again.
 */
import type { AppetiteDocumentType, LibraryDocument } from "@/api/types";
import type { Db } from "@/mock/db";
import { CATEGORY_LABEL } from "@/lib/presentationDocuments";
import { personName } from "@/mock/profiles";

/** A quote comparison file's kind, from its name. */
function comparisonKind(name: string): string {
  if (/wording/i.test(name)) return "Policy wording";
  if (/schedule/i.test(name)) return "Policy schedule";
  return "Insurer quote";
}

const GUIDE_KIND: Record<AppetiteDocumentType, string> = {
  appetite_guide: "Appetite guide",
  product_brochure: "Product brochure",
  terms_conditions: "Terms and conditions",
};

export function listDocuments(db: Db): LibraryDocument[] {
  const who = (by: string | null | undefined) => personName(db, by);
  const docs: LibraryDocument[] = [];

  for (const p of db.placements) {
    for (const insurer of p.insurers) {
      insurer.documents.forEach((name, i) =>
        docs.push({
          id: `placement:${p.id}:${insurer.id}:${i}`,
          name,
          kind: comparisonKind(name),
          feature: "quote_comparison",
          client_name: p.client_name,
          used_in: `Quote comparison ${p.reference}`,
          link: `/quote-comparison/${p.id}`,
          uploaded_by: who(p.audit[0]?.by),
          uploaded_at: p.created_at,
          size_bytes: null,
        }),
      );
    }
  }

  for (const f of db.factFinders) {
    f.documents.forEach((d, i) =>
      docs.push({
        id: `fact-finder:${f.id}:${i}`,
        name: d.name,
        kind: "Client document",
        feature: "fact_finder",
        client_name: f.client_name,
        used_in: `Fact finder (${f.template_name})`,
        link: `/fact-finder-autofill/${f.id}`,
        uploaded_by: who(f.created_by),
        uploaded_at: f.created_at,
        size_bytes: d.size_bytes,
      }),
    );
  }

  for (const t of db.templates) {
    docs.push({
      id: `template:${t.id}`,
      name: t.file_name,
      kind: "Fact finder template",
      feature: "template",
      client_name: null,
      used_in: `Template "${t.name}"`,
      link: "/settings",
      uploaded_by: who(t.uploaded_by),
      uploaded_at: t.uploaded_at,
      size_bytes: null,
    });
  }

  for (const r of db.riskScores) {
    if (r.source.kind !== "upload") continue;
    r.source.documents.forEach((d, i) =>
      docs.push({
        id: `risk-score:${r.id}:${i}`,
        name: d.name,
        kind: "Completed fact finder",
        feature: "risk_scoring",
        client_name: r.client_name,
        used_in: `Risk score (${r.template_name})`,
        link: `/risk-scoring/${r.id}`,
        uploaded_by: who(r.created_by),
        uploaded_at: r.created_at,
        size_bytes: d.size_bytes,
      }),
    );
  }

  for (const g of db.guides) {
    docs.push({
      id: `guide:${g.id}`,
      name: g.filename,
      kind: GUIDE_KIND[g.document_type] ?? "Appetite guide",
      feature: "appetite_guide",
      client_name: null,
      used_in: `${g.underwriter_name} appetite`,
      link: "/insurer-matching",
      uploaded_by: who(g.uploaded_by),
      uploaded_at: g.created_at,
      size_bytes: null,
    });
  }

  for (const a of db.attacks) {
    docs.push({
      id: `attack:${a.id}`,
      name: a.document_name,
      kind: "Incumbent policy",
      feature: "attack_intelligence",
      client_name: a.client_name,
      used_in: "Attack analysis",
      link: `/attack-intelligence/${a.id}`,
      uploaded_by: who(a.created_by),
      uploaded_at: a.created_at,
      size_bytes: null,
    });
  }

  for (const p of db.presentations)
    for (const d of p.documents)
      docs.push({
        id: `presentation:${p.id}:${d.id}`,
        name: d.name,
        kind: d.category === "other" ? "Client document" : CATEGORY_LABEL[d.category],
        feature: "presentation_builder",
        client_name: p.client_name,
        used_in: "Presentation",
        link: `/presentation-builder/${p.id}`,
        uploaded_by: who(d.added_by),
        uploaded_at: d.added_at,
        size_bytes: d.size_bytes,
      });

  for (const c of db.coverChecks)
    for (const d of c.documents)
      docs.push({
        id: `cover-check:${c.id}:${d.id}`,
        name: d.name,
        kind: "Policy schedule",
        feature: "cover_adequacy",
        client_name: c.client_name,
        used_in: "Cover check",
        link: `/cover-adequacy/${c.id}`,
        uploaded_by: who(c.created_by),
        uploaded_at: c.created_at,
        size_bytes: d.size_bytes,
      });

  return docs.sort((a, b) => new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime());
}
