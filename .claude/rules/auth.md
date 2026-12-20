---
paths:
  - "apps/server/**"
  - "packages/auth/**"
---

# Auth service

Rules for the auth service: the Hono app in `apps/server` and its Better Auth setup in `packages/auth`. It runs with `pnpm run dev:server` at localhost:3000.

- The service owns users, sessions, organizations, memberships and invitations, and nothing else. No domain logic goes here, because FastAPI owns the domain.
- The config is in `packages/auth/src/index.ts`, mounted in `apps/server/src/index.ts`. The design doc's path for it is `/auth/*`, while the scaffold uses `/api/auth/*`.
- `createAuth(env, db)` takes its config as arguments. `packages/auth` never reads env itself.
- Sign-in should work with:
  - Microsoft (`common`)
  - Google
  - an email one-time code
- There are no passwords. Cookies are `httpOnly`, `Secure` and `SameSite=Lax`, on the same origin with no CORS. The scaffold's email-and-password login, `SameSite=None` cookies and CORS setup are leftovers; don't build on them.
- FastAPI depends on two things from this service, so treat them as a contract:
  - short-lived JWTs, with a published JWKS
  - the read-only view `auth.membership_v1`
- After you change auth plugins or options, run `pnpm run auth:generate` from the repo root, then create a migration in `packages/db`.
