import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteEmail, draftEmail, listEmails, sendEmail } from "@/api/endpoints/emails";
import type { EmailCreateRequest, EmailDraftRequest } from "@/api/types";
import { PROFILE_KEY } from "@/features/profile/useProfile";

const LIST_KEY = ["emails", "list"] as const;

export function useEmails() {
  return useQuery({ queryKey: LIST_KEY, queryFn: listEmails });
}

export function useDraftEmail() {
  return useMutation({ mutationFn: (payload: EmailDraftRequest) => draftEmail(payload) });
}

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: LIST_KEY });
    void queryClient.invalidateQueries({ queryKey: PROFILE_KEY });
  };
}

export function useSendEmail() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (payload: EmailCreateRequest) => sendEmail(payload), onSuccess: invalidate });
}

export function useDeleteEmail() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (id: string) => deleteEmail(id), onSuccess: invalidate });
}
