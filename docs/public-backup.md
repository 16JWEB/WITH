# Public-only personal backup (development)
- Public wallet and receipts read together in one IDB transaction. Includes public word-catch/matching histories and public local keys. Admin keys and DBs excluded.
- Home-only manual file export; no restore writes in this phase. Google OAuth client ID intentionally blank; user must configure a WITH-specific Web client, Drive API, authorized JavaScript origin, consent/test users. No secrets in repo.
- Drive: app-owned WITH/with-backup.json, history copies before overwrite. Manual confirmation before replacing different remote content. Auto updates only after an explicit successful backup while this home page remains visible and token valid. No cross-device merge.
- History is not pruned until end-to-end account and restore testing; never delete data in initial phase.
- Need enumerate all remaining public storage keys, audit ledger validation against real saves, test IDB and OAuth in browser, implement rollback-safe restore and ten-version retention before main merge. Test server cloud backup disabled. No production changes.

## Phase 2
- Full snapshot normalizes absent public databases to blank, canonical fingerprint, pre-restore downloadable copy and durable IDB rollback journal. Restore only on home without iframes, explicit confirmation and post-write verification. Recover interrupted restore via home button. Cross-tab game activity is NOT yet globally prevented: require closing all other tabs, and add game entry guards before shipping.
- Manual Drive overwrite checks the exact fingerprint shown to user. History listing and selection of latest ten implemented; no automatic deletion of older files until live integration test.
- OAuth ID remains unconfigured. Browser/real save and concurrent tab integration tests required; no main merge.

## Phase 3
- Same-origin Web Locks shared by public world and stable ABC frames; exclusive lock during backup snapshot and restore. Other active game tabs prevent capture/restore. Restore disabled on browsers without Web Locks; no unsafe fallback. Restore marker blocks fresh public gameplay and BFCache resumes reload. Stable game iframe removed when leaving route. Test world remains separate.
- Marker set before journal; cleared only after verified apply and journal deletion. In case of crash before journal insertion, recovery clears orphan marker (no writes occurred).
- Existing deployed old pages do not yet participate in lock; close all old game tabs before rollout. Browser e2e, full key audit and OAuth consent remain outstanding.

## Phase 4: storage audit and OAuth preparation
- Added four public per-game play counters, standalone ABC keyboard profile, released lake audio volume and public atmosphere settings. Fixed future admin Christmas atmosphere writes sharing the public key. Historic shared Christmas settings cannot be attributed retroactively. Device-only session orientation/cast state, admin PMX files, admin test keys and unrelated JINI records excluded.
- Google setup follows JINI's Web OAuth public client configuration, but requires a WITH-specific OAuth client to avoid sharing app scope. Authorized JavaScript origin: https://16jweb.github.io ; enable Google Drive API and consent screen, add test users in testing mode. Client ID only, no secrets. OAuth consent and live account validation cannot be completed from GitHub.
- Browser restore and concurrent-tab testing, current main integration and retention pruning still required before release.

- Public arcade keyboard profile `with-world-abc-v1` added; `with-abc-test-v1` excluded. Storage-filter and shared/exclusive lock policy executed in a simulated JS environment; backup modules syntax-compiled. No actual browser storage or Drive calls performed.

## Phase 5
- Restore rechecks confirmed local snapshot under exclusive lock. Drive upload is read back and verified. Added isolated Chromium/IndexedDB and cross-tab test workflow (uses synthetic coins, not user account). Automatic history deletion and real OAuth setup still gated. Auto-backup in current prototype only runs while home is open with a valid in-memory token; continuous in-game backup/session handoff is not yet implemented.

## Phase 6: same-tab return and retention
- OAuth access token and expiry plus SHA-256 remote fingerprint are stored only in same-tab sessionStorage after explicit consent. Never persisted in localStorage or backup; expires naturally, disconnect clears session. Token is accessible to scripts on this origin, so same-origin script security matters. No refresh token or background login.
- Returning from a public world to home resumes a previously authorized auto-backup, provided the verified remote baseline still matches. Five-minute polling remains home-only. During gameplay, local saves remain authoritative; no claim of background cloud backup. Restoring disconnects to prevent accidental upload of restored data.
- Prior backup copied and read back before replacement. Verified current upload precedes history cleanup; keep latest ten app-tagged history files, move older ones to Drive trash, never permanently delete. Cleanup errors are nonfatal. Actual Google integration remains unverified.

- Added mocked Drive session/retention/conflict regression test to CI. Actual Google account not used.

## Integration candidate
- Based on main dc56bd8e6f2b9fbe138d58271ee20b12557e56bc; reapplied only backup integration anchors in current home/world/ABC files. Other main changes retained. Original development branch preserved. Candidate is not production.
- Previous feature branch CI 48861610099 passed isolated Chromium and mock Drive tests. Candidate adds a home UI export/admin visibility regression. Google account tests and actual mobile tests remain outstanding.
- OAuth setup: create a dedicated Web client in Google Cloud, enable Drive API, set authorized origin https://16jweb.github.io, configure consent screen and test users. Insert only the public client ID in world/with-backup-config.js. Do not reuse JINI's credentials or share a client secret. No deployed account has been connected.

## Cross-device candidate
JINI latest shared mobile/desktop sync inspired reconciliation. Keep a device-local common fingerprint + Drive file ID (no credential), auto upload only if remote remains unchanged, auto restore only if local remains unchanged, require choice on unknown/divergent data. No wallet ledger merges. First upload remains explicit. Compare UI shown after connection. Cross-device candidate not released until CI and live verification.
