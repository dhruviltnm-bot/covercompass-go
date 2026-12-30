import { useEffect } from "react";
import { Link } from "react-router-dom";
import type { NetworkInsurer, SubmissionAudience } from "@/api/types";
import { Checkbox, RadioGroup } from "@/components/Choice";
import { useIsAccountOwner } from "@/auth/useAccess";
import { useNetworkRecipients } from "@/features/network/useNetwork";
import { InsurerMark } from "@/features/network/InsurerMark";

/**
 * Who a broker's new submission goes to (2026-11-18, My Network): the insurers connected to their
 * brokerage, or insurers on Cover Compass. Since 2026-11-19 the second lists every insurer on Cover
 * Compass, all ticked to start, so the broker sees who will receive it and can untick any. With no
 * insurers connected yet, only the second reaches anyone, so it is said plainly.
 */
export function SendToChoice({
  value,
  onChange,
  insurerIds,
  onInsurerIdsChange,
}: {
  value: SubmissionAudience;
  onChange: (value: SubmissionAudience) => void;
  /** The insurers picked for "everyone"; null until the list has loaded (then all of them). */
  insurerIds: string[] | null;
  onInsurerIdsChange: (ids: string[]) => void;
}) {
  const recipients = useNetworkRecipients().data;
  const isOwner = useIsAccountOwner();
  const noNetwork = recipients?.connected.length === 0;
  // With nobody connected, "My network" would reach no one: start on every insurer instead.
  useEffect(() => {
    if (noNetwork) onChange("everyone");
  }, [noNetwork, onChange]);
  // Every insurer starts ticked.
  useEffect(() => {
    if (recipients && insurerIds === null) onInsurerIdsChange(recipients.insurers.map((i) => i.id));
  }, [recipients, insurerIds, onInsurerIdsChange]);
  if (!recipients) return null;
  const connected = recipients.connected;
  const names =
    connected.length === 0
      ? "No insurers are connected to your brokerage yet."
      : connected.map((c) => c.name).join(", ");
  const total = recipients.insurers.length;
  return (
    <div className="flex flex-col gap-3">
      <RadioGroup<SubmissionAudience>
        legend="Send to"
        hint={
          connected.length === 0 ? (
            <>
              {names}{" "}
              {isOwner ? (
                <Link to="/settings/my-network" className="font-medium text-accent-text hover:underline">
                  Connect insurers in My Network
                </Link>
              ) : (
                "Your account owner connects insurers in My Network."
              )}
            </>
          ) : undefined
        }
        value={value}
        onValueChange={onChange}
        options={[
          {
            value: "network",
            label: `My network (${connected.length} insurer${connected.length === 1 ? "" : "s"})`,
            description:
              connected.length === 0
                ? "Nobody would receive it until you connect an insurer."
                : `${names}. They get an alert and an email about your request for quote.`,
          },
          {
            value: "everyone",
            label: `Choose insurers on Cover Compass (${total} available)`,
            description: "See every insurer on Cover Compass, your network included, and pick who receives it.",
          },
        ]}
      />
      {value === "everyone" && (
        <InsurerPicker insurers={recipients.insurers} selected={insurerIds ?? []} onChange={onInsurerIdsChange} />
      )}
    </div>
  );
}

/** Every insurer on Cover Compass, your network first, each with a tick box. */
function InsurerPicker({
  insurers,
  selected,
  onChange,
}: {
  insurers: NetworkInsurer[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  if (insurers.length === 0) {
    return <p className="text-footnote text-label-secondary sm:ml-7">There are no insurers on Cover Compass yet.</p>;
  }
  const all = selected.length === insurers.length;
  return (
    <div className="rounded-card border border-separator sm:ml-7">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-separator px-4 py-2.5">
        <p className="text-footnote font-semibold text-label">
          Sending to {selected.length} of {insurers.length} insurer{insurers.length === 1 ? "" : "s"}
        </p>
        <button
          type="button"
          onClick={() => onChange(all ? [] : insurers.map((i) => i.id))}
          className="text-footnote font-medium text-accent-text hover:underline"
        >
          {all ? "Clear all" : "Select all"}
        </button>
      </div>
      <ul className="divide-y divide-separator">
        {insurers.map((insurer) => (
          <li key={insurer.id} className="px-4 py-3">
            <Checkbox
              checked={selected.includes(insurer.id)}
              onCheckedChange={(on) =>
                onChange(on ? [...selected, insurer.id] : selected.filter((id) => id !== insurer.id))
              }
              label={
                <span className="flex flex-wrap items-center gap-2">
                  <InsurerMark insurer={insurer} />
                  <span className="font-medium">{insurer.name}</span>
                  {insurer.connected && (
                    <span className="rounded-full bg-tint-accent px-2 py-0.5 text-caption font-medium text-accent-text">
                      In your network
                    </span>
                  )}
                </span>
              }
              description={insurer.location ?? undefined}
            />
          </li>
        ))}
      </ul>
      {selected.length === 0 && (
        <p role="alert" className="border-t border-separator px-4 py-2.5 text-footnote text-red-text">
          Choose at least one insurer to send it to.
        </p>
      )}
    </div>
  );
}
