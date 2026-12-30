import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getMe, login as loginRequest, logoutEvent, setView } from "@/api/endpoints/auth";
import { acceptInviteLink } from "@/api/endpoints/access";
import { getRefreshToken, refreshSession, setAuthTokens, setSessionHandlers } from "@/api/client";
import type { AcceptInviteRequest, LoginResponse, UserProfile } from "@/api/types";

// Session persistence, added 2026-08-11 at the project owner's request: refreshing the tab was
// forcing a fresh login every time (CLAUDE.md §4's in-memory-only storage). `sessionStorage` is
// the agreed middle ground — it survives a refresh (unlike the in-memory-only token), but still
// clears when the tab/window closes (unlike `localStorage`), keeping the XSS exposure window
// bounded to the current tab's lifetime rather than however long the token is technically valid.
//
// Refresh tokens (added 2026-11-06, demo guide §4 "Staying logged in"): the access token only lasts
// an hour, so the 30-day `refresh_token` from login is stored alongside it and used to renew the
// session ~5 minutes before expiry, and again on any 401 (`api/client.ts`). It stays in
// `sessionStorage` like the access token — the guide suggests `localStorage` for staying logged in
// across browser restarts, but CLAUDE.md §4 says not to widen to that without the owner's say-so.
const SESSION_STORAGE_KEY = "covercompass-go.auth.session";

/** Renew this long before the access token actually expires. */
const REFRESH_LEAD_MS = 5 * 60 * 1000;
/** If a scheduled refresh fails on the network (not a rejection), try again after this long. */
const REFRESH_RETRY_MS = 30 * 1000;

interface PersistedSession {
  accessToken: string;
  /** Absent on sessions persisted before refresh tokens existed, or if the backend sent none. */
  refreshToken: string | null;
  expiresAt: number;
  user: UserProfile;
}

function readPersistedSession(): PersistedSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;
    if (!parsed.accessToken || !parsed.expiresAt || !parsed.user) return null;
    const refreshToken = parsed.refreshToken ?? null;
    // An expired access token is still worth restoring if a refresh token can renew it.
    if (parsed.expiresAt <= Date.now() && !refreshToken) return null;
    return { ...(parsed as PersistedSession), refreshToken };
  } catch {
    return null;
  }
}

function writePersistedSession(session: PersistedSession): void {
  sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

function clearPersistedSession(): void {
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
}

export interface AuthState {
  status: "signed_out" | "signing_in" | "signed_in";
  user: UserProfile | null;
  /** Wall-clock time the current access token expires (renewed automatically if refreshable). */
  expiresAt: number | null;
  /** Whether a refresh token is held, i.e. the session renews itself instead of ending. */
  canRefresh: boolean;
  /** Set when a session ends for a reason worth telling the user about (expiry, not a fresh logout). */
  sessionMessage: string | null;
}

export interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<UserProfile>;
  /** First sign-in from an invite link: their name and a password (2026-11-17). */
  acceptInvite: (request: AcceptInviteRequest) => Promise<UserProfile>;
  logout: () => Promise<void>;
  /** Called when the session can't be renewed (refresh token rejected, or none and expired). */
  reportSessionExpired: () => void;
  clearSessionMessage: () => void;
  /** "View as" (demo): switch between the broker's view and the placement desk's, without signing out. */
  switchView: (view: "broker" | "desk") => Promise<UserProfile>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const initialState: AuthState = {
  status: "signed_out",
  user: null,
  expiresAt: null,
  canRefresh: false,
  sessionMessage: null,
};

export function AuthProvider({ children }: { children: ReactNode }) {
  // Lazy initializer: restore synchronously before the first render so route guards never see a
  // flash of `signed_out` (and a redirect to /login) before a still-valid persisted session is
  // picked back up.
  const [state, setState] = useState<AuthState>(() => {
    const persisted = readPersistedSession();
    if (!persisted) return initialState;
    setAuthTokens(persisted.accessToken, persisted.refreshToken);
    return {
      status: "signed_in",
      user: persisted.user,
      expiresAt: persisted.expiresAt,
      canRefresh: Boolean(persisted.refreshToken),
      sessionMessage: null,
    };
  });

  // The refresh handler below runs outside React's render cycle and needs the current user to
  // re-persist the session with the new tokens.
  const userRef = useRef(state.user);
  userRef.current = state.user;

  // Each brokerage sees only its own data (2026-11-17), so nothing cached for one person may be
  // shown to the next one who signs in on this tab.
  const queryClient = useQueryClient();

  const startSession = useCallback(
    async (request: () => Promise<LoginResponse>) => {
      setState((prev) => ({ ...prev, status: "signing_in", sessionMessage: null }));
      try {
        const { access_token, expires_in, refresh_token } = await request();
        const refreshToken = refresh_token || null;
        setAuthTokens(access_token, refreshToken);
        queryClient.clear();
        const user = await getMe();
        const expiresAt = Date.now() + expires_in * 1000;
        writePersistedSession({ accessToken: access_token, refreshToken, expiresAt, user });
        setState({
          status: "signed_in",
          user,
          expiresAt,
          canRefresh: Boolean(refreshToken),
          sessionMessage: null,
        });
        return user;
      } catch (error) {
        setAuthTokens(null);
        clearPersistedSession();
        // Don't set sessionMessage here — that's reserved for the idle-session-expiry banner
        // (reportSessionExpired()). LoginPage.tsx's own onSubmit catch already surfaces this same
        // failure as formError; setting both caused the error to render twice on the login screen.
        setState({ ...initialState });
        throw error;
      }
    },
    [queryClient],
  );

  const login = useCallback(
    (email: string, password: string) => startSession(() => loginRequest({ email, password })),
    [startSession],
  );

  const acceptInvite = useCallback(
    (request: AcceptInviteRequest) => startSession(() => acceptInviteLink(request)),
    [startSession],
  );

  const logout = useCallback(async () => {
    // Best-effort: records the logout and revokes the refresh token (CLAUDE.md §4). The access
    // token itself stays valid until it expires, so clearing local state below is still required.
    // Don't let a failed call (e.g. the token already expired) block the user from logging out.
    try {
      await logoutEvent(getRefreshToken());
    } catch {
      // intentionally swallowed — see comment above
    }
    setAuthTokens(null);
    clearPersistedSession();
    queryClient.clear();
    setState({ ...initialState });
  }, [queryClient]);

  const reportSessionExpired = useCallback(() => {
    setAuthTokens(null);
    clearPersistedSession();
    setState({
      ...initialState,
      sessionMessage: "Your session has expired. Please log in again.",
    });
  }, []);

  // Hear about refreshes `api/client.ts` performs (scheduled below, or triggered by a 401).
  useEffect(() => {
    setSessionHandlers({
      onRefreshed: ({ accessToken, refreshToken, expiresIn }) => {
        const expiresAt = Date.now() + expiresIn * 1000;
        const user = userRef.current;
        if (user) writePersistedSession({ accessToken, refreshToken, expiresAt, user });
        setState((prev) =>
          prev.status === "signed_in"
            ? { ...prev, expiresAt, canRefresh: Boolean(refreshToken) }
            : prev,
        );
      },
      onExpired: reportSessionExpired,
    });
    return () => setSessionHandlers(null);
  }, [reportSessionExpired]);

  // Renew the access token ~5 minutes before it expires. Without a refresh token, fall back to
  // ending the session at expiry rather than leaving a dead token in place until the next 401.
  // A laptop that slept past the timer is covered by the refresh-on-401 path in `apiFetch`.
  useEffect(() => {
    if (state.status !== "signed_in" || !state.expiresAt) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    if (!state.canRefresh) {
      const msRemaining = state.expiresAt - Date.now();
      if (msRemaining <= 0) {
        reportSessionExpired();
        return;
      }
      timer = setTimeout(reportSessionExpired, msRemaining);
      return () => clearTimeout(timer);
    }

    const attempt = () => {
      // On success `onRefreshed` moves `expiresAt`, which re-runs this effect; on rejection
      // `onExpired` signs out. Only a network failure needs a retry from here.
      refreshSession().catch(() => {
        if (!cancelled) timer = setTimeout(attempt, REFRESH_RETRY_MS);
      });
    };
    timer = setTimeout(attempt, Math.max(0, state.expiresAt - REFRESH_LEAD_MS - Date.now()));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [state.status, state.expiresAt, state.canRefresh, reportSessionExpired]);

  // A restored session's profile can be out of date (the demo's "View as" changes the role), so
  // read it again once on load.
  const restoredRef = useRef(state.status === "signed_in");
  useEffect(() => {
    if (!restoredRef.current) return;
    restoredRef.current = false;
    getMe()
      .then((user) => {
        const persisted = readPersistedSession();
        if (persisted) writePersistedSession({ ...persisted, user });
        setState((prev) => (prev.status === "signed_in" ? { ...prev, user } : prev));
      })
      .catch(() => {
        // An expired session is handled by the refresh path in `apiFetch`.
      });
  }, []);

  const switchView = useCallback(async (view: "broker" | "desk") => {
    const user = await setView(view);
    const persisted = readPersistedSession();
    if (persisted) writePersistedSession({ ...persisted, user });
    setState((prev) => (prev.status === "signed_in" ? { ...prev, user } : prev));
    return user;
  }, []);

  const clearSessionMessage = useCallback(() => {
    setState((prev) => ({ ...prev, sessionMessage: null }));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      login,
      acceptInvite,
      logout,
      reportSessionExpired,
      clearSessionMessage,
      switchView,
    }),
    [state, login, acceptInvite, logout, reportSessionExpired, clearSessionMessage, switchView],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
