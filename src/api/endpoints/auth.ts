import { apiFetch } from "@/api/client";
import type { ChangePasswordRequest, LoginRequest, LoginResponse, UserProfile } from "@/api/types";
import { normalizeEmail } from "@/lib/utils";

/**
 * POST /api/v1/auth/login — no auth required (demo guide §1). Returns a `refresh_token` (30
 * days) alongside the 1-hour `access_token`; `api/client.ts`'s `refreshSession` uses it. Normalizes `email` to lowercase
 * before sending — case-sensitive email handling previously caused sign-in mismatches against an
 * account invited/created with a different case.
 */
export function login(payload: LoginRequest): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/auth/login", {
    method: "POST",
    body: { ...payload, email: normalizeEmail(payload.email) },
    auth: false,
  });
}

/** GET /api/v1/me — resolve the current user's id/roles/company_id (demo guide §1). */
export function getMe(): Promise<UserProfile> {
  return apiFetch<UserProfile>("/me");
}

/**
 * POST /api/v1/me/change-password — "Change Password" action under a user's own account menu
 * (demo guide §2c). Any logged-in user, on themselves only — proves identity with
 * `current_password` the same way `POST /auth/login` does. On success the existing bearer token
 * stays valid; no re-login is required.
 */
export function changeMyPassword(payload: ChangePasswordRequest): Promise<void> {
  return apiFetch<void>("/me/change-password", {
    method: "POST",
    body: payload,
    // A 401 here means a wrong `current_password`, not an expired session — don't refresh and
    // resend it (that would count as a second failed attempt).
    refreshOnUnauthorized: false,
  });
}

/**
 * POST /api/v1/auth/logout-event — records the logout for audit and, when `refreshToken` is sent,
 * revokes it so it can't keep the session alive for up to 30 days after sign-out (demo guide §4).
 * The current access token still stays valid until its own expiry, so the caller must also clear
 * both tokens locally via AuthContext; this call alone is not a full logout. No refresh-and-retry
 * on a 401 here: the session is being discarded either way.
 */
export function logoutEvent(refreshToken: string | null): Promise<void> {
  return apiFetch<void>("/auth/logout-event", {
    method: "POST",
    body: refreshToken ? { refresh_token: refreshToken } : undefined,
    refreshOnUnauthorized: false,
  });
}

/** "View as" (demo, 2026-11-17): the broker's view or the placement desk's. Returns the updated profile. */
export function setView(view: "broker" | "desk"): Promise<UserProfile> {
  return apiFetch<UserProfile>("/me/view", { method: "PUT", body: { view } });
}
