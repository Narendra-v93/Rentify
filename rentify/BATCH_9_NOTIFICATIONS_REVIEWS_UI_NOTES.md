# Batch 9 — Notifications, Reviews & UI Safety

## Changes
- Added request-time rendering opt-out to the authenticated notification PATCH handler.
- Added same-origin validation to cookie-authenticated notification and review mutations when an Origin header is supplied; malformed and cross-origin origins are rejected.
- Added private no-store response headers to notification mutations and review responses to avoid stale/private response caching.
- Tightened review rating validation to accept only integer JSON numbers from 1 through 5 (rather than coercing arbitrary strings/null values).
- Mapped Prisma unique-constraint conflicts on `(userId, propertyId)` to HTTP 409, including concurrent duplicate review submissions.
- Kept existing user ownership scoping, role checks, database schema, migrations, and UI behavior intact.

## Verification
- Static source checks: origin validation, notification user scoping, strict rating validation, duplicate-review conflict handling, no-store headers, and unchanged Prisma migration set.
- TypeScript/build, browser responsive testing, and live PostgreSQL tests were not run because project dependencies are not installed in this workspace.
