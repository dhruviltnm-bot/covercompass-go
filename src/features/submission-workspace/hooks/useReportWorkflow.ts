import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  approveReport,
  getReportApprovals,
  getSubmissionReport,
  publishReport,
  rejectReport,
  selectAiReview,
  updateReportSection,
} from "@/api/endpoints/reports";
import type { ApprovalDecisionRequest, ReportSectionUpdateRequest } from "@/api/types";

export const reportQueryKey = (submissionId: string) =>
  ["submissions", submissionId, "report"] as const;

export const reportApprovalsQueryKey = (reportId: string) =>
  ["reports", reportId, "approvals"] as const;

/**
 * GET /submissions/{id}/report — never polled (CLAUDE.md §6): every lifecycle mutation below
 * returns/lets us set the updated `Report` directly, so this query only needs a manual refetch.
 */
export function useSubmissionReport(submissionId: string) {
  return useQuery({
    queryKey: reportQueryKey(submissionId),
    queryFn: () => getSubmissionReport(submissionId),
  });
}

export function useSelectAiReview(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (aiReviewId: string) => selectAiReview(aiReviewId),
    onSuccess: (report) => queryClient.setQueryData(reportQueryKey(submissionId), report),
  });
}

export function useUpdateReportSection(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args: { reportId: string; sectionId: string; payload: ReportSectionUpdateRequest }) =>
      updateReportSection(args.reportId, args.sectionId, args.payload),
    onSuccess: (report) => queryClient.setQueryData(reportQueryKey(submissionId), report),
  });
}

export function useApproveReport(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    // approve returns an `Approval`, not a `Report` — refetch the report to pick up the new status.
    mutationFn: (args: { reportId: string; payload?: ApprovalDecisionRequest }) =>
      approveReport(args.reportId, args.payload),
    onSuccess: (_approval, args) => {
      queryClient.invalidateQueries({ queryKey: reportQueryKey(submissionId) });
      queryClient.invalidateQueries({ queryKey: reportApprovalsQueryKey(args.reportId) });
    },
  });
}

export function useRejectReport(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    // reject returns an `Approval`, not a `Report` — refetch the report to pick up the new status.
    mutationFn: (args: { reportId: string; payload?: ApprovalDecisionRequest }) =>
      rejectReport(args.reportId, args.payload),
    onSuccess: (_approval, args) => {
      queryClient.invalidateQueries({ queryKey: reportQueryKey(submissionId) });
      queryClient.invalidateQueries({ queryKey: reportApprovalsQueryKey(args.reportId) });
    },
  });
}

/** Full approve/reject history of a report — the authoritative source for a decline's reason. */
export function useReportApprovals(reportId: string) {
  return useQuery({
    queryKey: reportApprovalsQueryKey(reportId),
    queryFn: () => getReportApprovals(reportId),
    enabled: Boolean(reportId),
  });
}

export function usePublishReport(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    // The OpenAPI spec declares this response as the full `Report` schema (same as GET), but the
    // deployed backend's actual publish response has been observed to omit fields GET returns
    // (e.g. structured_summary) — refetch rather than trust it, same defensive reasoning as
    // useApproveReport above.
    mutationFn: (reportId: string) => publishReport(reportId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: reportQueryKey(submissionId) }),
  });
}
