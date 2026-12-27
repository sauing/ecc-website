# ECC website access-control release gate

The migration adds restrictive, defense-in-depth RLS policies alongside the existing application policies. Public programme catalogue reads, signed-in account-owner profile reads and saves, active staff self-access, active administrator catalogue creation/deletion, and service-only device PIN RPCs retain their existing contract. It changes no website interface or business records.

## Test evidence

- `pnpm test:admin` covers active staff, PIN enrollment/claim/revocation, denied browser access and five added RLS regression tests.
- `pnpm test:account` covers profile validation, own-account saves and cross-account denial.
- `supabase/tests/ecc_web_rls.sql` is a synthetic PostgreSQL role-level integration test. It refuses to run on nonempty website tables and deliberately rolls its fixtures back. Run only on an isolated staging copy.
- The release still requires browser end-to-end testing against matching staging infrastructure. Do not run registration or role mutation tests against production accounts.

## Before merging/deploying

1. Verify the migration prerequisites and previously reviewed database migrations in the isolated staging schema.
2. Run the full automated suite and typecheck. Verify public pages, fixtures, membership catalogue and account onboarding; sign-in, password reset, profile save, admin/moderator/disabled role behavior, PIN enrollment/login/removal, catalogue create/delete, and anonymous/forged requests. Include mobile and cache invalidation.
3. Verify external consumers of any shared database, migration order, access-control rollback, and service-only execution. Run coordinated load tests only on isolated infrastructure.
4. Hold the merge if any existing feature is unverified or fails. Keep operational documentation private; no real records, credentials or production details in this public repository.
