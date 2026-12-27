# Concurrent load release gate

Goal: 200 simultaneous virtual users (normal expected population ~70). No capacity claim until measured end-to-end. Use a separate staging deployment and separate database/API dependencies, never the existing Test League or production. Do not copy real member records. For Wicketboard create a fresh synthetic league named PERF-QA-<unique>, seed synthetic players/auction state, and delete only that league's test records afterwards. Verify zero leftovers. Do not run these tests against production or shared production dependencies.

Install k6, then run each load step independently, starting with VUS=10 and increasing to 70, 150, 200 and optionally 250. Example (replace staging URL and set environment variables securely):

    k6 run -e ISOLATED_STAGING=yes -e BASE_URL=https://isolated-staging.example.invalid -e VUS=200 load-tests/staging.js

For Wicketboard also provide SUPABASE_URL, SUPABASE_ANON_KEY, QA_LEAGUE_ID and QA_LEAGUE_NAME for the isolated project. The Wicketboard script measures read-only database requests; it does not simulate authenticated auction writes or WebSocket delivery. ECC measures public route responses, not images or browser rendering. Test authenticated workflows separately with synthetic data. Review p95 latency (<500ms preliminary target), failed requests (<1%), check success (>99%), DB CPU/connections, realtime delivery and freshness, browser loading metrics, and Vercel function errors. Stop the ramp on errors or saturation. No paid upgrade or database index changes are included. For realistic peak auction events and synchronized clients, add a separate staging browser/Realtime scenario before declaring capacity verified.
