# Production readiness
The two video checklists are a review backlog. Confirm applicability against the live product before closing an item. A successful build alone does not establish operational or legal readiness.

## Engineering
- [x] Optimize the referenced large static artwork. Add a CI asset-size regression limit.
- [ ] Measure initial transfer sizes, LCP, INP and CLS on mobile and desktop; review p95 API latency and errors.
- [ ] Debounce search where requests are made on keystrokes, paginate large results, verify N+1 queries and indexes using actual query measurements.
- [ ] Check cache headers and Brotli on deployed static assets; use cache only for safe public or scoped data. Measure before adding Redis.
- [ ] Check loading/error/empty states, responsive layouts, layout shifts, keyboard navigation and meaningful alt text. Optimistic UI only for operations with conflict recovery.
- [ ] Verify server-managed credentials, role enforcement, RLS/SQL injection defenses, abuse rate limits, secure cookie/session settings and recovery. Let the auth provider manage password hashing.
- [ ] Verify API deadlines, bounded retries, duplicate-write protection and circuit breaker behavior. Stateless hosting and managed load distribution already reduce scaling complexity; add queues only for proven long-running work.
- [ ] Verify automated backups and restore drills, structured redacted logs, tracing, integration coverage, production alerts and rollback runbook.
- [ ] Require passing checks before production merge. Verify preview against production-like data without using real private records.

## Privacy, accessibility and consumer-facing checks
- [ ] Identify actual data controller, contact, processors, collection purposes, retention and deletion/access request workflow before publishing a privacy notice.
- [ ] Review terms, fees, payment/refund responsibilities and eligibility with the actual operator. Do not invent refund promises or commercial terms.
- [ ] Inventory cookies, storage, analytics, embedded services and third-party SDKs; classify necessary vs optional. If consent is required, prevent optional tracking until consent, offer equally accessible reject/accept and withdrawal.
- [ ] Review every form for minimum necessary fields and appropriate notice/consent where consent is the basis.
- [ ] Review protection of children's data and club photography permissions where applicable; confirm age/guardian workflow if needed.
- [ ] Review business/contact information, claims, reviews, fees, dark patterns, unsubscribe functionality where marketing is sent, and licences for stock images.
- [ ] Run keyboard, contrast, zoom and screen-reader checks; do not treat alt text alone as accessibility compliance.
- [ ] Test access and deletion requests across the website's owned records and processors; do not delete shared-project identities indiscriminately.

References: https://web.dev/articles/vitals ; https://autoriteitpersoonsgegevens.nl/vraag-van-de-maand/hoe-zorg-ik-dat-cookies-op-mijn-website-aan-de-regels-voldoen

## ECC notes
- Homepage image requests are staged, the gallery rotates only while visible, and optimized static WebP photos replace heavy references. Legacy public URLs remain available. Verify appearance, mobile first paint and crossfade in preview.
- Sensitive client forms explicitly submit POST, including if JavaScript fails. Verify no password, PIN, email, phone or address appears in URL parameters with scripts disabled.
- Required release checks cover real admin/account migration suites, TypeScript, build and static assets. Preview integration and production configuration verification remain necessary.
- Review SportsPlus registration, programme mapping, tournament deadlines and demos. Confirm data sharing with Google and SportsPlus, ownership and retention of profiles, and club photograph permissions. Keep membership and payment statements aligned with SportsPlus.

## Cross-site implementation roadmap — 27 December 2026

Keep this list synchronized across ECC and Wicketboard; the original checklists above remain the release backlog. **Normal expected usage: ~70 users; target: 200 concurrent users.** A synthetic benchmark is not a production capacity guarantee. Prioritize improvements to the current Vercel/Supabase stack; no Redis, additional servers or paid upgrades without measured need and owner approval.

| Priority | Feature / gate | Wicketboard | ECC |
| --- | --- | --- | --- |
| P0 | Images, CSS, JS and lazy loading | WebP, asset budgets, route splitting merged; measure real browser transfer/paint | WebP, deferred gallery and asset budgets merged; measure mobile LCP and image/CSS bytes |
| P0 | Request reduction and caching | Serialized/coalesced polling merged; session-scoped initial read and deferred secondary data proposed; never cache live auction/private responses across users | Notice caching and visible-only polling merged; 60-second public membership catalogue cache proposed; admin/account reads remain uncached |
| P0 | Atomic, idempotent critical writes | Next: make bid and sale/unsold/advance transitions atomic, protect against concurrent admin actions, retries and duplicate ownership | Confirm squad, availability and membership writes have correct transaction/uniqueness protections where applicable |
| P0 | Database health and Realtime | Profile slow queries and RLS, indexes, connection limits and pooling; verify Realtime lag, reconnect and fallback without multiplying reads | Profile public and authenticated queries, N+1, indexes, pool utilization and home/fixtures data dependencies |
| P0 | Load and resilience release gate | 20 browser clients functional workflow; automate repeat; ramp 10/70/150/200 authenticated clients, including bids, reconnect and refresh; verify database health and p95 | 200 public warm-cache HTTP requests locally; run staged cold/warm, mobile and mixed public/auth flows with real dependencies |
| P1 | Reliability and security | Measure timeouts/backoff, failure isolation/circuit breaker and session retention; role/session/RLS and expiry checks | Measure timeouts/backoff, failure isolation and unauthenticated/authorized access; retain server-side form validation |
| P1 | Observability, backups and recovery | Establish p95, DB CPU/memory, connections, Realtime delay, alerts and restore/rollback drill | Establish web vitals, Vercel errors, DB CPU/connections, alerts and restore/rollback drill |
| P1 | Automated functional regressions | CI lint/tests/build/assets; add repeatable browser suite for join, auction, fantasy scoring, imports, leaderboards and mobile | CI typecheck/tests/build/assets; add browser coverage of fixtures, registration, account/admin, gallery and mobile |
| P2 | Accessibility, privacy and legal readiness | Complete original checklist for accounts, league data, cookies and accessibility | Complete original checklist for forms, SportsPlus/Google, children's data, photographs, cookies and accessibility |

**Testing safety:** Use only a separate staging project and temporary synthetic `PERF-QA-*` league. Never modify, delete, copy or stress the real Test League or production records. Delete only verified synthetic records afterwards and verify zero leftovers. Do not exercise a preview against production dependencies. Run the existing k6 gate plus the browser scenarios before any 200-user capacity claim. Preliminary targets: p95 API latency below 500 ms, error rate below 1%, no unintended logout or inconsistent/duplicate bid/sale, and no DB health degradation; adjust only with documented evidence. Measure mobile LCP/INP/CLS and cold/warm request counts separately. Production rollout requires owner review, CI and a recovery plan.

### ECC public catalogue validation (review branch)
- Local production build and TypeScript check passed; 15 admin and 7 account tests passed.
- Mock Supabase endpoint: first request returned 503, SDK retried and recovered; next page response 20 ms. 200 simultaneous warm-cache membership HTTP responses passed, zero additional upstream reads, slowest response 1032 ms on the shared local test host. Not a real Vercel/Supabase or mobile rendering test.
- Immediate invalidation after an authorized admin mutation is implemented; verify the authenticated admin edit-to-public refresh flow in isolated deployed staging before closing the release gate.

### Database health (review branch)
- See [database-health.md](database-health.md) for the read-only, scoped operational procedure and database index verification. Keep actual monitoring metrics and private findings outside this public repository.
- PIN owner index and admin PIN regression test proposed. Verify catalogue schema, authorized admin invalidation and real deployed cache behavior; full sustained 200-user testing and the original release backlog remain open. No production data changes or additional infrastructure.
