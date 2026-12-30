import type { ReactNode } from "react";
import { cx } from "@/lib/utils";
import { CanvasBackdrop } from "@/components/Canvas";

/**
 * Reference page header (cc-poc-frontend `Shell/PageHeader`): an optional eyebrow, a large title,
 * a prose-width subtitle, and actions on the right from md up.
 */
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow ? (
          <p className="text-footnote font-medium text-label-secondary">{eyebrow}</p>
        ) : null}
        <h1 className="text-large-title text-label">{title}</h1>
        {description ? (
          <p className="max-w-prose text-body text-label-secondary">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/**
 * The top of a home page on the light canvas (reference `HeroBand`, D-101): the dot grid and soft
 * glows bleed to the edges of the shell's content area, run up under the translucent toolbar and
 * fade into the page at the foot. The header keeps the page's text colours; the first white cards
 * (`children`) float on the canvas. It must be the page's first content.
 */
export function HeroBand({
  header,
  children,
  className,
}: {
  header: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "relative isolate mx-[calc(var(--shell-px)*-1)] mt-[calc((var(--shell-pt)+var(--shell-head))*-1)] flex flex-col px-[var(--shell-px)] pb-6 pt-[calc(var(--shell-pt)+var(--shell-head))]",
        className,
      )}
    >
      <CanvasBackdrop size="hero" />
      {header}
      {children ? <div className="flex flex-col gap-6">{children}</div> : null}
    </div>
  );
}
