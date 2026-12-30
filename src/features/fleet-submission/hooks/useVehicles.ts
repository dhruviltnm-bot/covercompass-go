import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createVehicle, deleteVehicle, listVehicles } from "@/api/endpoints/fleet";
import type { VehicleCreateRequest } from "@/api/types";

export const vehiclesQueryKey = (submissionId: string) =>
  ["submissions", submissionId, "vehicles"] as const;

/** GET .../vehicles — Screen 2's Vehicle Schedule table (demo guide §6b). */
export function useVehicles(submissionId: string) {
  return useQuery({
    queryKey: vehiclesQueryKey(submissionId),
    queryFn: () => listVehicles(submissionId),
  });
}

/** POST .../vehicles — one call per row; there is no batch-create for vehicles. */
export function useCreateVehicle(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: VehicleCreateRequest) => createVehicle(submissionId, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vehiclesQueryKey(submissionId) }),
  });
}

/** DELETE /fleet-vehicles/{id} — soft-delete, no confirmation dialog needed (demo guide §6b). */
export function useDeleteVehicle(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vehicleId: string) => deleteVehicle(vehicleId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vehiclesQueryKey(submissionId) }),
  });
}
