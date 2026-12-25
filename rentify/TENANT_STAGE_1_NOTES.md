# Rentify — Tenant Stage 1 changes

This stage makes authenticated API GET handlers request-dynamic at the route boundary instead of inside the shared authentication helper, which avoids a `connection()` hanging promise being raised from within `try/catch` during prerendering with Cache Components.

The Tenant Dashboard now verifies the current session using `/api/auth/me` and trusts the server-returned role instead of using the client-editable `localStorage.rentify_user` value as its role gate. Existing property browsing, favorites, premium lookup, filters, comparison UI, and plan limits are preserved.

## Files changed
- `src/lib/auth.ts`
- Authenticated GET route handlers under `src/app/api/**/route.ts` (20 routes; owner stats already had the correct request boundary and was left unchanged).
- `src/app/tenant/dashboard/page.tsx`

No Prisma schema, migration, database data, or environment file was changed.

## After extracting this ZIP
1. Keep your existing `.env` file; do not replace it.
2. Do not delete `prisma/migrations` or run `prisma migrate reset`.
3. Run `npm run build`.
4. If the build passes, run `npm run dev` and test login as a Tenant, Owner, and Admin.
