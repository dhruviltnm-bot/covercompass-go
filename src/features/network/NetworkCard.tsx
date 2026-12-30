import { Link } from "react-router-dom";
import { ChevronRight, Network } from "lucide-react";
import { useNetwork } from "@/features/network/useNetwork";

/**
 * My Network's entry at the top of Settings (2026-11-18), for the account owner: what it's for, and
 * how many insurers (or brokerages) are connected or waiting.
 */
export function NetworkCard({ side }: { side: "broker" | "underwriter" }) {
  const connections = useNetwork().data?.connections ?? [];
  const connected = connections.filter((c) => c.status === "connected").length;
  const waiting = connections.filter(
    (c) => c.status === "pending" || c.status === "invited",
  ).length;
  const noun = side === "broker" ? "insurer" : "brokerage";
  const summary = [
    `${connected} ${noun}${connected === 1 ? "" : "s"} connected`,
    waiting
      ? side === "broker"
        ? `${waiting} waiting to accept or join`
        : `${waiting} request${waiting === 1 ? "" : "s"} to answer`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Link
      to="/settings/my-network"
      className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-4 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] transition-colors hover:border-sky-300"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint-indigo text-indigo-text">
        <Network className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-slate-900">My Network</span>
        <span className="block text-xs text-slate-500">
          {side === "broker"
            ? "Connect with insurers you already work with so they can receive your requests for submissions directly."
            : "Brokers who connect with you send their requests for quote straight to your desk."}
        </span>
        <span className="mt-1 block text-xs font-medium text-slate-700">{summary}</span>
      </span>
      <ChevronRight
        className="size-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}
