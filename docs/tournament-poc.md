# Tournament experience

The public `/tournaments` page uses [TournamentCard](../app/tournaments/tournament-card.tsx) for each published event. Active admins can create a tournament, save a private draft, or publish from `/admin?section=tournaments`. Open **Edit tournament** to change details or publish a saved draft. Publishing changes to a live tournament updates its existing card. Leaving the poster field empty keeps the current image.

The [tournament migration](../supabase/migrations/20261229222606_ecc_web_tournaments.sql) requires the ECC staff table and seeds the current ECL event. Supabase recorded it as `20261229224550_ecc_web_tournaments` in the shared project on 29 December 2026. The signed-in local admin portal showed both forms and the public listing showed one ECL event. Draft and publishing tests used an isolated database. The public list refreshes on publication and has a 60-second cache.

On a new database, the site shows the bundled event and the admin page is read-only until the migration is applied.

The [deletion migration](../supabase/migrations/20261229225036_ecc_web_tournament_delete.sql) enables **Delete tournament** for active admins. Supabase recorded it as `20261229225842_ecc_web_tournament_delete` in the shared project on 29 December 2026. The confirmation names the event and its date. Confirming permanently removes that version and its uploaded poster. A published tournament disappears from the public page on the next visit. An edit made after the confirmation opened requires a fresh review.

The prototype team and admin views remain at `/tournaments/team` and `/tournaments/admin`. Their sample records stay separate from the public listing. The notes below describe the original prototype.

This is an explicitly labelled, public, in-memory prototype. React context shares changes across client-side navigation under the tournament layout. Refresh resets the prototype. There is no authentication, database, payment gateway, email delivery or real booking. Use fictional data only. Admin preview does not grant privileges.

Implemented: catalogue and format/period filters; rules dialog; sample team registration with duplicate detection; separate entry/payment status; waitlist; captain status, squad editing and demo receipt; simulated successful/failed checkout; cancellation/refund-pending; admin creation and draft publishing, capacity-aware approval, payment filtering and demo payment/refund updates, CSV export and email preview feedback.

Approved/confirmed entries reserve capacity. Waitlisted or submitted entries do not. Payment is requested only after approval. Cancellation releases capacity. All dates, fees and fixture examples are illustrative; live/past lists intentionally empty. No public personal/payment records are exposed; seed entries are fictional. The shared header retains existing sections and adds Tournaments.

Before production: authenticated captains and server-enforced board roles; persistent database with tenant/ownership constraints; transactional slot reservations and duplicate controls; provider checkout with verified idempotent webhooks (never trust client success); audit trail for manual payments; verified sender/email queue; price/refund/weather/eligibility policies; final dates and assets; real fixtures/results and accessibility/security testing. No real data or money may be used until those are in place.

## Verification (18 October 2026)

- Production build: all 21 routes generated successfully.
- Browser: register fictional QA Demo XI, verify submitted entry in admin, approve, reject another approval at capacity, simulate failed payment then successful retry, confirm shared totals/status.
- Browser: create fictional QA Invitational draft, publish, verify on public catalogue.
- Mobile 390px: page width stays within viewport. Tablet 900px: compact navigation bounds fit, including crest and Join ECC. Desktop public page visually inspected.
- Browser console error check: none observed during tested flow.
- Tests use in-memory records; no test data is included in the deployed seed.
