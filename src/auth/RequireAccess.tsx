import { Navigate, Outlet } from "react-router-dom";
import { Spinner } from "@/components/Spinner";
import { useMyAccess } from "@/auth/useAccess";
import { BROKER_AREAS, canEdit, canView, type AccessArea } from "@/lib/access";

/**
 * Route guard by access (2026-11-17): a broker or underwriter without View for `area` goes back to
 * the dashboard (an underwriter's sends them on to the desk). An area a brokerage doesn't have (the
 * desk's `submissions`) isn't checked for brokerages, whose own submissions are open to every broker;
 * `ownerOnly` screens are for the Broker Account Owner; `edit` screens (starting something
 * new) need Full, else back to `redirectTo`. Inside `RequireRole`, so the person is already signed in.
 */
export function RequireAccess({
  area,
  ownerOnly = false,
  edit = false,
  redirectTo = "/dashboard",
}: {
  area?: AccessArea;
  ownerOnly?: boolean;
  edit?: boolean;
  redirectTo?: string;
}) {
  const query = useMyAccess();
  if (!query.data) {
    if (query.isError) return <Navigate to="/dashboard" replace />;
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner label="Loading…" />
      </div>
    );
  }
  if (ownerOnly && query.data.kind !== "account_owner") return <Navigate to="/dashboard" replace />;
  const checked =
    area && (query.data.firm_type === "underwriter" || BROKER_AREAS.includes(area)) ? area : null;
  if (checked && !canView(query.data.access, checked)) return <Navigate to="/dashboard" replace />;
  if (checked && edit && !canEdit(query.data.access, checked))
    return <Navigate to={redirectTo} replace />;
  return <Outlet />;
}
