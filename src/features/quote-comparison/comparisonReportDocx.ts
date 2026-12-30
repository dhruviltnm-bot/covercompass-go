import type { Placement } from "@/api/types";
import { formatDate } from "@/lib/utils";
import { SEVERITY_LABEL, STAGES, countBy, errorCheck, insurerNames, keyDifferences } from "@/features/quote-comparison/placementModel";
import { ERROR_PROMPTS } from "@/lib/errorChecker";
import { formatDateTime } from "@/lib/utils";

const NAVY = "0F172A";
const GREY = "64748B";
const RED = "B91C1C";
const AMBER = "92400E";
const BORDER = "CBD5E1";
const SHADE = "F1F5F9";
const FONT = "Calibri";

/**
 * The comparison report (2026-11-11): the important differences first, then the full detail by
 * stage, so the team reads what matters and can still look further. Built in the browser with
 * `docx`, imported only when asked for.
 */
export async function downloadComparisonReport(placement: Placement): Promise<void> {
  const { BorderStyle, Document, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } = await import("docx");

  const text = (value: string, options: { bold?: boolean; color?: string; size?: number; italics?: boolean } = {}) =>
    new TextRun({ text: value, font: FONT, ...options });
  const border = { style: BorderStyle.SINGLE, size: 4, color: BORDER };
  const borders = { top: border, bottom: border, left: border, right: border };
  const margins = { top: 70, bottom: 70, left: 110, right: 110 };
  const cell = (value: string, options: { bold?: boolean; shade?: boolean; color?: string } = {}) =>
    new TableCell({
      borders,
      margins,
      shading: options.shade ? { type: ShadingType.CLEAR, color: "auto", fill: SHADE } : undefined,
      children: [new Paragraph({ children: [text(value, { bold: options.bold, size: 18, color: options.color })] })],
    });
  const heading = (value: string, size = 28) =>
    new Paragraph({ spacing: { before: 320, after: 120 }, children: [text(value, { bold: true, color: NAVY, size })] });

  const insurers = placement.insurers;
  const key = keyDifferences(placement);
  const counts = countBy(placement);

  const check = errorCheck(placement);
  const CHECK_TEXT = { pass: "Matches", check: "Check", fail: "Doesn't match", not_covered: "Not in the quotes" } as const;
  const errorCheckerBlocks = [
    heading("Error Checker"),
    new Paragraph({
      spacing: { after: 100 },
      children: [
        text(check.allMatch ? "All quotes match." : `The quotes don't all match: ${check.failed} check${check.failed === 1 ? "" : "s"} failed, ${check.toCheck} to check.`, {
          bold: true,
          color: check.allMatch ? "065F46" : check.failed ? RED : AMBER,
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ children: [cell("Check", { bold: true, shade: true }), cell("Result", { bold: true, shade: true }), cell("Detail", { bold: true, shade: true })] }),
        ...check.checks.map(
          (c) =>
            new TableRow({
              children: [
                cell(c.label, { bold: true }),
                cell(CHECK_TEXT[c.status], { color: c.status === "fail" ? RED : c.status === "check" ? AMBER : undefined }),
                cell(c.issues.map((i) => i.finding).join(" ") || (c.status === "pass" ? "Matches on every quote." : "Not shown on the quotes.")),
              ],
            }),
        ),
      ],
    }),
    new Paragraph({ spacing: { before: 160, after: 60 }, children: [text("Broker prompts", { bold: true, size: 20 })] }),
    ...ERROR_PROMPTS.map((prompt) => {
      const record = placement.prompts_confirmed[prompt.id];
      return new Paragraph({
        spacing: { after: 40 },
        children: [
          text(record ? "☑ " : "☐ ", { size: 20 }),
          text(prompt.text, { size: 20 }),
          text(record ? `  Confirmed by ${record.by}, ${formatDateTime(record.at)}` : "  Not confirmed", { size: 18, color: record ? GREY : RED }),
        ],
      });
    }),
  ];

  const auditBlocks = [
    heading("Audit record"),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ children: [cell("When", { bold: true, shade: true }), cell("Who", { bold: true, shade: true }), cell("What", { bold: true, shade: true })] }),
        ...placement.audit.map(
          (entry) => new TableRow({ children: [cell(formatDateTime(entry.at)), cell(entry.by), cell(entry.detail ? `${entry.action}: ${entry.detail}` : entry.action)] }),
        ),
      ],
    }),
  ];

  const keyBlocks = key.flatMap((row) => {
    const stage = STAGES.find((s) => s.key === row.stage);
    return [
      new Paragraph({
        spacing: { before: 200, after: 40 },
        children: [
          text(`${SEVERITY_LABEL[row.severity].toUpperCase()}  `, { bold: true, size: 16, color: row.severity === "high" ? RED : AMBER }),
          text(`Stage ${stage?.number} · ${row.area}`, { size: 16, color: GREY }),
        ],
      }),
      new Paragraph({ spacing: { after: 40 }, children: [text(row.item, { bold: true })] }),
      new Paragraph({ spacing: { after: 60 }, children: [text(row.finding, { size: 20 })] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ children: insurers.map((i) => cell(i.name, { bold: true, shade: true })) }),
          new TableRow({ children: insurers.map((i) => cell(row.values[i.id] ?? "Not stated")) }),
        ],
      }),
      ...(row.suggestion ? [new Paragraph({ spacing: { before: 60 }, children: [text(`Suggestion: ${row.suggestion}`, { italics: true, size: 18 })] })] : []),
    ];
  });

  const detailBlocks = STAGES.flatMap((stage) => {
    const rows = placement.rows.filter((r) => r.stage === stage.key);
    if (!rows.length) return [];
    return [
      heading(`Stage ${stage.number}: ${stage.label}`, 24),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ children: [cell("Item", { bold: true, shade: true }), ...insurers.map((i) => cell(i.name, { bold: true, shade: true })), cell("Finding", { bold: true, shade: true })] }),
          ...rows.map(
            (row) =>
              new TableRow({
                children: [
                  cell(`${row.area}: ${row.item}`, { bold: true }),
                  ...insurers.map((i) => cell(row.values[i.id] ?? "Not stated")),
                  cell(`${SEVERITY_LABEL[row.severity]}. ${row.finding}`, { color: row.severity === "high" ? RED : row.severity === "medium" ? AMBER : undefined }),
                ],
              }),
          ),
        ],
      }),
    ];
  });

  const document = new Document({
    creator: "Cover Compass Go",
    title: `Quote comparison - ${placement.client_name}`,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [
      {
        children: [
          new Paragraph({ spacing: { after: 80 }, children: [text("QUOTE COMPARISON REPORT", { bold: true, color: GREY, size: 18 })] }),
          new Paragraph({ spacing: { after: 120 }, children: [text(placement.client_name, { bold: true, color: NAVY, size: 40 })] }),
          new Paragraph({
            spacing: { after: 60 },
            children: [text(`${placement.class_of_business} · ${insurerNames(placement)} · renews ${formatDate(placement.renewal_date)}`, { color: GREY, size: 20 })],
          }),
          new Paragraph({
            spacing: { after: 60 },
            children: [
              text(
                placement.signed_off_at
                  ? `Signed off by ${placement.signed_off_by} on ${formatDate(placement.signed_off_at)}`
                  : `Draft, ${formatDate(new Date().toISOString())}`,
                { color: GREY, size: 20 },
              ),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [cell("Insurer", { bold: true, shade: true }), cell("Premium", { bold: true, shade: true }), cell("Documents read", { bold: true, shade: true })] }),
              ...insurers.map((i) => new TableRow({ children: [cell(i.name, { bold: true }), cell(i.premium ?? "Not stated"), cell(i.documents.join(", ") || "None")] })),
            ],
          }),
          heading("Summary"),
          new Paragraph({
            children: [
              text(
                `${counts.high} difference${counts.high === 1 ? "" : "s"} to resolve before presenting terms, ${counts.medium} to check, ${counts.low} minor. The key differences are listed first; the full detail by stage follows.`,
              ),
            ],
          }),
          ...errorCheckerBlocks,
          heading("Key differences"),
          ...(keyBlocks.length ? keyBlocks : [new Paragraph({ children: [text("No important differences between the quotes.")] })]),
          heading("Full detail"),
          ...detailBlocks,
          ...auditBlocks,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(document);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = `Quote comparison - ${placement.client_name}.docx`.replace(/[\\/:*?"<>|]+/g, " ");
  window.document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
