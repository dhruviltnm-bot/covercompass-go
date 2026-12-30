import type { EmailTemplateKey } from "@/api/types";

export const EMAILS_PATH = "/emails";

export const TEMPLATE_OPTIONS: { value: EmailTemplateKey; label: string; description: string }[] = [
  { value: "quote_follow_up", label: "Quote follow-up", description: "Chase the client on quotes you've sent, listing a comparison's premiums." },
  { value: "insurer_shortlist", label: "Insurer shortlist", description: "Share the insurers from the client's Insurer Matching shortlist." },
  { value: "meeting_request", label: "Meeting request", description: "Ask for a call to review their cover." },
  { value: "blank", label: "Blank email", description: "Start from a greeting and your sign-off." },
];

export const TEMPLATE_LABEL = Object.fromEntries(TEMPLATE_OPTIONS.map((t) => [t.value, t.label])) as Record<EmailTemplateKey, string>;

/** Opens the email in the broker's own mail app, so it can really be sent. */
export function mailtoLink(to: string, subject: string, body: string): string {
  const recipients = to
    .split(/[,;]/)
    .map((a) => a.trim())
    .filter(Boolean)
    .map(encodeURIComponent)
    .join(",");
  return `mailto:${recipients}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** New email for a client (and a comparison), e.g. from the client's page. */
export function newEmailLink(options: { clientId?: string | null; placementId?: string | null; template?: EmailTemplateKey } = {}): string {
  const params = new URLSearchParams();
  if (options.clientId) params.set("client", options.clientId);
  if (options.placementId) params.set("comparison", options.placementId);
  if (options.template) params.set("template", options.template);
  const query = params.toString();
  return `${EMAILS_PATH}/new${query ? `?${query}` : ""}`;
}
