/**
 * Short Report support for `report.sections[]` (Markdown) — the `compliance_assessment` section
 * re-renders the exact same fact-finder checklist and risk-findings data already covered by
 * `StructuredSummarySections` (§ its own doc comment), but as Markdown prose instead of a
 * structured object, using the same status vocabulary: a `| Status | Item | Notes |` table with
 * `✅ Complete`/`❌ Missing` cells, and a "risk findings" heading followed by a bullet list where
 * each item leads with a `✅`/`⚠`/`🔴` emoji. Confirmed against a real report's raw section
 * content (not just the rendered PDF, which had already lost the underlying syntax to CSS
 * uppercasing/table styling) before writing this.
 *
 * This condenses that duplicated prose the same way the structured cards were condensed: drop
 * rows/bullets already marked ✅/complete, keep everything else, note how many were hidden. It's
 * line-based pattern matching, not a full Markdown parser — deliberately scoped to these two
 * shapes so it's a safe no-op on any section that doesn't contain them (never rewrites content it
 * doesn't recognise).
 */
export function condenseShortReportMarkdown(content: string): string {
  const lines = content.split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // A checklist-style table: "| Status | Item | Notes |" header, `✅ Complete`/`❌ Missing` rows.
    // The header/separator/rows must stay contiguous for Markdown to still parse it as a table —
    // so the hidden-count note (if any) has to go *before* the header, never spliced in after it.
    if (/^\|\s*status\s*\|/i.test(trimmed)) {
      const headerLine = line;
      i++;
      let sepLine: string | null = null;
      if (i < lines.length && /^\|?\s*:?-{2,}/.test(lines[i].trim())) {
        sepLine = lines[i];
        i++;
      }
      const rows: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(lines[i]);
        i++;
      }
      const kept = rows.filter((row) => !(row.split("|")[1] ?? "").includes("✅"));
      const hiddenCount = rows.length - kept.length;
      if (kept.length > 0) {
        if (hiddenCount > 0) {
          out.push(
            `*${hiddenCount} complete item${hiddenCount === 1 ? "" : "s"} not shown — see the Full Report for the complete checklist.*`,
            "",
          );
        }
        out.push(headerLine);
        if (sepLine) out.push(sepLine);
        out.push(...kept);
      } else if (rows.length > 0) {
        out.push(`**All ${rows.length} item${rows.length === 1 ? "" : "s"} complete — nothing outstanding.**`);
      }
      continue;
    }

    // A "risk findings" heading followed by a bullet list where each bullet leads with a status
    // emoji (✅/⚠/🔴/…), one blank-line-delimited block per finding.
    if (/^#{1,6}\s*.*risk findings\s*$/i.test(trimmed)) {
      out.push(line);
      i++;
      while (i < lines.length && lines[i].trim() === "") {
        out.push(lines[i]);
        i++;
      }
      const blocks: string[][] = [];
      let current: string[] = [];
      while (i < lines.length && !/^#{1,6}\s/.test(lines[i])) {
        if (lines[i].trim() === "") {
          if (current.length > 0) {
            blocks.push(current);
            current = [];
          }
        } else {
          current.push(lines[i]);
        }
        i++;
      }
      if (current.length > 0) blocks.push(current);

      const keptBlocks = blocks.filter((block) => !/^-\s*✅/.test(block[0]));
      const hiddenCount = blocks.length - keptBlocks.length;
      if (keptBlocks.length > 0) {
        if (hiddenCount > 0) {
          out.push(
            `*${hiddenCount} satisfactory finding${hiddenCount === 1 ? "" : "s"} not shown — see the Full Report for the complete list.*`,
            "",
          );
        }
        for (const block of keptBlocks) {
          out.push(...block, "");
        }
      } else if (blocks.length > 0) {
        out.push(`**No findings require attention — all ${blocks.length} finding${blocks.length === 1 ? "" : "s"} passed.**`, "");
      }
      continue;
    }

    out.push(line);
    i++;
  }

  return out.join("\n");
}
