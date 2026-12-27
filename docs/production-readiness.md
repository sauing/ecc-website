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
