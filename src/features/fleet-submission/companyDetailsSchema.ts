import { z } from "zod";

export const companyDetailsSchema = z.object({
  organisationName: z.string().optional(),
  organisationReference: z.string().optional(),
  brokerOptionId: z.string().optional(),
});

export type CompanyDetailsFormValues = z.infer<typeof companyDetailsSchema>;

/**
 * What `CompanyDetailsStep` actually emits on submit — resolved from the single `brokerOptionId`
 * selection into whichever one of the two underlying `Submission` fields applies (never both):
 * `brokerId` when a real, login-capable broker `User` was picked (ownership — that broker can see
 * the submission themselves, ADR-0004), or `brokerContactId` when a Broker Directory contact was
 * picked (attribution only — `src/features/brokers/`'s combined "Broker" option list, see
 * `CompanyDetailsStep.tsx`'s own doc comment for why these live in one picker).
 */
export interface CompanyDetailsSubmission {
  organisationName?: string;
  organisationReference?: string;
  brokerId?: string;
  brokerContactId?: string;
}
