import type { ReactNode } from "react";

/** A page's title row in the Cover Compass Go design (2026-11-10): title, one line under it, actions. */
export function PageTitle({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-slate-900 md:text-[28px] md:leading-9 md:tracking-[-0.015em]">
          {title}
        </h1>
        {description && <p className="mt-1 max-w-3xl text-[13px] leading-[18px] text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
