import { ChevronLeft } from "lucide-react";

/** The reference project's "‹ Back to …" link above a page's header (accent, subheadline). */
export function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 self-start text-subheadline text-accent-text hover:underline print:hidden"
    >
      <ChevronLeft className="size-4" aria-hidden /> {label}
    </button>
  );
}
