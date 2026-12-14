# Administrator character test assets

Place the user-approved original `Leni.zip` here (2,655,227 bytes; SHA-256 `5f932a86acdf9fbdbad56759ab480186977ae4288ef6228d1071a34a1baf814b`). The administrator character test loads it directly; local registration remains available as fallback. The test is visual only, with no normal avatar rig retargeting.

## LENI three-way administrator review

The original ZIP is not modified. In the administrator world’s character test panel,
compare 원본, 부분구성 (original with wardrobe/scalp/hair fill), and 전체구성
(rebuilt independent body and crown while retaining the original face, wardrobe,
hair strands and named PMX skeleton). Changes are local to the player preview,
not an inventory grant, production avatar change or clone override.

The A/B files are authenticated encrypted deltas, not complete PMX redistributions.
The owner’s review link enables them for the current browser session after the
normal administrator login. Never commit the link or key. To run the comparison
test, expose the repo at localhost:8765, install Three.js 0.170.0 and Playwright,
and set `WITH_LENI_REVIEW_KEY` from the owner’s review credentials outside Git.
The Playwright test uses a local admin-world harness; it does not log into the
live deployment.

The ordinary administrator URL also works if a mobile launcher loses the
private fragment: choose a candidate, then paste the chat's review code or
the complete HTTPS review link in the in-panel entry. The browser remembers
the validated key; administrator login remains required. For the recovery
regression run `node tools/test-leni-review-recovery-browser.mjs` with the same
local fixture setup. The application's PIN is not needed by this test.
