import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, RotateCcw, Send } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { TextArea } from "@/components/TextArea";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import type { EmailTemplateKey } from "@/api/types";
import { useClients } from "@/features/clients/useClients";
import { usePlacements } from "@/features/quote-comparison/usePlacements";
import { insurerNames } from "@/features/quote-comparison/placementModel";
import { useDraftEmail, useSendEmail } from "@/features/emails/useEmails";
import { EMAILS_PATH, TEMPLATE_OPTIONS, mailtoLink } from "@/features/emails/emailModel";

const NONE = "";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Selection {
  template: EmailTemplateKey;
  clientId: string;
  placementId: string;
}

function isTemplate(value: string | null): value is EmailTemplateKey {
  return TEMPLATE_OPTIONS.some((t) => t.value === value);
}

/**
 * `/emails/new` (2026-11-17): choose the client, a template and (for a quote follow-up) the
 * comparison; the email is filled in from them and can be edited before sending. `?client=`,
 * `?comparison=` and `?template=` preselect, e.g. from a client's or a comparison's page.
 */
export default function NewEmailPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const clients = useClients();
  const placements = usePlacements();
  const draft = useDraftEmail();
  const send = useSendEmail();
  const showToast = useToast();

  const [selection, setSelection] = useState<Selection>(() => {
    const template = params.get("template");
    return {
      template: isTemplate(template) ? template : "quote_follow_up",
      clientId: params.get("client") ?? NONE,
      placementId: params.get("comparison") ?? NONE,
    };
  });
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [edited, setEdited] = useState(false);
  const [stale, setStale] = useState(false);
  const [tried, setTried] = useState(false);

  const client = clients.data?.items.find((c) => c.id === selection.clientId) ?? null;
  const comparisons = useMemo(() => {
    const all = placements.data?.items ?? [];
    return client ? all.filter((p) => p.client_name.toLowerCase() === client.client_name.toLowerCase()) : all;
  }, [placements.data, client]);

  const refill = (next: Selection) => {
    draft.mutate(
      { template: next.template, client_id: next.clientId || null, placement_id: next.placementId || null },
      {
        onSuccess: (d) => {
          setTo(d.to);
          setSubject(d.subject);
          setBody(d.body);
          setEdited(false);
          setStale(false);
        },
      },
    );
  };

  // Fill in the email once, from whatever the link preselected.
  const filled = useRef(false);
  useEffect(() => {
    if (filled.current) return;
    filled.current = true;
    refill(selection);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** A new choice refills the email, unless the broker has edited it: then it offers to. */
  const choose = (patch: Partial<Selection>) => {
    const next = { ...selection, ...patch };
    if (patch.clientId !== undefined && patch.clientId !== selection.clientId) {
      const stillFits = (placements.data?.items ?? []).find((p) => p.id === next.placementId);
      const newClient = clients.data?.items.find((c) => c.id === next.clientId);
      if (stillFits && newClient && stillFits.client_name.toLowerCase() !== newClient.client_name.toLowerCase()) next.placementId = NONE;
    }
    setSelection(next);
    if (edited) setStale(true);
    else refill(next);
  };

  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setEdited(true);
  };

  const recipients = to.split(/[,;]/).map((a) => a.trim()).filter(Boolean);
  const errors = {
    to: !recipients.length ? "Enter who the email is to." : recipients.every((a) => EMAIL_PATTERN.test(a)) ? undefined : "Check the email address.",
    subject: subject.trim() ? undefined : "Add a subject.",
    body: body.trim() ? undefined : "Write the email.",
  };
  const valid = !errors.to && !errors.subject && !errors.body;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!valid) return;
    send.mutate(
      { template: selection.template, client_id: selection.clientId || null, placement_id: selection.placementId || null, to, subject, body },
      {
        onSuccess: () => {
          showToast("Email recorded");
          navigate(EMAILS_PATH);
        },
      },
    );
  };

  const template = TEMPLATE_OPTIONS.find((t) => t.value === selection.template);

  return (
    <AppShell title="New email">
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <Link to={EMAILS_PATH} className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden /> Emails
        </Link>
        <PageTitle title="New email" description="Choose the client and a template. The email is filled in for you to check and edit before you send it." />

        <Card className="flex flex-col gap-5 md:p-7">
          <div className="grid gap-4 md:grid-cols-3">
            <Select
              label="Client"
              placeholder={clients.isLoading ? "Loading clients…" : undefined}
              value={selection.clientId}
              onChange={(e) => choose({ clientId: e.target.value })}
              options={[
                { value: NONE, label: "No client" },
                ...[...(clients.data?.items ?? [])]
                  .sort((a, b) => a.client_name.localeCompare(b.client_name))
                  .map((c) => ({ value: c.id, label: c.client_name })),
              ]}
            />
            <Select
              label="Template"
              value={selection.template}
              onChange={(e) => choose({ template: e.target.value as EmailTemplateKey })}
              options={TEMPLATE_OPTIONS.map((t) => ({ value: t.value, label: t.label }))}
              helperText={template?.description}
            />
            {selection.template === "quote_follow_up" && (
              <Select
                label="Quote comparison"
                value={selection.placementId}
                onChange={(e) => choose({ placementId: e.target.value })}
                options={[
                  { value: NONE, label: comparisons.length ? "Don't list quotes" : "No comparisons for this client" },
                  ...comparisons.map((p) => ({ value: p.id, label: `${p.reference} · ${insurerNames(p)}` })),
                ]}
                helperText="Lists each insurer's premium in the email."
              />
            )}
          </div>

          {stale && (
            <Alert tone="info">
              <span className="flex flex-wrap items-center justify-between gap-3">
                <span>Your edits are kept. Refill the email to use the new choice instead.</span>
                <Button type="button" size="sm" variant="secondary" leadingIcon={<RotateCcw aria-hidden />} loading={draft.isPending} onClick={() => refill(selection)}>
                  Refill from template
                </Button>
              </span>
            </Alert>
          )}
          {draft.isError && <Alert tone="danger">{getErrorMessage(draft.error, "Could not fill in the template.")}</Alert>}

          <TextField
            label="To"
            required
            type="email"
            multiple
            value={to}
            onChange={(e) => edit(setTo)(e.target.value)}
            placeholder="name@example.co.uk"
            helperText={client && !client.contact_email ? "This client has no contact email. Add one from their page, or type it here." : "Separate several addresses with commas."}
            error={tried ? errors.to : undefined}
          />
          <TextField label="Subject" required value={subject} onChange={(e) => edit(setSubject)(e.target.value)} error={tried ? errors.subject : undefined} />
          <TextArea label="Message" required rows={16} value={body} onChange={(e) => edit(setBody)(e.target.value)} error={tried ? errors.body : undefined} />

          <Alert tone="info">
            This is a demo: Send records the email in Cover Compass Go but doesn't email anyone. To send it for real, use Open in email app.
          </Alert>
          {send.isError && <Alert tone="danger">{getErrorMessage(send.error, "Could not record the email.")}</Alert>}

          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => navigate(EMAILS_PATH)}>
              Cancel
            </Button>
            {valid ? (
              <Button variant="secondary" asChild>
                <a href={mailtoLink(to, subject, body)}>
                  <ExternalLink aria-hidden /> Open in email app
                </a>
              </Button>
            ) : (
              <Button type="button" variant="secondary" leadingIcon={<ExternalLink aria-hidden />} onClick={() => setTried(true)}>
                Open in email app
              </Button>
            )}
            <Button type="submit" loading={send.isPending} leadingIcon={<Send aria-hidden />}>
              Send
            </Button>
          </div>
        </Card>
      </form>
    </AppShell>
  );
}
