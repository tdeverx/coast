# PKCE and short-video qualification

Follow-up to [the first backend QA batch](2026-12-11-backend-qa.md). The user approved the smaller of 120 seconds or 25% runtime, and migrating new Trakt connections to PKCE. These changes remain on the same uncommitted branch for one eventual PR. Other findings are not accepted by proximity.

## J01: duration-relative qualification

All video qualification and cleanup paths now use `min(120 seconds, runtime × 0.25)`. Unknown/nonpositive/nonfinite durations retain the 120-second guard. Actual elapsed playback remains bounded independently of position changes; client seeks do not earn played time. Qualification is separate from the unchanged 90% watched boundary. Completion clears title/edition resume state and does not create another watch on subsequent reports. Audio thresholds are unchanged.

Unit controls cover short/long/unknown durations and seeking. The playback database suite verifies a one-minute video remains unqualified after a position jump, saves progress after fifteen real seconds, then records exactly one watch and clears resume at 54 seconds. Existing account-generation, fallback and quality-handoff tests remain green.

## T01: browser authorization

New settings and onboarding links use [Trakt's PKCE flow](https://developer.trakt.tv/docs/pkce) with a fresh 256-bit verifier, S256 challenge, random state, exact HTTPS callback URI, signed-in session binding and a ten-minute deadline. The verifier and selected sync permissions remain encrypted server-side. No new sign-in sends a client secret. The callback validates ownership, session, state, origin/path, duplicate query fields, expiry, application identity and claimed/consumed attempts before publishing a link. Compare-and-swap claims prevent overlapping callbacks or replaced requests from spending/publishing stale consent.

Tokens are saved before profile verification so transient profile outages do not consume another code. Provider cooldowns remain effective; rejected codes are cleared with actionable errors. Onboarding linkage commits atomically with the connected account. Successful settings links return to the selected connection; onboarding links return to onboarding. The old production code-entry endpoints, polling and controls are removed. The UI reference's isolated pairing-code example remains outside this backend migration for its own review.

Existing connections are retained. Legacy refresh can use its existing client secret; PKCE tokens retain their exact redirect URI across rotating refreshes and omit the secret. New application configuration accepts client ID alone and shows the required callback address. Administrators must register `https://<coast-host>/connections/trakt/callback` with Trakt and open Coast through that HTTPS address when linking. OAuth calls stay on [auth.trakt.tv and account API calls on api.trakt.tv](https://developer.trakt.tv/docs/authentication-oauth).

## Verification

- 43 distinct database tests passed across Trakt token scope (10), onboarding/auth discovery (8), and playback generations (25). These use disposable databases and synthetic identities; repeats are not double-counted.
- Focused unit/contract/controller checks passed, including secret-free authorization/refresh payloads, legacy refresh, per-feature consent, and the connection button's redirect.
- Production-build browser flows passed for settings and onboarding at 1440×1000 and 390×844. Page identity, meaningful content, no framework overlay, no JavaScript exceptions, connected identity and the S256 exchange were checked. Screenshots were inspected after transitions settled. The Browser plugin was unavailable; the repository's installed Playwright browser was used. Its fixture used local HTTPS and synthetic Trakt responses, with no live account linked or history changed.
- Browser console 403s were traced to `onboarding_required` for background heartbeat/diagnostic requests while the synthetic member was still onboarding. They are existing gates, not authorization failures or a reason to bypass onboarding.
- Full default suite: 1,429 passed, 1,047 environment-gated skips, zero failures. Tests for the removed device-polling workflow were retired; bounded import refresh, hidden-page handling, failure recovery and teardown remain covered. UI reference usage counts were regenerated without changing approval state.
- Type checking (zero errors/warnings), production build, code/UI inventory, source style and diff whitespace checks passed. Source receipts retain the first batch's historical evidence and advance only this approved scope.
- Fixture servers, the synthetic browser database and disposable PostgreSQL container were removed after validation. Fixture keys and runtime data were deleted; only non-sensitive screenshots and the summarized browser result were retained outside the repository.

Live Trakt application approval and registered redirect configuration have not been changed or tested. The local fixture proves Coast's flow and payloads, not acceptance by a real Trakt application. No production dependency, schema migration, commit, push, PR or live-data change was added.

## Next decision

T02 remains open: when a user selects Import while linking but recurring synchronization is disabled, should linking still perform one initial import without enabling recurring server-wide jobs? Do not silently change this policy. J02 playback ordering, managed-profile verification, the historic scrobble 422 and the UI/UX findings remain open.
