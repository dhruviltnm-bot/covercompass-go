/**
 * Email Integration (2026-11-17), from the original Cover Compass: its three templates (Insurer
 * Shortlist, Quote Follow-up, Meeting Request), filled in from the client, a quote comparison and
 * the client's last insurer match. The demo records each email as sent; nothing is really emailed.
 */
import type { Client, EmailDraft, EmailTemplateKey, InsurerMatchResult, Placement } from "@/api/types";

export const EMAIL_TEMPLATE_LABEL: Record<EmailTemplateKey, string> = {
  quote_follow_up: "Quote follow-up",
  insurer_shortlist: "Insurer shortlist",
  meeting_request: "Meeting request",
  blank: "Blank email",
};

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** The insurers in a comparison, each with its premium, as bullet lines. */
function quoteLines(placement: Placement): string[] {
  return placement.insurers
    .filter((i) => !i.is_expiring)
    .map((i) => `- ${i.name}${i.premium ? `: ${i.premium}` : ""}`);
}

/** The shortlisted insurers from the client's last match, or else the three best matches. */
function shortlistLines(match: InsurerMatchResult | null): string[] {
  if (!match) return [];
  const chosen = match.matches.filter((m) => m.shortlisted);
  const list = (chosen.length ? chosen : [...match.matches].sort((a, b) => b.match_score - a.match_score).slice(0, 3)).map(
    (m) => `- ${m.underwriter_name} (${m.coverage_category}), ${m.match_score}% match`,
  );
  return list;
}

export function draftEmail(
  template: EmailTemplateKey,
  context: { client: Client | null; placement: Placement | null; match: InsurerMatchResult | null; brokerName: string; brokerTitle: string },
): EmailDraft {
  const { client, placement, match, brokerName, brokerTitle } = context;
  const name = client?.client_name ?? placement?.client_name ?? "[client name]";
  const to = client?.contact_email ?? "";
  const signOff = `Kind regards,\n${brokerName}\n${brokerTitle}`;
  const renewal = formatDate(client?.renewal_date ?? placement?.renewal_date ?? null);

  switch (template) {
    case "insurer_shortlist": {
      const lines = shortlistLines(match);
      return {
        to,
        subject: `Insurance options for ${name}`,
        body: [
          `Dear ${name},`,
          "",
          "Based on our analysis of your requirements, I'm pleased to share a shortlist of insurers that match your needs:",
          "",
          ...(lines.length ? lines : ["- [Run Insurer Matching for this client, or list the insurers here]"]),
          "",
          "Each of these insurers was chosen for:",
          "- Their appetite for your sector",
          "- Competitive premium rates",
          "- Strong financial ratings",
          "- Cover that fits your requirements",
          "",
          "I'd be happy to go through these options with you. Please let me know when you're free for a call.",
          "",
          signOff,
        ].join("\n"),
      };
    }
    case "quote_follow_up": {
      const lines = placement ? quoteLines(placement) : [];
      return {
        to,
        subject: `Following up on your insurance quotes${renewal ? ` for renewal on ${renewal}` : ""}`,
        body: [
          `Dear ${name},`,
          "",
          "I wanted to follow up on the insurance quotes we discussed.",
          ...(lines.length ? ["", "The quotes we've received are:", ...lines] : []),
          "",
          "Have you had a chance to review them? I'm happy to answer any questions about:",
          "- What each policy covers",
          "- How the premiums are made up",
          "- The policy terms and conditions",
          "- The next steps",
          ...(renewal ? ["", `Your cover renews on ${renewal}, so it would help to agree the way forward before then.`] : []),
          "",
          "Please don't hesitate to get in touch if anything needs clarifying.",
          "",
          signOff,
        ].join("\n"),
      };
    }
    case "meeting_request":
      return {
        to,
        subject: "Let's discuss your insurance needs",
        body: [
          `Dear ${name},`,
          "",
          "I hope you're well. I'd like to arrange a short meeting to talk about your insurance requirements and how we can best help.",
          "",
          "When we meet, we can cover:",
          "- Your current cover and any gaps",
          "- What the market is offering at the moment",
          "- Recommendations tailored to your business",
          "",
          "Would you be free for a 30-minute call this week? I'm flexible on timing.",
          "",
          "I look forward to hearing from you.",
          "",
          signOff,
        ].join("\n"),
      };
    default:
      return { to, subject: "", body: `Dear ${name},\n\n\n\n${signOff}` };
  }
}
