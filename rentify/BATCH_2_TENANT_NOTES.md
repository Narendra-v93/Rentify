# Rentify Batch 2 — Tenant APIs and dashboard safety

## Changes
- Added `src/lib/request-validation.ts` with a reusable safe JSON-object parser. Malformed JSON, `null`, arrays, and primitive request bodies can now be rejected as client errors instead of falling through to generic server errors.
- Applied safe request-body parsing to favorite create/remove, notification read updates, property visit create/update, and review submission endpoints.
- Favorite list responses now explicitly use private no-store caching because they contain account-specific data.
- Favorite creation now only accepts properties that are currently AVAILABLE and owned by an unblocked OWNER account.

## Authorization review
- Favorites are queried, created, and deleted using the authenticated tenant ID; clients cannot choose another user's `userId`.
- Tenant rental requests are queried by authenticated `tenantId`.
- Tenant visit history is scoped by authenticated `tenantId`; owner visit updates are scoped through `property.ownerId`.
- Notification reads and updates are scoped by authenticated `userId`.
- Reviews are created with the authenticated user ID and a unique user/property pair check.

## Verification
- Static source checks only. Dependencies are not installed in this working copy, so TypeScript, ESLint, production build, and live PostgreSQL tests were not run.
- No Prisma schema, migration, database record, or `.env` file was changed.
