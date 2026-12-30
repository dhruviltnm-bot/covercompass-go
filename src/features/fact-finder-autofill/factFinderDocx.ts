import type { FactFinder } from "@/api/types";
import { formatDate } from "@/lib/utils";
import { displayValue } from "@/features/fact-finder-autofill/factFinderModel";

const NAVY = "0F172A";
const GREY = "64748B";
const RED = "B91C1C";
const BORDER = "CBD5E1";
const SHADE = "F1F5F9";
const FONT = "Calibri";

/**
 * The completed fact finder as a Word document (2026-11-11), in the template's own sections and
 * wording, ready to send to insurers. Blank answers print as "Not provided". Built in the browser with
 * `docx`, imported only when asked for.
 */
export async function downloadFactFinderDocx(factFinder: FactFinder): Promise<void> {
  const { BorderStyle, Document, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } =
    await import("docx");

  const text = (value: string, options: { bold?: boolean; color?: string; size?: number; italics?: boolean } = {}) =>
    new TextRun({ text: value, font: FONT, ...options });
  const border = { style: BorderStyle.SINGLE, size: 4, color: BORDER };
  const borders = { top: border, bottom: border, left: border, right: border };
  const margins = { top: 80, bottom: 80, left: 120, right: 120 };

  const blocks = factFinder.sections.flatMap((section) => [
    new Paragraph({
      spacing: { before: 320, after: 120 },
      children: [text(section.label, { bold: true, color: NAVY, size: 26 })],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      columnWidths: [4600, 4800],
      rows: section.questions.map(
        (question) =>
          new TableRow({
            children: [
              new TableCell({
                borders,
                margins,
                shading: { type: ShadingType.CLEAR, color: "auto", fill: SHADE },
                children: [new Paragraph({ children: [text(question.label, { bold: true, size: 20 })] })],
              }),
              new TableCell({
                borders,
                margins,
                children: [
                  new Paragraph({
                    children: [
                      factFinder.answers[question.id]?.value
                        ? text(displayValue(question, factFinder.answers[question.id].value), { size: 20 })
                        : text("Not provided", { italics: true, color: RED, size: 20 }),
                    ],
                  }),
                ],
              }),
            ],
          }),
      ),
    }),
  ]);

  const document = new Document({
    creator: "Cover Compass Go",
    title: `${factFinder.template_name} - ${factFinder.client_name}`,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [
      {
        children: [
          new Paragraph({ spacing: { after: 80 }, children: [text(factFinder.template_name.toUpperCase(), { bold: true, color: GREY, size: 18 })] }),
          new Paragraph({ spacing: { after: 160 }, children: [text(factFinder.client_name, { bold: true, color: NAVY, size: 40 })] }),
          new Paragraph({
            spacing: { after: 80 },
            children: [
              text(
                factFinder.finalised_at
                  ? `Finalised ${formatDate(factFinder.finalised_at)}${factFinder.finalised_by ? ` by ${factFinder.finalised_by}` : ""}`
                  : `Draft, ${formatDate(new Date().toISOString())}`,
                { color: GREY, size: 20 },
              ),
            ],
          }),
          ...blocks,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(document);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = `${factFinder.client_name} - ${factFinder.template_name}.docx`.replace(/[\\/:*?"<>|]+/g, " ");
  window.document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
