import { z } from "zod";

export const vehicleFormSchema = z.object({
  vehicle_type: z.string().min(1, "Vehicle type is required"),
  cover: z.string().min(1, "Cover is required"),
  vehicle_make: z.string().optional(),
  vehicle_model: z.string().optional(),
  registration_number: z.string().optional(),
  vin: z.string().optional(),
  first_date_on_cover: z.string().optional(),
  last_date_on_cover: z.string().optional(),
});

export type VehicleFormValues = z.infer<typeof vehicleFormSchema>;
