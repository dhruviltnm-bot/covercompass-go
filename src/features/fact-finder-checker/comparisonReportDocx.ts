import type { FactFinderComparisonReport, FactFinderComparisonRow } from "@/api/types";
import { formatDate } from "@/lib/utils";
import {
  CATEGORY_LABEL,
  brokerLabel,
  comparisonFileName,
  countOf,
  groupRows,
  oursSummary,
  questionSetLabel,
  rowDifference,
  theirsSummary,
} from "@/features/fact-finder-checker/comparisonModel";

/**
 * The comparison report as an editable Word document (2026-11-12, project owner), alongside the PDF
 * (`ComparisonReportPage`). Same content: every row of the latest run, grouped by our section with
 * new questions last, each with the result, any "check" mark, and the tags and note
 * (`rowDifference`). Built in the browser with `docx`, imported only when a Word file is asked for,
 * the same as `brokerQuestionsDocx`.
 */

const NAVY = "1A2744";
const NAVY_TINT = "EEF1F7";
const GREY = "64748B";
const BORDER = "CBD5E1";
const FONT = "Calibri";
const RESULT_COLOUR: Record<FactFinderComparisonRow["category"], string> = {
  matched: "047857",
  different: "B45309",
  new: "4338CA",
  missing: "B91C1C",
};

export async function downloadComparisonReportDocx(report: FactFinderComparisonReport): Promise<void> {
  const {
    BorderStyle,
    Document,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    VerticalAlign,
    WidthType,
  } = await import("docx");

  const { comparison } = report;
  const summary = report.summary ?? comparison.summary;
  const groups = groupRows(report.rows);
  const unverified = comparison.unverified_questions ?? [];

  const border = { style: BorderStyle.SINGLE, size: 4, color: BORDER };
  const cellBorders = { top: border, bottom: border, left: border, right: border };
  const margins = { top: 80, bottom: 80, left: 100, right: 100 };
  const text = (value: string, options: { bold?: boolean; color?: string; size?: number } = {}) =>
    new TextRun({ text: value, font: FONT, size: options.size ?? 20, bold: options.bold, color: options.color });

  const fact = (label: string, value: string) =>
    new Paragraph({
      spacing: { after: 60 },
      children: [text(`${label}: `, { bold: true, color: NAVY, size: 22 }), text(value, { size: 22 })],
    });

  const heading = (value: string) =>
    new Paragraph({
      spacing: { before: 360, after: 120 },
      keepNext: true,
      children: [text(value, { bold: true, color: NAVY, size: 28 })],
    });

  const headerCell = (label: string, widthPct: number) =>
    new TableCell({
      width: { size: widthPct, type: WidthType.PERCENTAGE },
      borders: cellBorders,
      shading: { type: ShadingType.CLEAR, color: "auto", fill: NAVY },
      margins,
      children: [new Paragraph({ children: [text(label, { bold: true, color: "FFFFFF" })] })],
    });

  const cell = (children: InstanceType<typeof Paragraph>[], widthPct: number) =>
    new TableCell({
      width: { size: widthPct, type: WidthType.PERCENTAGE },
      borders: cellBorders,
      verticalAlign: VerticalAlign.TOP,
      margins,
      children,
    });

  const questionParagraph = (ref: string | null | undefined, wording: string, page?: number | null) =>
    new Paragraph({
      children: [
        ...(ref ? [text(`${ref}  `, { bold: true, color: NAVY })] : []),
        text(wording),
        ...(page ? [text(`  p${page}`, { color: GREY, size: 16 })] : []),
      ],
    });
  const empty = () => new Paragraph({ children: [text("—", { color: GREY })] });

  const resultParagraphs = (row: FactFinderComparisonRow) => {
    const difference = rowDifference(row);
    const paragraphs = [
      new Paragraph({
        children: [
          text(CATEGORY_LABEL[row.category], { bold: true, color: RESULT_COLOUR[row.category] }),
          ...(row.low_confidence ? [text("  CHECK", { bold: true, color: RESULT_COLOUR.different, size: 16 })] : []),
        ],
      }),
    ];
    if (difference?.tags.length) {
      paragraphs.push(
        new Paragraph({
          spacing: { before: 60 },
          children: [
            text(`${difference.label}: `, { bold: true, color: GREY, size: 16 }),
            text(difference.tags.join(", "), { color: GREY, size: 16 }),
          ],
        }),
      );
    }
    if (difference?.note) {
      paragraphs.push(new Paragraph({ spacing: { before: 60 }, children: [text(difference.note, { color: GREY, size: 16 })] }));
    }
    return paragraphs;
  };

  const groupBlocks = groups.flatMap((group) => [
    heading(group.heading),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            headerCell("Template question", 38),
            headerCell("Uploaded question", 38),
            headerCell("Result", 24),
          ],
        }),
        ...group.rows.map(
          (row) =>
            new TableRow({
              cantSplit: true,
              children: [
                cell([row.ours ? questionParagraph(row.ours.code, row.ours.wording ?? "") : empty()], 38),
                cell([row.theirs ? questionParagraph(row.theirs.ref, row.theirs.wording, row.theirs.page) : empty()], 38),
                cell(resultParagraphs(row), 24),
              ],
            }),
        ),
      ],
    }),
  ]);

  const unverifiedBlocks =
    unverified.length > 0
      ? [
          heading("Left out"),
          new Paragraph({
            spacing: { after: 120 },
            children: [
              text(
                `${unverified.length} ${unverified.length === 1 ? "question couldn't" : "questions couldn't"} be found ` +
                  `word-for-word in the document and ${unverified.length === 1 ? "was" : "were"} left out of the comparison.`,
                { color: GREY },
              ),
            ],
          }),
          ...unverified.map((question) => questionParagraph(question.ref, question.wording, question.page)),
        ]
      : [];

  const document = new Document({
    creator: "Cover Compass Go",
    title: `Fact Finder comparison - ${comparison.insured_company_name}`,
    styles: { default: { document: { run: { font: FONT, size: 20 } } } },
    sections: [
      {
        children: [
          new Paragraph({
            spacing: { after: 80 },
            children: [text("FACT FINDER COMPARISON", { bold: true, color: GREY, size: 18 })],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [text(comparison.insured_company_name, { bold: true, color: NAVY, size: 40 })],
          }),
          new Paragraph({
            spacing: { after: 200 },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: NAVY_TINT },
            children: [
              text(
                "Every question in the uploaded Fact Finder compared with your fact finder template.",
                { size: 22 },
              ),
            ],
          }),
          fact("Company number", comparison.insured_company_number || "—"),
          fact("Broker", brokerLabel(comparison) || "—"),
          fact(
            "Compared with",
            report.question_set ? questionSetLabel(report.question_set) : "—",
          ),
          fact("Compared on", comparison.completed_at ? formatDate(comparison.completed_at) : "—"),
          heading("Summary"),
          fact(
            "Rows",
            (["matched", "different", "new", "missing"] as const)
              .map((key) => `${countOf(summary?.rows, key)} ${CATEGORY_LABEL[key].toLowerCase()}`)
              .join(" · "),
          ),
          ...(summary
            ? [fact("Our template", oursSummary(summary) ?? "—"), fact("Uploaded Fact Finder", theirsSummary(summary) ?? "—")]
            : []),
          ...unverifiedBlocks,
          ...groupBlocks,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(document);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = `${comparisonFileName(comparison)}.docx`;
  window.document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking straight away can cancel the download in some browsers.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
