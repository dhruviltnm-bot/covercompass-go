import { Check, Clock, MailPlus, X, type LucideIcon } from "lucide-react";
import type { NetworkStatus } from "@/api/types";
import { cn } from "@/lib/cn";
import { PILL } from "@/features/insurer-matching/insurerMatchingModel";

/** My Network's connection statuses (2026-11-18): label, colour and glyph. */
const NETWORK_STATUS: Record<
  NetworkStatus,
  { label: string; className: string; icon: LucideIcon }
> = {
  connected: {
    label: "Connected",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
    icon: Check,
  },
  pending: {
    label: "Awaiting insurer",
    className: "border-amber-200 bg-amber-50 text-amber-800",
    icon: Clock,
  },
  invited: {
    label: "Invited to join",
    className: "border-sky-200 bg-sky-50 text-sky-800",
    icon: MailPlus,
  },
  declined: { label: "Declined", className: "border-rose-200 bg-rose-50 text-rose-700", icon: X },
};

export function NetworkStatusPill({ status }: { status: NetworkStatus }) {
  const meta = NETWORK_STATUS[status];
  const Icon = meta.icon;
  return (
    <span className={cn(PILL, "whitespace-nowrap", meta.className)}>
      <Icon className="mr-1 size-3" aria-hidden />
      {meta.label}
    </span>
  );
}
