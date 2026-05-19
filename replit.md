# PlayZone — Sistem Manajemen Rental PS

Aplikasi manajemen rental PlayStation (PS4/PS5) berbahasa Indonesia, lengkap dengan papan ketersediaan real-time untuk pelanggan dan panel admin untuk karyawan.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/playzone run dev` — run the frontend (port 22856)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, TailwindCSS (dark gaming theme), shadcn/ui components, wouter routing
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec in `lib/api-spec/openapi.yaml`)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract source of truth
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/generated/` — generated Zod schemas
- `lib/db/src/schema/` — database schema (members, employees, psUnits, sessions)
- `artifacts/api-server/src/routes/` — backend routes
- `artifacts/playzone/src/pages/` — frontend pages
- `artifacts/playzone/src/context/AuthContext.tsx` — auth state

## Architecture decisions

- Auth uses simple SHA256 hashed passwords with salt "playzone_salt" + in-memory token store (no external session dep)
- Bearer token stored in `localStorage["auth_token"]`, injected by `setAuthTokenGetter` in main.tsx
- PublicBoard (/) is public — no auth required; shows real-time PS availability
- AppLayout wraps protected pages — redirects to /login if no valid token
- RFID login: POST /sessions with rfidCode field looks up member by rfid_code column
- Sessions endpoint `/sessions/active` is public so the PublicBoard can display billing timers without auth

## Product

- **Papan Publik** (`/`) — Real-time display of PS unit availability and active billing timers (auto-refreshes every 5s)
- **Login** (`/login`) — Employee login with username/password; members use RFID cards
- **Dashboard** (`/dashboard`) — Revenue stats, session counts, recent activity
- **Sesi** (`/sessions`) — Start/end sessions, RFID or guest name, payment, receipt printing
- **Member** (`/members`) — CRUD member management with RFID code assignment
- **Pegawai** (`/employees`) — Admin-only employee management
- **PS Unit** (`/ps-units`) — Manage units, toggle maintenance mode
- **Struk** (`/sessions/:id/receipt`) — Printable receipt page

## Default credentials (dev seed)

- admin / admin123 (role: admin)
- budi / budi123 (role: staff)
- siti / siti123 (role: staff)

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Do NOT run `pnpm dev` at workspace root — use `restart_workflow` instead
- API server must be running before frontend for auth to work
- `setAuthTokenGetter` must be called before any API hook is rendered — currently done in `main.tsx`
- Sessions routes `/sessions/active` and `/ps-units/availability` are intentionally unauthenticated (public board)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
