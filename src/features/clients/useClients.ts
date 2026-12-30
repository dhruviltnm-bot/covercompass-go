import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient, deleteClient, extractClient, listClients, updateClient } from "@/api/endpoints/clients";
import type { ClientCreateRequest, ClientUpdateRequest } from "@/api/types";

const LIST_KEY = ["clients", "list"] as const;

export function useClients() {
  return useQuery({ queryKey: LIST_KEY, queryFn: listClients });
}

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: LIST_KEY });
}

export function useCreateClient() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (payload: ClientCreateRequest) => createClient(payload), onSuccess: invalidate });
}

export function useUpdateClient() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ClientUpdateRequest }) => updateClient(id, payload),
    onSuccess: invalidate,
  });
}

export function useDeleteClient() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (id: string) => deleteClient(id), onSuccess: invalidate });
}

export function useExtractClient() {
  return useMutation({ mutationFn: (filename: string) => extractClient(filename) });
}
