import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Contact, FileSearch, LayoutTemplate, Play } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { BackLink } from "@/components/layout/BackLink";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Select } from "@/components/Select";
import { Alert } from "@/components/Alert";
import { FileDropzone } from "@/components/FileDropzone";
import { UploadList } from "@/components/UploadList";
import { useDemoBrokers } from "@/features/fleet-submission/hooks/useDemoBrokers";
import { useTemplates } from "@/features/fact-finder-autofill/useFactFinders";
import { StepHeading } from "@/features/fleet-submission/steps/CompanyDetailsStep";
import { useCreateComparison } from "@/features/fact-finder-checker/useComparisons";
import { QUESTION_LIST_ACCEPT, FACT_FINDER_CHECKER_PATH } from "@/features/fact-finder-checker/comparisonModel";
import { formatBytes } from "@/lib/utils";
import { getErrorMessage } from "@/lib/errors";

const schema = z.object({
  brokerId: z.string().min(1, "Choose a broker."),
  templateId: z.string().min(1, "Choose the template to check against."),
});
type FormValues = z.infer<typeof schema>;

/** Passed to the comparison page when the upload or the run failed after the comparison was created. */
export interface NewComparisonState {
  uploadError?: string;
  runError?: string;
}

/**
 * `/fact-finder-checker/new` — Screen 1 of a Fact Finder check (2026-11-20, as on the live platform,
 * demo guide §6e): the same broker picker as the desk's new submission (the demo's broker accounts),
 * the template to check against (Go only: the organisation's own fact finder templates, the default
 * one first), and the Fact Finder. The comparison is named after the file. "Compare" creates the
 * comparison, uploads the file and starts the run in one go, so there's only one upload.
 *
 * `broker_contact_id` is the broker's user id.
 */
export default function NewComparisonPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [fileMissing, setFileMissing] = useState(false);
  const brokers = useDemoBrokers(true);
  const templatesQuery = useTemplates();
  const create = useCreateComparison();

  const brokerOptions = brokers.map((broker) => ({
    value: broker.id,
    label: broker.companyName?.trim() ? `${broker.name} — ${broker.companyName.trim()}` : broker.name,
  }));
  const templates = templatesQuery.data?.items ?? [];
  const templateOptions = templates.map((t) => ({
    value: t.id,
    label: t.is_default ? `${t.name} (default)` : t.name,
  }));
  const defaultTemplateId = (templates.find((t) => t.is_default) ?? templates[0])?.id ?? "";

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { brokerId: "", templateId: "" },
  });
  // The default template, once the list has loaded.
  useEffect(() => {
    if (defaultTemplateId && !getValues("templateId")) setValue("templateId", defaultTemplateId);
  }, [defaultTemplateId, getValues, setValue]);

  const onSubmit = (values: FormValues) => {
    if (!file) {
      setFileMissing(true);
      return;
    }
    create.mutate(
      {
        payload: {
          broker_contact_id: values.brokerId,
          template_id: values.templateId,
          // The API requires a name; the Fact Finder's file name stands in for it.
          insured_company_name: fileNameWithoutExtension(file.name),
        },
        file,
      },
      {
        onSuccess: ({ comparison, uploadError, runError }) => {
          const state: NewComparisonState = {
            uploadError: uploadError
              ? getErrorMessage(uploadError, "The file didn't upload.")
              : undefined,
            runError: runError
              ? getErrorMessage(runError, "The comparison didn't start.")
              : undefined,
          };
          navigate(`${FACT_FINDER_CHECKER_PATH}/${comparison.id}`, { replace: true, state });
        },
      },
    );
  };

  return (
    <AppShell title="New comparison">
      <div className="flex flex-col gap-6">
        <BackLink label="Fact Finder Checker" onClick={() => navigate(FACT_FINDER_CHECKER_PATH)} />
        <PageHeader
          className="mb-0"
          title="New comparison"
          description="Choose the broker and the template, then upload their fact finder to check it against your template."
        />
        <Card className="flex flex-col gap-6 md:p-7">
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
            <StepHeading
              icon={Contact}
              hue="plum"
              title="Select broker"
              description="Choose the broker whose Fact Finder you're comparing."
            />
            <div className="rounded-card border border-separator bg-bg-elevated p-5">
              <Select
                label="Broker"
                required
                placeholder={brokerOptions.length ? "Choose a broker…" : "No brokers set up yet"}
                error={errors.brokerId?.message}
                options={brokerOptions}
                {...register("brokerId")}
              />
            </div>

            <StepHeading
              icon={LayoutTemplate}
              hue="accent"
              title="Template to check against"
              description="Every question in their Fact Finder is compared with this template's questions."
            />
            <div className="rounded-card border border-separator bg-bg-elevated p-5">
              {templatesQuery.isSuccess && templates.length === 0 ? (
                <Alert tone="warning" title="No fact finder templates yet">
                  Add one in Settings first, then come back to check a Fact Finder against it.
                </Alert>
              ) : (
                <Select
                  label="Template"
                  required
                  placeholder={templatesQuery.isPending ? "Loading templates…" : "Choose a template…"}
                  error={errors.templateId?.message}
                  options={templateOptions}
                  {...register("templateId")}
                />
              )}
            </div>

            <StepHeading
              icon={FileSearch}
              hue="accent"
              title="Fact Finder to compare"
              description="The broker's Fact Finder: PDF (scans are read too), Word .docx, Excel .xlsx or CSV."
            />
            {file ? (
              <UploadList
                label="Fact Finder"
                items={[
                  {
                    id: file.name,
                    name: file.name,
                    meta: formatBytes(file.size),
                    action: (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive-plain"
                        onClick={() => setFile(null)}
                      >
                        Remove
                      </Button>
                    ),
                  },
                ]}
              />
            ) : (
              <div className="flex flex-col gap-1.5">
                <FileDropzone
                  compact
                  multiple={false}
                  accept={QUESTION_LIST_ACCEPT}
                  title="Drop the Fact Finder here"
                  hint="PDF, .docx, .xlsx or CSV · one file"
                  onFilesSelected={(picked) => {
                    setFile(picked[0] ?? null);
                    setFileMissing(false);
                  }}
                />
                {fileMissing ? (
                  <p role="alert" className="text-footnote text-red-text">
                    Add the Fact Finder to compare.
                  </p>
                ) : null}
              </div>
            )}

            {create.isError ? (
              <Alert tone="danger" title="The comparison wasn't created">
                {getErrorMessage(create.error)}
              </Alert>
            ) : null}
            <div className="flex justify-end gap-3 border-t border-separator pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate(FACT_FINDER_CHECKER_PATH)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={create.isPending} leadingIcon={<Play aria-hidden />}>
                Compare
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}

/** "S&R Pearson Fact Finder.pdf" → "S&R Pearson Fact Finder", capped at the API's 255 characters. */
function fileNameWithoutExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return (dot > 0 ? name.slice(0, dot) : name).trim().slice(0, 255) || "Fact Finder comparison";
}
