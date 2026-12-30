import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink, Mail, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { EmptyState } from "@/components/EmptyState";
import { Modal, ModalActions } from "@/components/Modal";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/utils";
import type { SentEmail } from "@/api/types";
import { PANEL } from "@/features/insurer-matching/insurerMatchingModel";
import { useDeleteEmail, useEmails } from "@/features/emails/useEmails";
import { useAreaAccess } from "@/auth/useAccess";
import {
  EMAILS_PATH,
  TEMPLATE_LABEL,
  TEMPLATE_OPTIONS,
  mailtoLink,
  newEmailLink,
} from "@/features/emails/emailModel";

const TH = "px-4 py-3 text-left text-xs font-medium text-slate-500";

/**
 * `/emails` (2026-11-17), from the original Cover Compass's Email Integration: write client emails
 * from templates and keep a record of them. The demo records each email but never sends it; "Open
 * in email app" hands it to the broker's own mail app to send for real.
 */
export default function EmailsPage() {
  const { canEdit } = useAreaAccess("emails");
  const navigate = useNavigate();
  const query = useEmails();
  const remove = useDeleteEmail();
  const showToast = useToast();
  const [viewing, setViewing] = useState<SentEmail | null>(null);
  const items = query.data?.items ?? [];

  return (
    <AppShell title="Emails">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Emails"
          description="Write to clients from a template filled in with their details, quotes and insurer shortlist, and keep a record of what you sent."
          actions={
            canEdit && (
              <Button
                leadingIcon={<Plus aria-hidden />}
                onClick={() => navigate(`${EMAILS_PATH}/new`)}
              >
                New email
              </Button>
            )
          }
        />

        {canEdit && (
          <ul className="grid gap-3 md:grid-cols-3">
            {TEMPLATE_OPTIONS.filter((t) => t.value !== "blank").map((t) => (
              <li key={t.value}>
                <button
                  type="button"
                  onClick={() => navigate(newEmailLink({ template: t.value }))}
                  className="flex h-full w-full gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-sky-300 hover:bg-sky-50/40"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-accent-text">
                    <Mail className="size-[18px]" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-xs font-semibold text-slate-900">{t.label}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{t.description}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {query.isLoading && <Spinner label="Loading emails…" />}
        {query.isError && (
          <Alert tone="danger">{getErrorMessage(query.error, "Could not load the emails.")}</Alert>
        )}
        {query.data && (
          <section className={cn(PANEL, "overflow-hidden")}>
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-sm font-bold text-slate-900">Sent emails</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Newest first. In this demo, emails are recorded here but not actually sent.
              </p>
            </div>
            {items.length === 0 ? (
              <EmptyState
                icon={Mail}
                title="No emails yet"
                description="Choose New email, or start from one of the templates above."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className={TH}>Subject</th>
                      <th className={TH}>To</th>
                      <th className={TH}>Client</th>
                      <th className={TH}>Template</th>
                      <th className={TH}>Sent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((e) => (
                      <tr key={e.id} className="transition-colors hover:bg-slate-50/60">
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => setViewing(e)}
                            className="max-w-[24rem] truncate text-left font-medium text-slate-900 hover:underline"
                          >
                            {e.subject}
                          </button>
                        </td>
                        <td className="max-w-[14rem] truncate px-4 py-3.5 text-slate-700">
                          {e.to}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">
                          {e.client_name ?? <span className="text-slate-400">—</span>}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">
                          {TEMPLATE_LABEL[e.template]}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">
                          {formatDateTime(e.sent_at)} · {e.sent_by}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>

      <Modal
        open={viewing !== null}
        onClose={() => setViewing(null)}
        title={viewing?.subject ?? ""}
        size="lg"
      >
        {viewing && (
          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
              <dt className="text-slate-500">To</dt>
              <dd className="text-slate-900">{viewing.to}</dd>
              <dt className="text-slate-500">Sent</dt>
              <dd className="text-slate-900">
                {formatDateTime(viewing.sent_at)} by {viewing.sent_by}
              </dd>
              {viewing.client_name && (
                <>
                  <dt className="text-slate-500">Client</dt>
                  <dd className="text-slate-900">{viewing.client_name}</dd>
                </>
              )}
            </dl>
            <pre className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-4 font-sans text-sm text-slate-800">
              {viewing.body}
            </pre>
            {remove.isError && (
              <Alert tone="danger">
                {getErrorMessage(remove.error, "Could not delete the email.")}
              </Alert>
            )}
            <ModalActions>
              {canEdit && (
                <Button
                  variant="destructive-plain"
                  leadingIcon={<Trash2 aria-hidden />}
                  loading={remove.isPending}
                  className="mr-auto"
                  onClick={() =>
                    remove.mutate(viewing.id, {
                      onSuccess: () => {
                        setViewing(null);
                        showToast("Email removed from the record");
                      },
                    })
                  }
                >
                  Delete
                </Button>
              )}
              <Button variant="secondary" asChild>
                <a href={mailtoLink(viewing.to, viewing.subject, viewing.body)}>
                  <ExternalLink aria-hidden /> Open in email app
                </a>
              </Button>
              <Button onClick={() => setViewing(null)}>Close</Button>
            </ModalActions>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
