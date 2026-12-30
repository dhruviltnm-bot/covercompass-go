import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { CoverCheck, CoverPolicy } from "@/api/types";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Disclosure } from "@/components/Content";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { COVER_CONFIG, coverLabel, money, policyProblems } from "@/lib/coverAdequacy";
import { PolicyDrop } from "@/features/cover-adequacy/PolicyFiles";
import {
  useAddCoverDocuments,
  useConfirmPolicies,
  useSavePolicies,
} from "@/features/cover-adequacy/useCoverChecks";

const COVER_OPTIONS = [
  ...COVER_CONFIG.covers.map((c) => ({ value: c.key, label: c.label })),
  { value: "other", label: "Other cover" },
];

/** A policy while it's being edited: its money and lists as typed. */
interface Draft extends CoverPolicy {
  limitText: string;
  extensionsText: string;
}

const toDraft = (p: CoverPolicy): Draft => ({
  ...p,
  limitText: p.limit === null ? "" : p.limit.toLocaleString("en-GB"),
  extensionsText: p.extensions.join(", "),
});

function fromDraft({ limitText, extensionsText, ...p }: Draft): CoverPolicy {
  const digits = limitText.replace(/[£,\s]/g, "");
  const typed = digits === "" ? null : Number(digits);
  return {
    ...p,
    // Not a number: kept as 0 so it's reported rather than quietly dropped.
    limit: typed === null ? null : Number.isFinite(typed) ? typed : 0,
    extensions: extensionsText.split(",").map((e) => e.trim()).filter(Boolean),
  };
}

/** Check the policies: one collapsed row each, opened to correct it. Nothing is scored until confirmed. */
export function PolicyReview({ check, canEdit }: { check: CoverCheck; canEdit: boolean }) {
  const confirm = useConfirmPolicies(check.id);
  const save = useSavePolicies(check.id);
  const addDocuments = useAddCoverDocuments(check.id);
  const showToast = useToast();
  const [drafts, setDrafts] = useState(() => check.policies.map(toDraft));
  const [tried, setTried] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const policies = drafts.map(fromDraft);
  const unfinished = policies.filter((p) => policyProblems(p).length > 0);
  const busy = confirm.isPending || save.isPending || addDocuments.isPending;
  const error = confirm.error ?? save.error ?? addDocuments.error;

  const change = (id: string, patch: Partial<Draft>) =>
    setDrafts((all) => all.map((d) => (d.id === id ? { ...d, ...patch, example: false } : d)));

  const addPolicy = () => {
    const id = crypto.randomUUID();
    setDrafts((all) => [
      ...all,
      toDraft({ id, document_id: null, document_name: null, cover: null, insurer: "", limit: null, extensions: [], start_date: null, expiry_date: null, example: false }),
    ]);
    setOpen(id);
  };

  const submit = () => {
    setTried(true);
    if (!policies.length) return;
    if (unfinished.length) {
      setOpen(unfinished[0].id);
      return;
    }
    confirm.mutate(policies);
  };

  return (
    <>
      <Card className="flex flex-col gap-4 md:p-7">
        <div>
          <h2 className="text-title-3 text-label">Check the policies</h2>
          <p className="mt-1 text-body text-label-secondary">
            Make sure each one matches the document, then see the score.
            {drafts.some((d) => d.example) && " Details marked Example are demo values: check them against the document."}
          </p>
        </div>

        <ul aria-label="Policies" className="flex flex-col gap-3">
          {drafts.map((d, i) => {
            const policy = policies[i];
            const problems = policyProblems(policy);
            return (
              <li key={d.id} id={`policy-${d.id}`}>
                <Disclosure
                  open={open === d.id}
                  onOpenChange={(isOpen) => setOpen(isOpen ? d.id : null)}
                  summary={
                    <span className="flex min-w-0 flex-col">
                      <span>
                        {d.cover ? coverLabel(d.cover) : "Choose the type of cover"}
                        {policy.limit ? <span className="font-normal text-label-secondary"> · {money(policy.limit)}</span> : null}
                      </span>
                      <span className="truncate text-footnote font-normal text-label-secondary">
                        {[d.insurer || "Insurer not given", d.document_name ?? "Added by you", d.example && "Example"].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  }
                  trailing={
                    problems.length > 0 ? (
                      <span className="text-footnote font-medium text-orange-text">To finish</span>
                    ) : undefined
                  }
                >
                  <div className="grid gap-4 pt-2 md:grid-cols-2">
                    <Select
                      id={`cover-${d.id}`}
                      label="Type of cover"
                      placeholder="Choose…"
                      options={COVER_OPTIONS}
                      value={d.cover ?? ""}
                      disabled={!canEdit}
                      onChange={(e) => change(d.id, { cover: e.target.value || null })}
                    />
                    <TextField
                      id={`insurer-${d.id}`}
                      label="Insurer"
                      value={d.insurer}
                      disabled={!canEdit}
                      onChange={(e) => change(d.id, { insurer: e.target.value })}
                    />
                    <TextField
                      id={`limit-${d.id}`}
                      label="Limit (£)"
                      inputMode="numeric"
                      value={d.limitText}
                      disabled={!canEdit}
                      onChange={(e) => change(d.id, { limitText: e.target.value })}
                      placeholder="e.g. 1,000,000"
                    />
                    <TextField
                      id={`extensions-${d.id}`}
                      label="Key extras"
                      value={d.extensionsText}
                      disabled={!canEdit}
                      onChange={(e) => change(d.id, { extensionsText: e.target.value })}
                      helperText="Separate with commas."
                    />
                    <TextField
                      id={`start-${d.id}`}
                      label="Start date"
                      type="date"
                      value={d.start_date ?? ""}
                      disabled={!canEdit}
                      onChange={(e) => change(d.id, { start_date: e.target.value || null })}
                    />
                    <TextField
                      id={`expiry-${d.id}`}
                      label="Expiry date"
                      type="date"
                      value={d.expiry_date ?? ""}
                      disabled={!canEdit}
                      onChange={(e) => change(d.id, { expiry_date: e.target.value || null })}
                    />
                  </div>
                  {tried && problems.length > 0 && (
                    <p role="alert" className="mt-3 text-footnote text-red-text">
                      {problems.join(" ")}
                    </p>
                  )}
                  {canEdit && (
                    <div className="mt-3 flex justify-end">
                      <Button
                        size="sm"
                        variant="destructive-plain"
                        leadingIcon={<Trash2 aria-hidden />}
                        onClick={() => setDrafts((all) => all.filter((x) => x.id !== d.id))}
                      >
                        Remove this cover
                      </Button>
                    </div>
                  )}
                </Disclosure>
              </li>
            );
          })}
        </ul>
        {canEdit && (
          <div>
            <Button variant="plain" leadingIcon={<Plus aria-hidden />} onClick={addPolicy}>
              Add a cover
            </Button>
          </div>
        )}
        {tried && !policies.length && <Alert tone="warning">Add at least one cover.</Alert>}
        {error && <Alert tone="danger">{getErrorMessage(error, "Could not save the policies.")}</Alert>}
        {canEdit && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-separator pt-4">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => save.mutate(policies, { onSuccess: () => showToast("Saved for later") })}
            >
              Save for later
            </Button>
            <Button loading={confirm.isPending} disabled={busy} onClick={submit}>
              Confirm and see the score
            </Button>
          </div>
        )}
      </Card>
      {canEdit && (
        <Disclosure summary="Add more documents">
          <PolicyDrop
            title="Drop more policies or schedules here"
            existing={check.documents}
            disabled={busy}
            onAdd={(documents) => addDocuments.mutate({ policies, documents })}
          />
        </Disclosure>
      )}
    </>
  );
}
