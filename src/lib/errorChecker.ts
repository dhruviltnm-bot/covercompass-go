/**
 * The Error Checker (Stage 1 of a quote comparison, 2026-11-11): "do they all match?". Shared by the
 * screens and the mock API so both use the same checks and prompts.
 *
 * Each check is a comparison area: a quote passes it when no line in that area is flagged.
 */
export const ERROR_CHECKS: { area: string; label: string }[] = [
  { area: "Sums insured", label: "Sums insured are the same" },
  { area: "Covers and perils", label: "Covers and perils are the same" },
  { area: "Sections", label: "No section missing from any quote" },
  { area: "Vehicles", label: "Every vehicle registration on every quote" },
  { area: "Drivers", label: "All drivers on every quote" },
  { area: "Working dogs", label: "All working dogs listed on every quote" },
  { area: "Limits and conditions", label: "Limits and conditions match" },
  { area: "Unrequested additions", label: "No covers added that weren't asked for" },
];

/**
 * Reminders the broker confirms before the Error Checker is marked done. Recorded with who and
 * when, as part of the comparison's audit record.
 */
export const ERROR_PROMPTS: { id: string; text: string }[] = [
  { id: "vehicle-regs", text: "Are all vehicle registrations on the system?" },
  { id: "drivers", text: "Are all drivers declared, including family members and casual drivers?" },
  { id: "dogs", text: "Are all working dogs listed?" },
  { id: "sections", text: "Has the client asked for every section, and none has been dropped?" },
  { id: "sums-insured", text: "Are the sums insured up to date for this renewal?" },
];
