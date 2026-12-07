# MASTER MOTION V2 — Stage 6 final integration (admin only)

Baseline main d2135ab14deef5e6227cf1991ecd3701873ce805. Stage 5 run 47716075126 CPU and desktop/mobile browser/audio passed; 481 frames, 407 deformation frames, 67 bones, 30 finger joints. Preserve V1, Usagi, backdancers, official world, original clip/audio and automation schedules. Preparation only; no stage-6 runtime claim.

## Sequential work
1. Record per-frame baseline of all 67 joints, root, contact, displayed skin and original 30 FPS / 16 s timeline. Check both exact frames and intermediate playback samples. Inspect abrupt angular motion (stage 5 maximum 39.79 degrees per frame), and distinguish intentional accents from defects.
2. Improve continuity of the inferred human choreography, especially asymmetric arm accents, long sweeps, neck/gaze, shoulder and spine isolation, weight transfer and transitions. Preserve source timing, high kicks and hand/floor support. No unobserved original-video detail may be presented as measured.
3. Diagnose remaining torso/limb clearance and mesh intersections. Stress baseline capsule overlap 6768 to 6744, 2394 guard activations; this is not proof of intersection-free skin. Add actual geometric checks where feasible; do not silently trade visible gestures or contact for collision metrics. Existing source floor penetration up to 2.461 mm is explicit; evaluate bounded correction separately and preserve original clip.
4. Verify all 1–5 lab regressions, 481-frame comparison and intermediate samples, deterministic seek, repeat/close/reopen, resource disposal, actual audio clock and frame timing, no new floor penetration, preserved support points, finite unit rotations and skin. Record desktop/mobile viewport CPU p50/p95, frame intervals, actual audio drift and missed frames. Browser emulation is not device FPS.
5. Admin-only comparison with independently selectable original V1 and final V2; retain stage 5 baseline for rollback and optional visual comparison. Require all mandatory CPU and browser checks to pass before merging. Actual Galaxy testing and original-video similarity are separate user-side/visual checks; no official world promotion.

## Acceptance
- No changes to existing V1 or other characters/production runtime. 67 bones and normalized weights retained; 481 frames, 30 FPS, 16 seconds unchanged.
- No added material floor penetration or support error; quantify residual intersections and any source-quality limitations. Do not claim elimination from proxies alone.
- No unexplained discontinuities added; report measured temporal metrics and trade-offs. Actual audio playback/seek/pause, access-revocation cleanup and PC/mobile viewport validation pass.
- Preserve previous lab entrypoints and tested behavior; merge only validated admin changes, report deployment separately.
