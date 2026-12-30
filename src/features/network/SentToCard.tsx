import { Send } from "lucide-react";
import type { SubmissionSentTo } from "@/api/types";
import { Card } from "@/components/Card";
import { SectionTitle } from "@/components/Heading";
import { InsurerMark } from "@/features/network/InsurerMark";

const HOW: Record<SubmissionSentTo["send_to"], string> = {
  network: "Sent to the insurers in your network.",
  everyone: "Sent to every insurer on Cover Compass.",
  selected: "Sent to the insurers you chose on Cover Compass.",
  insurer: "Made by the insurer from documents you sent them.",
};

/**
 * The broker's "Sent for quotation to" card (2026-11-19): every insurer the submission went to,
 * with its town and whether it's in the brokerage's network, so the broker knows where their
 * documents are.
 */
export function SentToCard({ sentTo }: { sentTo: SubmissionSentTo }) {
  const recipients = sentTo.recipients ?? sentTo.insurers.map((name) => ({ id: name, name, connected: false, location: null, logo: null }));
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle icon={Send} hue="teal" level={3} trailing={<span className="text-footnote text-label-secondary">{recipients.length}</span>}>
        Sent for quotation to
      </SectionTitle>
      <p className="text-body text-label-secondary">
        {HOW[sentTo.send_to]} Each one gets your request for quote and can see this submission&rsquo;s documents.
      </p>
      {recipients.length ? (
        <ul className="divide-y divide-separator rounded-control border border-separator">
          {recipients.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
              <InsurerMark insurer={r} />
              <span className="min-w-0">
                <span className="block text-body font-medium text-label">{r.name}</span>
                {r.location && <span className="block text-footnote text-label-secondary">{r.location}</span>}
              </span>
              {r.connected && (
                <span className="ml-auto rounded-full bg-tint-accent px-2 py-0.5 text-caption font-medium text-accent-text">
                  In your network
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body text-label-secondary">No insurer has received it yet: none was connected when it was sent.</p>
      )}
    </Card>
  );
}
