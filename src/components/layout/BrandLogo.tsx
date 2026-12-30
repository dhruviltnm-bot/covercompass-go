import { cn } from "@/lib/cn";

/**
 * The brand (2026-11-10): Cover Compass Go. The compass icon (`public/cover-compass-icon.png`)
 * beside the name, set like the Cover Compass wordmark: "Cover" in dark navy, "Compass Go" in the
 * wordmark's blue. One component for the sidebar (`AppShell`) and the sign-in and invitation pages
 * (`AuthLayout`), so the two never drift apart. A 64px copy is the favicon (`public/favicon.png`).
 *
 * - `compact`: the small version for the toolbar below `lg` (smaller icon, name only).
 * - `onNavy`: light text, for the sign-in page's navy brand panel.
 */
export function BrandLogo({ compact = false, onNavy = false }: { compact?: boolean; onNavy?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <img
        src="/cover-compass-icon.png"
        alt=""
        aria-hidden
        className={cn("shrink-0 rounded-control shadow-md", compact ? "size-8" : "size-10")}
      />
      <span className="flex min-w-0 flex-col">
        <span className={cn("text-headline font-bold", compact && "truncate")}>
          <span className={onNavy ? "text-white" : "text-[#0f172a]"}>Cover</span>{" "}
          <span className={onNavy ? "text-[#4fc3f7]" : "text-[#0a84c6]"}>Compass Go</span>
        </span>
        {!compact && (
          <span className={cn("text-footnote", onNavy ? "text-hero-label-secondary" : "text-label-secondary")}>
            Broker Platform
          </span>
        )}
      </span>
    </div>
  );
}
