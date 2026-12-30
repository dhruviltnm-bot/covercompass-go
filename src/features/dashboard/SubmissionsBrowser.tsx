import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Briefcase,
  CircleCheck,
  CircleX,
  FileClock,
  Inbox,
  Layers,
  LoaderCircle,
  Search,
  SearchX,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/Card";
import { Spinner } from "@/components/Spinner";
import { EmptyState } from "@/components/EmptyState";
import { Alert } from "@/components/Alert";
import { InsetGroupedList } from "@/components/Content";
import { HeadlineTile } from "@/components/Decision";
import { SectionTitle } from "@/components/Heading";
import { FIELD_HEIGHT, controlClasses } from "@/components/fieldStyles";
import { getErrorMessage } from "@/lib/errors";
import type { Tone } from "@/lib/tone";
import { isBrokerOnly, useAuth } from "@/auth/useAuth";
import { useAllSubmissions } from "@/features/dashboard/analytics/useAllSubmissions";
import {
  DeleteSubmissionModal,
  SubmissionActivityModal,
  SubmissionListRow,
  SubmissionRow,
} from "@/features/dashboard/SubmissionRow";
import {
  activeSubmissions,
  displayNameOf,
  submissionGroupFor,
  type SubmissionGroup,
} from "@/features/dashboard/submissionRowModel";
import { IS_RISK_SCORING_PORTAL } from "@/config/env";
import { useDeskRiskBands } from "@/features/dashboard/deskRiskBands";
import { cx } from "@/lib/utils";
import type { SubmissionListItem } from "@/api/types";

/**
 * Filter buckets (2026-10-30 redesign) — a client-side grouping of the enriched `GET /submissions`
 * rows, using the same report-first precedence as `SubmissionRow`'s status pill (published/declined
 * win over `documents_pending`, CLAUDE.md §7). Since 2026-11-16 the grouping is the shared
 * `submissionGroupFor`, the same one behind the dashboard's figure cards, so the two pages show the
 * same numbers; a card opens this page with `?filter=` set to its tile. Colours match the pills.
 */
type SubmissionFilter = "all" | SubmissionGroup;

const FILTER_KEYS: SubmissionFilter[] = ["all", "in_progress", "documents", "published", "declined"];

function filterFromParam(value: string | null): SubmissionFilter {
  return FILTER_KEYS.find((key) => key === value) ?? "all";
}

const FILTER_TILES: Array<{ key: SubmissionFilter; label: string; tone: Tone; icon: LucideIcon }> = [
  { key: "all", label: "All submissions", tone: "accent", icon: Layers },
  { key: "in_progress", label: "In progress", tone: "indigo", icon: LoaderCircle },
  { key: "documents", label: "Awaiting documents", tone: "orange", icon: FileClock },
  { key: "published", label: "Published", tone: "green", icon: CircleCheck },
  { key: "declined", label: "Declined", tone: "red", icon: CircleX },
];

/**
 * The filter tiles, then the searchable submissions table (an inset-grouped list on phones), with
 * the activity and delete dialogs its rows open. Backs the Submissions page and the Risk Scoring
 * Workspace. Every count and row comes from every submission (`useAllSubmissions`, the same query
 * as the dashboard's figures) and `submissionGroupFor`, so the two pages never disagree.
 */
export function SubmissionsBrowser({
  include,
  showTiles = true,
  title,
  emptyTitle = "No submissions yet",
  emptyDescription = "Choose New Submission above to upload your first set of documents.",
}: {
  /** Narrows the list to a subset, e.g. the Risk Scoring Workspace's `isAtRiskScoringStage`. */
  include?: (item: SubmissionListItem) => boolean;
  /** The filter tiles; off where the subset makes them meaningless. */
  showTiles?: boolean;
  /** Heading over the table when the tiles are hidden (otherwise the selected tile's label). */
  title?: string;
  emptyTitle?: string;
  emptyDescription?: string;
} = {}) {
  const auth = useAuth();
  const isBroker = isBrokerOnly(auth);
  // Every submission, not one page of 100, so the counts match the dashboard's (2026-11-16).
  const submissionsQuery = useAllSubmissions();
  // The selected tile lives in the address, so a dashboard card can open it (2026-11-16).
  const [searchParams, setSearchParams] = useSearchParams();
  const filter: SubmissionFilter = showTiles ? filterFromParam(searchParams.get("filter")) : "all";
  const setFilter = (next: SubmissionFilter) =>
    setSearchParams(
      (params) => {
        if (next === "all") params.delete("filter");
        else params.set("filter", next);
        return params;
      },
      { replace: true },
    );
  const [search, setSearch] = useState("");
  const [activityFor, setActivityFor] = useState<SubmissionListItem | null>(null);
  const [deleteFor, setDeleteFor] = useState<SubmissionListItem | null>(null);

  const submissions = activeSubmissions(submissionsQuery.data?.items).filter((item) => !include || include(item));
  const counts: Record<SubmissionFilter, number> = { all: submissions.length, in_progress: 0, documents: 0, published: 0, declined: 0 };
  for (const item of submissions) counts[submissionGroupFor(item)] += 1;

  const query = search.trim().toLowerCase();
  const visible = submissions
    .filter((item) => filter === "all" || submissionGroupFor(item) === filter)
    .filter(
      (item) =>
        !query ||
        [displayNameOf(item), item.insured_company_number, item.broker.name, item.display_status]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query)),
    );

  const showRisk = IS_RISK_SCORING_PORTAL && !isBroker;
  // The top score from the broker's default template, for the "/ max" beside each score.
  const maxRiskScore = useDeskRiskBands().maxScore;

  return (
    <>
      {showTiles && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {FILTER_TILES.map((tile) => (
          <HeadlineTile
            key={tile.key}
            label={tile.label}
            tone={tile.tone}
            icon={tile.icon}
            quiet={counts[tile.key] === 0}
            value={submissionsQuery.isSuccess ? counts[tile.key] : "–"}
            pressed={filter === tile.key}
            onPressedChange={() => setFilter(tile.key)}
          />
        ))}
        </div>
      )}

      <section aria-labelledby="submissions-heading" className="flex flex-col gap-3">
        <SectionTitle
          id="submissions-heading"
          icon={Briefcase} hue="accent"
          trailing={
            <label className="relative w-full sm:w-80">
              <span className="sr-only">Search submissions</span>
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-label-tertiary"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, reference or broker"
                className={cx(controlClasses(false), FIELD_HEIGHT, "pl-10")}
              />
            </label>
          }
        >
          {showTiles ? (FILTER_TILES.find((t) => t.key === filter)?.label ?? "Submissions") : (title ?? "Submissions")}
        </SectionTitle>

        {submissionsQuery.isLoading && (
          <Card className="flex justify-center py-12">
            <Spinner label="Loading submissions…" />
          </Card>
        )}

        {submissionsQuery.isError && (
          <Alert tone="danger">{getErrorMessage(submissionsQuery.error, "Could not load your submissions.")}</Alert>
        )}

        {submissionsQuery.isSuccess && submissions.length === 0 && (
          <Card>
            <EmptyState
              icon={Inbox}
              title={emptyTitle}
              description={emptyDescription}
            />
          </Card>
        )}

        {submissionsQuery.isSuccess && submissions.length > 0 && visible.length === 0 && (
          <Card>
            <EmptyState
              icon={SearchX}
              title="No submissions match"
              description={showTiles ? "Try a different search, or choose another tile above." : "Try a different search."}
            />
          </Card>
        )}

        {submissionsQuery.isSuccess && visible.length > 0 && (
          <>
            <div
              role="region"
              aria-label="Submissions"
              tabIndex={0}
              className="hidden overflow-x-auto rounded-card border border-card-edge bg-bg-elevated shadow-card md:block"
            >
              <table className="w-full border-collapse text-left text-body">
                <caption className="sr-only">Submissions</caption>
                <thead className="border-b border-separator text-footnote text-label">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Submission</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Status</th>
                    <th scope="col" className="hidden px-4 py-2.5 font-semibold 2xl:table-cell">Stage</th>
                    {!isBroker && <th scope="col" className="hidden px-4 py-2.5 font-semibold xl:table-cell">Broker</th>}
                    {showRisk && <th scope="col" className="px-4 py-2.5 font-semibold">Risk score</th>}
                    <th scope="col" className="whitespace-nowrap px-4 py-2.5 text-right font-semibold">Next action</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((submission) => (
                    <SubmissionRow
                      key={submission.id}
                      submission={submission}
                      onViewActivity={() => setActivityFor(submission)}
                      onDelete={() => setDeleteFor(submission)}
                      maxRiskScore={maxRiskScore}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="md:hidden">
              <InsetGroupedList>
                {visible.map((submission) => (
                  <SubmissionListRow key={submission.id} submission={submission} />
                ))}
              </InsetGroupedList>
            </div>
          </>
        )}
      </section>

      <SubmissionActivityModal submission={activityFor} onClose={() => setActivityFor(null)} />
      <DeleteSubmissionModal submission={deleteFor} onClose={() => setDeleteFor(null)} />
    </>
  );
}
