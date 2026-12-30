import { useEffect } from "react";

/** Characters that aren't allowed in a file name on Windows or macOS. */
const UNSAFE = /[\\/:*?"<>|]+/g;

/**
 * Builds a PDF file name from its parts: drops empty ones, removes characters a file name can't
 * hold, and joins the rest with " - ".
 */
export function printFileName(...parts: Array<string | null | undefined | false>): string {
  return parts
    .map((part) => (part || "").replace(UNSAFE, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" - ");
}

/** A date as YYYY-MM-DD in local time, so saved files sort in order. */
export function fileDate(value: string | Date = new Date()): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Browsers suggest the page's `document.title` as the file name for "Save as PDF", so a print page
 * sets it to `name` while it's mounted and puts the old title back afterwards. Call this before
 * the effect that runs `window.print()`, since effects run in the order they're declared. Pass
 * `null` to leave the title alone (e.g. while data is still loading).
 */
export function usePrintFileName(name: string | null) {
  useEffect(() => {
    if (!name) return;
    const previous = document.title;
    document.title = name;
    return () => {
      document.title = previous;
    };
  }, [name]);
}
