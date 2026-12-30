/**
 * My Network (2026-11-18, project owner): a brokerage's own panel of insurers. The broker's account
 * owner connects the insurers (underwriter organisations) they already deal with:
 *
 * - an insurer already on Cover Compass gets a connection request, which its account owner accepts
 *   or declines;
 * - an insurer not on Cover Compass gets an invitation to sign up (a new underwriter organisation,
 *   as the platform admin makes one), and is connected as soon as its owner joins.
 *
 * A broker's submissions go to the insurers connected to their brokerage, and, if the broker
 * chooses, to every insurer on Cover Compass (`DbSubmission.recipients`). Pure: no storage here.
 */
import type { NetworkStatus } from "@/api/types";
import type { Root } from "@/mock/db";

export interface DbConnection {
  id: string;
  broker_firm_id: string;
  insurer_firm_id: string;
  /** Who the broker asked: an underwriter's email, or the address the sign-up invite went to. */
  contact_email: string;
  /** What the broker called the insurer, shown until an invited insurer names its organisation. */
  insurer_label: string | null;
  status: NetworkStatus;
  requested_by: string;
  requested_at: string;
  responded_at: string | null;
}

/** The example brokerage starts connected to the example underwriter organisation. */
export function seedNetwork(root: Pick<Root, "firms">, now = Date.now()): DbConnection[] {
  const broker = root.firms.find((f) => f.type === "broker");
  const insurer = root.firms.find((f) => f.type === "underwriter");
  if (!broker || !insurer) return [];
  const at = (days: number) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
  return [
    {
      id: crypto.randomUUID(),
      broker_firm_id: broker.id,
      insurer_firm_id: insurer.id,
      contact_email: "sophie@northgateunderwriting.co.uk",
      insurer_label: null,
      status: "connected",
      requested_by: "Roger",
      requested_at: at(30),
      responded_at: at(29),
    },
  ];
}

/** The connections, filled in for a store saved before My Network existed. */
export function networkOf(root: Root): DbConnection[] {
  root.network ??= seedNetwork(root);
  return root.network;
}

/** The insurers connected to a brokerage. */
export function connectedInsurers(root: Root, brokerFirmId: string): string[] {
  return networkOf(root)
    .filter((c) => c.broker_firm_id === brokerFirmId && c.status === "connected")
    .map((c) => c.insurer_firm_id)
    .filter((id) => root.firms.some((f) => f.id === id && f.status === "active"));
}

/** Every active underwriter organisation on the platform that has joined (named by its owner). */
export function everyInsurer(root: Root): string[] {
  return root.firms.filter((f) => f.type === "underwriter" && f.status === "active" && f.name).map((f) => f.id);
}
