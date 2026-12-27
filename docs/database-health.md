# ECC database performance and release health

Keep operational measurements, database topology, exact security findings and production logs in private release notes, not in this public repository.

## Database change

The device PIN credential table already has a primary key for device lookups. The new owner-leading index supports PIN rotation/revocation and the foreign-key cascade when staff records are removed. It does not change credential storage, permissions, lockout behavior or profile data. The existing PIN claim function is transactional and locks the credential row. The additional index was verified using the isolated migration suite, including staff deletion cascade and continued denial of browser credential reads. No production speed claim is made for a small table.

## Release health checklist

- Run [scripts/database-health.sql](../scripts/database-health.sql) using authorized database monitoring access; keep results private. It is read-only and excludes raw SQL, credential values and application records.
- Monitor database CPU, memory, disk/IO, connections, lock waits, deadlocks, query latency, cache efficiency, Realtime where applicable and Vercel function errors. Compare before, during and after isolated load tests. An idle snapshot cannot certify peak capacity.
- Review performance advisor findings and query plans before adding indexes; do not enable blanket RLS, drop indexes or change grants without a scoped migration and functional regression tests. Use managed pooling rather than adding infrastructure without measured need.
- Verify catalogue schema prerequisites, public-cache freshness/invalidation and authorized account/admin workflows in isolated staging. The existing data migrations require a reviewed deployment rather than automatic production seeding.
- Normal expected usage is around 70; target is 200 concurrent users. Ramp safely against isolated test infrastructure, not production. Preliminary goals are p95 API under 500 ms, unexpected errors under 1%, no unintended authentication failures and no resource saturation. Fail the release gate if sustained load exceeds the thresholds.
- Confirm alerts, backups, restore drills, rollback procedure, mobile Web Vitals and the original [production-readiness checklist](production-readiness.md). No paid infrastructure change without owner approval.

This change includes an index and diagnostics, not a production deployment or a full 200-user capacity certification.
