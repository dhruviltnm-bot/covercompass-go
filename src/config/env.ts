/**
 * THE single place the API's location is configured (CLAUDE.md §3).
 *
 * Cover Compass Go (2026-11-10) has no backend yet: `USE_MOCK_API` sends every request to the
 * in-browser mock API (`src/mock/`), so the demo never calls a server. When a real backend exists,
 * set `USE_MOCK_API` to false and `VITE_API_BASE_URL` to its address.
 */
export const USE_MOCK_API = true;

/** The real API's base URL, used only when `USE_MOCK_API` is false. */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL || "/api/v1";

/**
 * Kept `true`: the risk scoring screens this app is built on gate their Risk Scoring code paths on
 * it. It no longer adds any request header (there is no backend to read one).
 */
export const IS_RISK_SCORING_PORTAL = true;
