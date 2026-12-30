import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card } from "@/components/Card";
import { SectionTitle } from "@/components/Heading";
import { Truck } from "lucide-react";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Modal, ModalActions } from "@/components/Modal";
import { TextField } from "@/components/TextField";
import { Select } from "@/components/Select";
import { Spinner } from "@/components/Spinner";
import { EmptyState } from "@/components/EmptyState";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import {
  useCreateVehicle,
  useDeleteVehicle,
  useVehicles,
} from "@/features/fleet-submission/hooks/useVehicles";
import { COVER_OPTIONS, VEHICLE_TYPE_OPTIONS } from "@/features/fleet-submission/fleetOptions";
import { vehicleFormSchema, type VehicleFormValues } from "@/features/fleet-submission/vehicleSchema";

function AddVehicleModal({
  submissionId,
  open,
  onClose,
}: {
  submissionId: string;
  open: boolean;
  onClose: () => void;
}) {
  const createVehicle = useCreateVehicle(submissionId);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VehicleFormValues>({ resolver: zodResolver(vehicleFormSchema) });

  const handleClose = () => {
    reset();
    createVehicle.reset();
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Add vehicle">
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((values) => {
          createVehicle.mutate(
            {
              vehicle_type: values.vehicle_type,
              cover: values.cover,
              vehicle_make: values.vehicle_make || null,
              vehicle_model: values.vehicle_model || null,
              registration_number: values.registration_number || null,
              vin: values.vin || null,
              first_date_on_cover: values.first_date_on_cover || null,
              last_date_on_cover: values.last_date_on_cover || null,
            },
            { onSuccess: handleClose },
          );
        })}
      >
        {createVehicle.isError && (
          <Alert tone="danger">{getErrorMessage(createVehicle.error, "Could not add this vehicle.")}</Alert>
        )}

        <div className="grid grid-cols-2 gap-4">
          <TextField label="Make" {...register("vehicle_make")} />
          <TextField label="Model" {...register("vehicle_model")} />
          <Select
            label="Vehicle type"
            placeholder="Select a type…"
            options={VEHICLE_TYPE_OPTIONS}
            error={errors.vehicle_type?.message}
            defaultValue=""
            {...register("vehicle_type")}
          />
          <Select
            label="Cover"
            placeholder="Select cover…"
            options={COVER_OPTIONS}
            error={errors.cover?.message}
            defaultValue=""
            {...register("cover")}
          />
          <TextField label="Registration number" {...register("registration_number")} />
          <TextField label="VIN" {...register("vin")} />
          <TextField label="First date on cover" type="date" {...register("first_date_on_cover")} />
          <TextField label="Last date on cover" type="date" {...register("last_date_on_cover")} />
        </div>

        <ModalActions>
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" loading={createVehicle.isPending}>
            Add vehicle
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

/**
 * Screen 2 (demo guide §6b): builds up the fleet's Vehicle Schedule. There is no batch-create
 * endpoint for vehicles (unlike document upload) — one `POST` per row, looped by the user via
 * repeated "Add vehicle" submissions.
 */
export function VehicleScheduleStep({
  submissionId,
  onAdvance,
}: {
  submissionId: string;
  onAdvance: () => void;
}) {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const vehiclesQuery = useVehicles(submissionId);
  const deleteVehicle = useDeleteVehicle(submissionId);

  const vehicles = vehiclesQuery.data ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <SectionTitle icon={Truck} hue="coral">Vehicle schedule</SectionTitle>
            <p className="text-body text-label-secondary">
              Add every vehicle on the fleet, one at a time.
            </p>
          </div>
          <Button size="sm" onClick={() => setIsAddOpen(true)}>
            + Add vehicle
          </Button>
        </div>

        {deleteVehicle.isError && (
          <div className="mb-4">
            <Alert tone="danger">
              {getErrorMessage(deleteVehicle.error, "Could not remove this vehicle.")}
            </Alert>
          </div>
        )}

        {vehiclesQuery.isLoading && (
          <div className="flex justify-center py-10">
            <Spinner label="Loading vehicles…" />
          </div>
        )}

        {vehiclesQuery.isError && (
          <Alert tone="danger">
            {getErrorMessage(vehiclesQuery.error, "Could not load the vehicle schedule.")}
          </Alert>
        )}

        {vehiclesQuery.isSuccess && vehicles.length === 0 && (
          <EmptyState
            title="No vehicles yet"
            description="Add vehicle above to start building Vehicle Schedule.."
          />
        )}

        {vehiclesQuery.isSuccess && vehicles.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body">
              <thead className="border-b border-separator text-footnote text-label">
                <tr>
                  <th className="px-4 py-3 font-semibold">Make / model</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Cover</th>
                  <th className="px-4 py-3 font-semibold">Registration</th>
                  <th className="px-4 py-3 font-semibold">On cover</th>
                  <th className="px-4 py-3 font-semibold text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-separator">
                {vehicles.map((vehicle) => (
                  <tr key={vehicle.id}>
                    <td className="px-4 py-3 font-medium text-label">
                      {[vehicle.vehicle_make, vehicle.vehicle_model].filter(Boolean).join(" ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-label-secondary">{vehicle.vehicle_type}</td>
                    <td className="px-4 py-3 text-label-secondary">{vehicle.cover}</td>
                    <td className="px-4 py-3 text-label-secondary">{vehicle.registration_number || "—"}</td>
                    <td className="px-4 py-3 text-label-secondary">
                      {formatDate(vehicle.first_date_on_cover)} – {formatDate(vehicle.last_date_on_cover)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={deleteVehicle.isPending && deleteVehicle.variables === vehicle.id}
                        onClick={() => deleteVehicle.mutate(vehicle.id)}
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="flex justify-end">
        <Button disabled={vehicles.length === 0} onClick={onAdvance}>
          Next: Claims history →
        </Button>
      </div>

      <AddVehicleModal
        submissionId={submissionId}
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
      />
    </div>
  );
}
