/**
 * Shared API error shape. The OpenAPI spec doesn't fully enumerate an error schema
 * (per API_GUIDELINES referenced in the demo guide, not present in this repo) — this
 * wraps whatever the backend returns so callers get a consistent `.message`/`.status`
 * without every endpoint file re-implementing its own parsing.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }

  get isAuthError(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  /** The backend's machine-readable `error_code` (e.g. `risk_scoring_incomplete`), if any. */
  get errorCode(): string | undefined {
    const body = this.body;
    if (body && typeof body === "object" && "error_code" in body) {
      const code = (body as { error_code: unknown }).error_code;
      return typeof code === "string" ? code : undefined;
    }
    return undefined;
  }
}

/** Best-effort human-readable message extraction from an unknown error value. */
export function getErrorMessage(error: unknown, fallback = "Something went wrong."): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}
