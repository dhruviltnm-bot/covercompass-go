import { API_BASE_URL, USE_MOCK_API } from "@/config/env";
import { ApiError } from "@/lib/errors";
import { handleMockRequest } from "@/mock/mockApi";

/**
 * The tokens themselves live in `AuthContext` (persisted to `sessionStorage`, CLAUDE.md §4) —
 * this module just holds a reference so `apiFetch` can attach the access token, and swap it for
 * a fresh one via `POST /auth/refresh` on a 401, without every call site having to thread it
 * through and without this module importing React/context (avoids a circular dependency).
 * `AuthContext` calls `setAuthTokens` on login/logout/restore and registers `setSessionHandlers`
 * so it hears about refreshes that happen here.
 */
let currentToken: string | null = null;
let currentRefreshToken: string | null = null;

export interface SessionTokens {
  accessToken: string;
  refreshToken: string | null;
  /** Seconds until `accessToken` expires, straight from the login/refresh response. */
  expiresIn: number;
}

interface SessionHandlers {
  /** A refresh succeeded — persist the new tokens and reschedule the next refresh. */
  onRefreshed: (tokens: SessionTokens) => void;
  /** The refresh token itself was rejected (or there was none) — the session is really over. */
  onExpired: () => void;
}

let sessionHandlers: SessionHandlers | null = null;

export function setSessionHandlers(handlers: SessionHandlers | null): void {
  sessionHandlers = handlers;
}

export function setAuthTokens(
  accessToken: string | null,
  refreshToken: string | null = null,
): void {
  currentToken = accessToken;
  currentRefreshToken = refreshToken;
}

export function getRefreshToken(): string | null {
  return currentRefreshToken;
}

/**
 * One refresh at a time (demo guide §4 "Staying logged in"): when several requests hit a 401 at
 * once, they all await this same promise instead of each starting their own refresh.
 */
let refreshInFlight: Promise<boolean> | null = null;

/**
 * POST /api/v1/auth/refresh — swaps the stored refresh token for a new access token. Resolves
 * `true` on success (tokens already updated here and reported via `onRefreshed`), `false` if the
 * session can't be renewed: no refresh token, or the backend rejected it (in which case
 * `onExpired` has already been called). A network failure rejects instead — that isn't proof the
 * session is over, so the caller's own error handling deals with it.
 */
export function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  const refreshToken = currentRefreshToken;
  // No refresh token (none returned by login): nothing to renew with. Don't end the session on a
  // 401 here — AuthContext's expiry timer still does that, as before refresh tokens existed.
  if (!refreshToken) return Promise.resolve(false);
  refreshInFlight = (async () => {
    try {
      const response = await request<{
        access_token: string;
        expires_in: number;
        refresh_token?: string | null;
      }>("/auth/refresh", { method: "POST", body: { refresh_token: refreshToken }, auth: false });
      // Always store whatever comes back, in case the backend starts rotating refresh tokens.
      const tokens: SessionTokens = {
        accessToken: response.access_token,
        refreshToken: response.refresh_token ?? refreshToken,
        expiresIn: response.expires_in,
      };
      // A logout while this was in flight cleared the tokens — don't resurrect the session.
      if (currentRefreshToken !== refreshToken) return false;
      setAuthTokens(tokens.accessToken, tokens.refreshToken);
      sessionHandlers?.onRefreshed(tokens);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status !== 0) {
        // 401 (invalid/expired/revoked) or any other definitive rejection — log in again.
        if (currentRefreshToken === refreshToken) sessionHandlers?.onExpired();
        return false;
      }
      throw error;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** Set false for the few unauthenticated endpoints (login, accept-invite). Defaults true. */
  auth?: boolean;
  /**
   * On a 401, refresh the session once and retry (demo guide §4). Defaults to `auth`. Set false
   * where a retry makes no sense (e.g. logout, which is about to discard the session anyway).
   */
  refreshOnUnauthorized?: boolean;
}

/**
 * Thin fetch wrapper: builds the full URL from the single `API_BASE_URL` config point,
 * attaches the bearer token, JSON-encodes the body, and normalizes errors into `ApiError`.
 * On a 401 it refreshes the session once (shared between concurrent callers) and retries;
 * only a failed refresh ends the session.
 * Every endpoint in `api/endpoints/*.ts` goes through this — no component calls `fetch` directly.
 */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { refreshOnUnauthorized, ...requestOptions } = options;
  const shouldRefresh = refreshOnUnauthorized ?? requestOptions.auth ?? true;
  const tokenUsed = currentToken;
  try {
    return await request<T>(path, requestOptions);
  } catch (error) {
    if (!shouldRefresh || !(error instanceof ApiError) || !error.isAuthError || !tokenUsed) {
      throw error;
    }
    // Another request may already have refreshed while this one was in flight — just retry.
    const renewed = currentToken !== tokenUsed || (await refreshSession());
    if (!renewed) throw error;
    return request<T>(path, requestOptions);
  }
}

/** A single attempt: no refresh/retry. Everything public goes through `apiFetch` above. */
async function request<T>(
  path: string,
  options: Omit<ApiFetchOptions, "refreshOnUnauthorized">,
): Promise<T> {
  const { body, auth = true, headers, ...rest } = options;

  // Cover Compass Go (2026-11-10): no backend yet — the in-browser mock API answers instead.
  if (USE_MOCK_API) {
    return (await handleMockRequest({
      method: rest.method ?? "GET",
      path,
      body,
      token: auth ? currentToken : null,
    })) as T;
  }

  const finalHeaders: Record<string, string> = {
    Accept: "application/json",
    ...(headers as Record<string, string> | undefined),
  };

  let finalBody: BodyInit | undefined;
  if (body !== undefined) {
    finalHeaders["Content-Type"] = "application/json";
    finalBody = JSON.stringify(body);
  }

  if (auth && currentToken) {
    finalHeaders.Authorization = `Bearer ${currentToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: finalHeaders,
      body: finalBody,
    });
  } catch (networkError) {
    // A CORS preflight failure or the ALB being unreachable both surface here with no
    // response object at all — distinguish it from a real HTTP error (CLAUDE.md §3).
    throw new ApiError(0, "Could not reach the server. Check your connection and try again.", networkError);
  }

  if (response.status === 204 || response.status === 202) {
    // No body (202 accepted / 204 no content) — callers that need the 202 payload
    // (e.g. AIAnalysisResult from ai-reviews/retry) should still parse it themselves;
    // FastAPI's 202 here does return a body, so only true 204s hit this branch in practice.
    if (response.status === 202) {
      const text = await response.text();
      return (text ? JSON.parse(text) : undefined) as T;
    }
    return undefined as T;
  }

  const text = await response.text();
  const parsed = text ? JSON.parse(text) : undefined;

  if (!response.ok) {
    const detail =
      parsed && typeof parsed === "object" && "detail" in parsed
        ? (parsed as { detail: unknown }).detail
        : undefined;
    const message =
      detail !== undefined
        ? formatErrorDetail(detail)
        : `Request failed with status ${response.status}`;
    throw new ApiError(response.status, message, parsed);
  }

  return parsed as T;
}

/**
 * FastAPI's `detail` field is a plain string for most errors, but for a 422 validation failure
 * it's a list of `{loc, msg, type}` objects (Pydantic's shape) — `String(detail)` on that array
 * previously rendered as a useless "[object Object]" per item. Format each into
 * "field: message" and join, falling back to JSON for anything else unrecognized.
 */
function formatErrorDetail(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (item && typeof item === "object" && "msg" in item) {
          const { loc, msg } = item as { loc?: unknown[]; msg: unknown };
          const field = Array.isArray(loc) ? loc.filter((p) => p !== "body").join(".") : undefined;
          return field ? `${field}: ${String(msg)}` : String(msg);
        }
        return JSON.stringify(item);
      })
      .join("; ");
  }
  if (detail && typeof detail === "object") return JSON.stringify(detail);
  return String(detail);
}
