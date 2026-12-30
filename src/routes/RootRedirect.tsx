import { Navigate } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import { Spinner } from "@/components/Spinner";
import { homeFor } from "@/features/admin/adminModel";

/** Role-aware landing redirect. */
export default function RootRedirect() {
  const { status, user } = useAuth();

  if (status === "signing_in") {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner label="Loading…" />
      </div>
    );
  }

  if (status !== "signed_in" || !user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={homeFor(user.roles)} replace />;
}
