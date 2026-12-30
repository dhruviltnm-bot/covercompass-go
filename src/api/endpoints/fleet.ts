import { apiFetch } from "@/api/client";
import type {
  ClaimsExperiencePeriod,
  ClaimsExperiencePeriodCreateRequest,
  FleetRatingCalculation,
  FleetRatingCalculationRequest,
  Vehicle,
  VehicleCreateRequest,
} from "@/api/types";

/**
 * Haulage Fleet direct-entry endpoints (demo guide §6a/§6b) — vehicles, Confirmed Claims
 * Experience (CCE) periods, and the deterministic rating engine. Distinct from documents.ts:
 * there is no batch-create for vehicles/CCE periods, one POST per row.
 */

export function listVehicles(submissionId: string): Promise<Vehicle[]> {
  return apiFetch<Vehicle[]>(`/submissions/${submissionId}/vehicles`);
}

export function createVehicle(
  submissionId: string,
  payload: VehicleCreateRequest,
): Promise<Vehicle> {
  return apiFetch<Vehicle>(`/submissions/${submissionId}/vehicles`, {
    method: "POST",
    body: payload,
  });
}

export function deleteVehicle(vehicleId: string): Promise<void> {
  return apiFetch<void>(`/fleet-vehicles/${vehicleId}`, { method: "DELETE" });
}

export function listClaimsExperiencePeriods(
  submissionId: string,
): Promise<ClaimsExperiencePeriod[]> {
  return apiFetch<ClaimsExperiencePeriod[]>(`/submissions/${submissionId}/claims-experience-periods`);
}

export function createClaimsExperiencePeriod(
  submissionId: string,
  payload: ClaimsExperiencePeriodCreateRequest,
): Promise<ClaimsExperiencePeriod> {
  return apiFetch<ClaimsExperiencePeriod>(`/submissions/${submissionId}/claims-experience-periods`, {
    method: "POST",
    body: payload,
  });
}

/**
 * POST .../fleet-rating-calculations — runs the deterministic rating engine synchronously
 * (no polling, unlike AI analysis retry) and wraps the result into a selectable AIReview.
 */
export function runFleetRatingCalculation(
  submissionId: string,
  payload: FleetRatingCalculationRequest = {
    override_ccpv_input: 0,
    commercial_discount_percentage: 0,
    ipt_percentage: 0,
  },
): Promise<FleetRatingCalculation> {
  return apiFetch<FleetRatingCalculation>(`/submissions/${submissionId}/fleet-rating-calculations`, {
    method: "POST",
    body: payload,
  });
}

export function getLatestFleetRatingCalculation(
  submissionId: string,
): Promise<FleetRatingCalculation> {
  return apiFetch<FleetRatingCalculation>(
    `/submissions/${submissionId}/fleet-rating-calculations/latest`,
  );
}
