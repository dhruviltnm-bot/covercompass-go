/** Presentation Builder (2026-11-25): sorting uploaded files. Shared by the screens and the mock. */
import type { PresentationDocumentCategory } from "@/api/types";

export const MAX_PRESENTATION_DOCUMENTS = 50;

export const CATEGORY_LABEL: Record<PresentationDocumentCategory, string> = {
  previous_schedule: "Previous insurance schedule",
  proposal_form: "Proposal form",
  claims: "Claims experience",
  risk_management: "Risk management",
  contract: "Contract",
  email: "Client email",
  other: "Other",
};

export const PRESENTATION_CATEGORIES = Object.keys(CATEGORY_LABEL) as PresentationDocumentCategory[];

// Matched against the name with separators turned into spaces, first match wins.
const RULES: [RegExp, PresentationDocumentCategory][] = [
  [/\.(eml|msg)$|\be ?mails?\b|\bcorrespondence\b/i, "email"],
  [/\bclaims?\b|\bloss(es)? run\b/i, "claims"],
  [/\bproposal\b|\bfact ?find/i, "proposal_form"],
  [/\brisk\b|\bhealth\b|\bsafety\b|\bsurvey\b|\bmethod statement\b|\bfire\b|\bcontinuity\b/i, "risk_management"],
  [/\bcontracts?\b|\bagreement\b|\bterms\b|\blease\b|\btender\b/i, "contract"],
  [/\bschedules?\b|\bpolicy\b|\brenewal\b|\bcertificate\b|\bquote\b/i, "previous_schedule"],
];

/** What kind of document a file is, from its name. The broker can change it. */
export function categoryFor(name: string): PresentationDocumentCategory {
  const words = name.replace(/[_-]+/g, " ");
  return RULES.find(([pattern]) => pattern.test(words))?.[1] ?? "other";
}

/** Documents, spreadsheets, emails and pictures. */
export const ACCEPTED_FILES =
  ".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.rtf,.eml,.msg,.jpg,.jpeg,.png";

/** Dropping files ignores the picker's `accept`, so each is checked here too. */
export function isAcceptedFile(name: string): boolean {
  return ACCEPTED_FILES.split(",").some((ext) => name.toLowerCase().endsWith(ext));
}
