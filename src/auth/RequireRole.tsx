import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import type { Role } from "@/api/types";
import { Spinner } from "@/components/Spinner";

/**
 * Route guard by role (CLAUDE.md §8 — least privilege in the UI too, don't rely on the API's
 * 403 alone to hide a screen). If `roles` is omitted, only requires being signed in.
 *
 * Deliberately does NOT pass the current location through to `/login` (no `state: { from }`) —
 * since the session token is in-memory only (CLAUDE.md §4), losing it always means starting a
 * fresh visit; the project owner wants that to always land back on the role's home screen
 * (Dashboard/Users), not resume whatever deep step the previous session happened to be on.
 */
export function RequireRole({ roles }: { roles?: Role[] }) {
  const { status, user } = useAuth();

  if (status === "signing_in") {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner label="Signing in…" />
      </div>
    );
  }

  if (status !== "signed_in" || !user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.some((role) => user.roles.includes(role))) {
    // "/" sends each kind of user to their own home (the platform admin's is Broker accounts).
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
