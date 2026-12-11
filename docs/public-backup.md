# Public-only personal backup (development)
- Public wallet and receipts read together in one IDB transaction. Includes public word-catch/matching histories and public local keys. Admin keys and DBs excluded.
- Home-only manual file export; no restore writes in this phase. Google OAuth client ID intentionally blank; user must configure a WITH-specific Web client, Drive API, authorized JavaScript origin, consent/test users. No secrets in repo.
- Drive: app-owned WITH/with-backup.json, history copies before overwrite. Manual confirmation before replacing different remote content. Auto updates only after an explicit successful backup while this home page remains visible and token valid. No cross-device merge.
- History is not pruned until end-to-end account and restore testing; never delete data in initial phase.
- Need enumerate all remaining public storage keys, audit ledger validation against real saves, test IDB and OAuth in browser, implement rollback-safe restore and ten-version retention before main merge. Test server cloud backup disabled. No production changes.
