/**
 * Vehicle `type`/`cover` band values (demo guide §6a). Neither is enforced by a database
 * constraint on the backend — rendered as dropdowns here rather than free text specifically to
 * avoid a silently-zero-rated category from a typo. These are still client-unconfirmed
 * placeholder values (the knowledge base doc that would confirm them,
 * `docs/ai-analysis/HAULAGE_FLEET_KNOWLEDGE_BASE.md`, isn't present in this repo) — swap this list
 * if the client confirms a different one.
 */
export const VEHICLE_TYPE_OPTIONS = [
  "Car",
  "High-performance Cars",
  "3.5T",
  "7.5T",
  "18T",
  "26T/32T",
  "44T",
  "More than 44T",
  "Special Type",
  "Trade Plate",
].map((value) => ({ value, label: value }));

export const COVER_OPTIONS = [
  { value: "COMP", label: "Comprehensive (COMP)" },
  { value: "LUFT", label: "Loss of Use / Fire / Theft (LUFT)" },
  { value: "TPO", label: "Third Party Only (TPO)" },
  { value: "TPFT", label: "Third Party, Fire & Theft (TPFT)" },
];
