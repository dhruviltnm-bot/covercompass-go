import { cn } from "@/lib/cn";

/**
 * Field styling, shared by every text field, text area, select and search box (2026-11-02, project
 * owner: make the fields look more professional). Based on the reference's field
 * (cc-poc-frontend `Field/Field.tsx`), refined:
 * - 40px tall (`FIELD_HEIGHT`) with roomier padding, rather than the reference's compact 32px;
 * - a soft light-grey border with a faint shadow, darkening on hover;
 * - on focus, an accent border plus a soft accent glow (replacing the global three-layer focus ring,
 *   which is heavy on a text box); on error, the same in red.
 * A grey fill is kept for disabled fields only, so an active field never looks switched off.
 */
export function controlClasses(invalid: boolean): string {
  return cn(
    "block w-full rounded-control border bg-bg-elevated px-3.5 text-body text-label placeholder:text-label-tertiary/80",
    "shadow-[0_1px_2px_rgb(15_20_25/0.05)] transition-[border-color,box-shadow] duration-200 ease-spring focus:outline-none",
    invalid
      ? "border-red focus:border-red focus:shadow-[0_0_0_3px_rgb(220_38_38/0.15)] focus-visible:shadow-[0_0_0_3px_rgb(220_38_38/0.15)]"
      : "border-[#cfd4dc] hover:border-[#a9b0bb] focus:border-accent focus:shadow-[0_0_0_3px_rgb(11_102_228/0.15)] focus-visible:shadow-[0_0_0_3px_rgb(11_102_228/0.15)]",
    "disabled:cursor-not-allowed disabled:border-separator disabled:bg-fill disabled:text-label-secondary disabled:shadow-none",
  );
}

/** Height of single-line fields (text inputs, selects, search). */
export const FIELD_HEIGHT = "h-10";

export const LABEL_CLASSES = "mb-1.5 block text-subheadline font-medium text-label";
export const HINT_CLASSES = "mt-1.5 text-footnote text-label-secondary";
export const ERROR_CLASSES = "mt-1.5 text-footnote text-red-text";

/** A stable id from the label, as the existing fields always did. */
export function fieldId(id: string | undefined, label: string): string {
  return id ?? label.toLowerCase().replace(/\s+/g, "-");
}
