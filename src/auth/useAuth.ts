import { useContext } from "react";
import { AuthContext, type AuthContextValue } from "@/auth/AuthContext";

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within <AuthProvider>");
  }
  return ctx;
}

export function isSuperAdmin(ctx: AuthContextValue): boolean {
  return Boolean(ctx.user?.roles.includes("super_admin"));
}

/** True only for a user whose sole company-side role is Broker (never Company Admin/Underwriter). */
export function isBrokerOnly(ctx: AuthContextValue): boolean {
  const roles = ctx.user?.roles ?? [];
  return roles.includes("broker") && !roles.includes("company_admin") && !roles.includes("underwriter");
}

/**
 * Company Admin and Underwriter may invite a Broker (own company only); Broker may not. Also
 * gates "Manage Brokers"' Activate/Deactivate action — manage-authority mirrors invite-authority,
 * per the project owner: whoever can invite a role can also activate/deactivate that role.
 */
export function canInviteBroker(ctx: AuthContextValue): boolean {
  const roles = ctx.user?.roles ?? [];
  return roles.includes("company_admin") || roles.includes("underwriter");
}

/**
 * Only Company Admin may invite an Underwriter (own company only) — Underwriter may not invite
 * another Underwriter. Also gates "Teams"' Activate/Deactivate action for the same
 * manage-mirrors-invite reason as `canInviteBroker` above.
 */
export function canInviteUnderwriter(ctx: AuthContextValue): boolean {
  const roles = ctx.user?.roles ?? [];
  return roles.includes("company_admin");
}

/**
 * "Reset Password"/"Change Role" (demo guide §2b) are Company Admin (own company users) or Super
 * Admin (any user) only per the API — stricter than `canInviteBroker`'s Company Admin/Underwriter
 * manage-mirrors-invite rule: an Underwriter has no authority to reset another user's password or
 * change their role, even though they can activate/deactivate a Broker.
 *
 * **Currently unused by any screen** (project owner request, 2026-09-09): "Change Role" is hidden
 * everywhere in the UI, including for Company Admin — `BrokersListPage.tsx`/`TeamsListPage.tsx`
 * both dropped their `Change*RoleModal`/`canManageAccounts` wiring entirely, the same
 * hidden-but-plumbed treatment as "Reset password" (2026-09-07). This helper, and the
 * `useUpdateBrokerRole`/`useUpdateUnderwriterRole` mutations, are left in place for whenever
 * either action is turned back on — don't re-add either button without confirming scope first
 * (the project owner's last word was "only Super Admin", who has no UI surface for it today).
 */
export function canManageUserAccount(ctx: AuthContextValue): boolean {
  const roles = ctx.user?.roles ?? [];
  return roles.includes("company_admin") || roles.includes("super_admin");
}
