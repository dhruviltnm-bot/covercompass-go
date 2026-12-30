/**
 * Which submissions list the user last opened (the placement desk's dashboard, Submissions, or the
 * desk's Risk Scoring Workspace, 2026-11-20, as on the live platform), so a
 * submission opened from it keeps that list selected in the sidebar and its back link returns there.
 * Kept in `sessionStorage` so a refresh inside a submission still knows. When storage is unavailable
 * or empty: the desk dashboard for the placement desk, Submissions for a broker.
 */
export interface SubmissionListPage {
  to: string;
  label: string;
}

export const SUBMISSION_LIST_PAGES: SubmissionListPage[] = [
  { to: "/desk", label: "Desk dashboard" },
  { to: "/submissions", label: "Submissions" },
  { to: "/risk-scoring", label: "Risk Scoring Workspace" },
];

/** Placement desk only: a broker never returns to these (e.g. after switching view in the same tab). */
const INTERNAL_ONLY = new Set(["/desk", "/risk-scoring"]);

const KEY = "covercompass-go.lastSubmissionList";
const [DESK, SUBMISSIONS] = SUBMISSION_LIST_PAGES;

/** Records `pathname` when it is one of the lists; anything else is ignored. */
export function rememberSubmissionList(pathname: string) {
  if (!SUBMISSION_LIST_PAGES.some((page) => page.to === pathname)) return;
  try {
    sessionStorage.setItem(KEY, pathname);
  } catch {
    // Storage blocked: fall back to the default list.
  }
}

export function lastSubmissionList(isBroker: boolean): SubmissionListPage {
  const fallback = isBroker ? SUBMISSIONS : DESK;
  let stored: string | null = null;
  try {
    stored = sessionStorage.getItem(KEY);
  } catch {
    return fallback;
  }
  const page = SUBMISSION_LIST_PAGES.find((p) => p.to === stored);
  if (!page || (isBroker && INTERNAL_ONLY.has(page.to))) return fallback;
  return page;
}

/** A single submission's own pages (`/submissions/<id>…`), not the list or the New Submission screens. */
export function isInsideSubmission(pathname: string): boolean {
  return pathname.startsWith("/submissions/") && !pathname.startsWith("/submissions/new");
}
