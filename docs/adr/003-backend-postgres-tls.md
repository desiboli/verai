# 003 — Verify the server certificate instead of channel binding for the backend's Postgres connection

Proposed for review · 2026-12-19 · Awaiting the user's approval · Design doc 7.9 and 7.13, `.claude/rules/database.md` · Supersedes nothing

## Context

Neon's connection strings end in `?sslmode=require&channel_binding=require`. In libpq, `require` encrypts the connection but checks the server's certificate only when a root certificate file is present, which on a server it normally isn't. Channel binding is what protects the SCRAM login against a man-in-the-middle.

The backend connects with SQLAlchemy 2.1 and asyncpg 0.32. SQLAlchemy passes every query parameter of the URL to `asyncpg.connect` as a keyword argument, and asyncpg accepts neither `sslmode` nor `channel_binding`, so Neon's URL makes every connection fail with a `TypeError`. asyncpg also has no channel binding at all. So the backend cannot keep Neon's protection as written. Without a decision, dropping the parameters leaves an encrypted connection that authenticates nobody.

The auth service is not affected. It uses Neon's HTTP driver, which connects over HTTPS and verifies the certificate.

## Options and decision

- **Strip both parameters and keep asyncpg's `require`.** This is what the URL appears to ask for, but the server is never authenticated, and channel binding is gone too. Rejected.
- **Map TLS modes to asyncpg's `ssl="verify-full"`.** asyncpg then trusts only `~/.postgresql/root.crt` or `PGSSLROOTCERT`. Without one of them every connection fails, so readiness answers 503 for good. Rejected.
- **Map TLS modes to asyncpg's `ssl=True`, and treat a missing `sslmode` as TLS too. Chosen.**
  - `ssl=True` is `ssl.create_default_context()`: the system's trusted CAs plus a hostname check. Neon serves certificates from a public CA.
  - Checking the certificate stands in for channel binding: the server is authenticated before the login exchange starts.
  - `sslmode=require`, `verify-ca`, `verify-full` and a missing `sslmode` all become `ssl=True`. Only an explicit `disable`, `allow` or `prefer` turns verification off, for example for a local Postgres in tests. These modes also permit plaintext: `allow` tries it first, and `prefer` falls back to it. So a deployed `DATABASE_URL` must never use them.
  - A repeated or unknown `sslmode` stops startup with an error that holds no part of the URL. Otherwise asyncpg would quietly disable TLS for a repeated value, and an unknown one would look like the database being down.

`apps/backend/src/verai/core/database.py` (`create_database_engine`) implements this, and `apps/backend/tests/test_database_tls.py` checks it against local listeners: one that refuses TLS, so the client must never fall back to plaintext, and one that presents a certificate no trusted CA signed, so the client must refuse to log in. The user approves or rejects this decision before the change merges.

## Consequences

- **Production image:** it must contain the system CA bundle. If the bundle is missing, every connection fails the certificate check and `/health/ready` answers 503 `database_unavailable`, while startup still succeeds. Check readiness after each image change.
- **Local Postgres without TLS:** it needs `sslmode=disable` in its URL. This is deliberate: plaintext is opt-in, never the default.
- **Remaining risk:** an attacker who controls a CA the system trusts. Channel binding would also stop that, so revisit this decision when asyncpg supports channel binding, or if Verai moves to a driver that does (psycopg 3 does through libpq).
- **Other libpq parameters** in the URL, such as `options` or `connect_timeout`, still reach asyncpg as keyword arguments and fail at the first connection. Neon's URLs carry none of them today.
