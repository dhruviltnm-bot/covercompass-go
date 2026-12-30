# Cover Compass Go — Frontend

Cover Compass Go, the broker application, built on the Relentless AI Platform API. See **`CLAUDE.md`** for
full project conventions/architecture and **`PROGRESS.md`** for current status.

## Quick start

```bash
npm install
npm run generate:api-types   # regenerate src/api/generated/types.ts from the OpenAPI spec
npm run dev                  # http://localhost:5173
```

The API base URL defaults to the deployed dev backend (`.env.development`) — see `src/config/env.ts`
and `CLAUDE.md` §3 if it needs to change. The backend is HTTP-only (no TLS yet), so this app must
also be served over plain HTTP for local dev/demo use.

## Other scripts

```bash
npm run build          # type-check + production build
npm run lint            # ESLint
npm run format          # Prettier write
npm run typecheck       # tsc --noEmit only
```

## Before your first login

A Super Admin account must already exist (no API endpoint bootstraps the first one — see
`docs/DEBUGGING.md` §5 and `CLAUDE.md` §4). Confirm the backend's CORS settings allow
`http://localhost:5173` (or whatever origin you run this on) — that's a backend-side config change,
not something fixable from this repo.
