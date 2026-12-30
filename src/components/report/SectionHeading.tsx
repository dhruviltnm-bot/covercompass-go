import type { ReactNode } from "react";

/**
 * "SECTION 0X" eyebrow + title + short gold underline — the report design system's section
 * header, modelled on the reference VRI Determination Report PDF
 * (`docs/architecture/VRI_Determination_Report_Friend_Haulage_Ltd_1.pdf`). `number` is assigned
 * by the caller from a running count of sections actually rendered — most report sections are
 * conditional on the data present (CLAUDE.md §13), so numbering is derived, never hard-coded, and
 * never has gaps.
 */
export function SectionHeading({
  number,
  title,
  description,
  trailing,
}: {
  number: number;
  title: string;
  description?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-report-gold-600">
          {`Section ${String(number).padStart(2, "0")}`}
        </p>
        <h2 className="mt-1 text-2xl font-bold text-report-navy-800">{title}</h2>
        <div className="mt-2 h-1 w-12 bg-report-gold-500" />
        {description && <p className="mt-3 max-w-3xl text-sm text-slate-500">{description}</p>}
      </div>
      {trailing && <div className="text-xs font-normal text-slate-400">{trailing}</div>}
    </div>
  );
}
