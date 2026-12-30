import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { isBrokerOnly, useAuth } from "@/auth/useAuth";

/** `/dashboard`: the broker's own dashboard, or the placement desk's (`/desk`) when viewing as the desk. */
export function HomeDashboard({ broker }: { broker: ReactNode }) {
  const auth = useAuth();
  return isBrokerOnly(auth) ? <>{broker}</> : <Navigate to="/desk" replace />;
}

/**
 * One address, two screens (2026-11-20): the placement desk's (as on the live platform) or the
 * broker's own. Used for `/risk-scoring`: the desk's Risk Scoring Workspace, or a broker's client
 * risk scores.
 */
export function DeskOrBroker({ desk, broker }: { desk: ReactNode; broker: ReactNode }) {
  return <>{isBrokerOnly(useAuth()) ? broker : desk}</>;
}
