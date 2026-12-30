import { cn } from "@/lib/cn";

/**
 * Joins class names. Since 2026-11-02 this runs through tailwind-merge (`cn`, lib/cn.ts), so a later
 * class overrides a conflicting earlier one — callers' `className` props now win over defaults.
 */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return cn(...classes);
}

/**
 * Every email the frontend sends to the backend goes through this first — case-sensitive email
 * handling previously caused sign-in/invitation mismatches and duplicate-looking users (e.g.
 * "Jeevan@x.com" inviting/logging in as a different record than "jeevan@x.com"). Applied at each
 * `api/endpoints/*.ts` call site that sends an email (login, invite/resend, broker directory
 * create/update), not scattered across every form's `onSubmit`, so no call site can forget it.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

/** GBP currency formatting for fleet-rating figures (demo guide §6a/§6b) — no locale ambiguity. */
export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Formats a fraction (0.1, not 10) as a percentage — the API's own convention for fleet-rating
 * percentage fields (`commercial_discount_percentage`/`ipt_percentage`/`invoice.rate_adequacy`,
 * demo guide §6a, added 2026-08-04). Never pass a 0-100 number in here.
 */
export function formatPercent(fraction: number | null | undefined): string {
  if (fraction === null || fraction === undefined || Number.isNaN(fraction)) return "—";
  return new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 2 }).format(
    fraction,
  );
}

/**
 * `structured_summary` is unvalidated LLM JSON (`additionalProperties: true`), so a field typed
 * as an array here can still arrive as a single object at runtime (e.g. the LLM omits the
 * wrapping array when there's exactly one item). Coerce rather than assume, so a shape mismatch
 * degrades to a one-item list instead of crashing `.map()`.
 */
export function toArray<T>(value: T[] | T | null | undefined): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

// Real SubmissionStatus enum values that would otherwise read "Ai processing"/"Ai completed"
// under the generic transform below — nicer display labels only, not a rename of the API value
// (same relabeling precedent as the "never say Company" rule, CLAUDE.md §5).
const STATUS_LABEL_OVERRIDES: Record<string, string> = {
  ai_processing: "Processing",
  ai_completed: "Analysis complete",
  // The placement desk wording (2026-11-17): no "underwriter" on screen.
  underwriter_review: "With the placement desk",
  underwriter: "Placement desk",
  // `AIProvider` values (report.ai_provider_used) — client-facing names, not the API's own
  // vendor/technical vocabulary (CLAUDE.md §5 relabeling precedent).
  bedrock: "Standard processing",
  self_hosted: "In-house processing",
};

/**
 * Notes this app itself used to send on every new submission ("VRI submission"/"Demo
 * submission"), before 2026-11-02. They aren't anything a user wrote, so they're never shown as a
 * title or a note.
 */
const PLACEHOLDER_NOTES = new Set(["vri submission", "demo submission"]);

/** The submission's notes, or null if empty or one of the old app-written placeholders. */
export function userNotes(notes: string | null | undefined): string | null {
  const trimmed = notes?.trim();
  return trimmed && !PLACEHOLDER_NOTES.has(trimmed.toLowerCase()) ? trimmed : null;
}

/** Title for a submission with no insured name yet: "Submission" and the start of its id. */
export function untitledSubmissionName(id: string): string {
  return `Submission ${id.slice(0, 8)}`;
}

/**
 * A submission's title everywhere (2026-11-09, project owner): the insured's name with the start
 * of the submission id, e.g. "Drury's Transport Limited 95ee71f7", since one company can have
 * several submissions. "Submission 95ee71f7" only when the name isn't known.
 */
export function submissionName(insuredName: string | null | undefined, id: string): string {
  const name = insuredName?.trim();
  return name ? `${name} ${id.slice(0, 8)}` : untitledSubmissionName(id);
}

/** Human label for a snake_case/enum-ish API value, e.g. "documents_pending" -> "Documents pending". */
export function humanizeStatus(value: string | null | undefined): string {
  if (!value) return "—";
  if (value in STATUS_LABEL_OVERRIDES) return STATUS_LABEL_OVERRIDES[value];
  const spaced = value.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  // Never "Company" in the UI (CLAUDE.md §5): relabel only, the API value is unchanged.
  company_admin: "Organisation Admin",
  underwriter: "Placement desk",
  broker: "Broker",
};

/** A VRI report's reference, from its id (no stored reference exists): e.g. "VRI-3F2A9C1B". */
export function vriReference(reportId: string): string {
  return `VRI-${reportId.slice(0, 8).toUpperCase()}`;
}

/** The display name of an API role value, e.g. "company_admin" → "Organisation Admin". */
export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? humanizeStatus(role);
}
