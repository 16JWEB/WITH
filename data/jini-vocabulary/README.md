# JINI vocabulary mirror

This folder holds data only. Nothing in the WITH runtime or PWA imports or precaches it.
The upstream source is 16JWEB/JINI main. The three JSON arrays preserve every exported WORDS field (including IPA, reviewed examples and other senses). The manifest stores source commit, Git blob digests, byte counts and counts. The version changes only when JSON changes; the source commit is the commit that produced the saved snapshot, not the last check time.

The workflow checks hourly at minute 17 UTC and can be run from Actions > Mirror JINI vocabulary > Run workflow. Its first run is also triggered by the setup push. A read-only extraction job follows JINI's actual data script order, validates all records, and sends only JSON to a separate write-enabled publishing job. No source scripts run in the write job. If source files, data schema, word counts, existing headwords or checksums fail validation, the job fails without publishing. Intentional deletions/renames require manual review and migration. New words in the JINI study manifest are included automatically. No changes means no new commit. Git history is the rollback archive.

To roll back, disable the mirror workflow temporarily, then restore all four JSON files from the same known-good commit. Re-enable only after the upstream problem has been corrected. No user save data or TTS is included. The first future runtime integration must explicitly load only the requested level and handle its own offline/cache strategy.
