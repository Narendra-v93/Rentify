# Rentify Batch 5 — Rental Requests & Property Visits

## Changes
- Rental request creation now uses the shared safe JSON-object parser. Malformed JSON and non-object payloads return HTTP 400 instead of falling through to a generic HTTP 500.
- Rental request property IDs are bounded before database access.
- Owner rental-request status updates now safely parse JSON and bound route IDs; the existing owner-property scoping and conditional `PENDING` update are preserved.
- Property visit creation bounds property ID and date input length, validates a future date/time, and retains tenant ownership scoping, property availability checks, and transactional owner notification.
- Property visit status updates use a conditional `updateMany` scoped to the authenticated owner's property and `PENDING` status. This prevents concurrent accept/reject calls from both succeeding and creating duplicate notifications.

## Preserved
- No Prisma schema or migration changes.
- No `.env` files or database data included.
- Existing tenant/owner role checks and per-user/property scoping retained.

## Verification
- Static source checks performed for safe JSON parsing, role checks, owner-property scoping, tenant scoping, future visit-date validation, and conditional status updates.
- Full TypeScript/build and live database tests were not run because dependencies are not installed in this workspace.

## Known limitation
- The current Prisma schema does not define a database-level unique constraint for one pending rental request or visit per tenant/property. The API performs a pre-check, but simultaneous duplicate creation requests could still race. A robust database-level guarantee would require a schema/migration design change and careful handling of status history.
