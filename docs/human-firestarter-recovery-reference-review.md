# Recovery reference verification — 2026-12-07

Reopened the three mounted source files and decoded original frames using FFmpeg timestamp seeking. **Earlier filename roles were reversed**. Correct roles:

- Actual human normal speed: 삐걱삐삐걱 - YouTube - Chrome 2026-12-07 16-16-44.mp4, SHA256 08e435320604296dd67cf7c8022e7fe086a50f2d8a64b326690dc88df0c9a802, video 24.866433s / 695 frames.
- Actual human slow speed: 삐걱삐삐걱 - YouTube - Chrome 2026-12-07 16-20-55.mp4, SHA256 e2a80a8189fc6f4e583c5150aa0429f0e23790e22992889a024e9ffb1c96528d, video 45.081300s / 1275 frames.
- Animated music-video reference, hands/details only: 삐걱 또 삐걱 K_DA - Firestarter - YouTube - Chrome 2026-12-07 16-18-24.mp4, SHA256 e6912cf4986ba362d77e2124bef9bfbd14f9196325d6bd614052cb5b4169b889, video 20.973467s / 567 frames. Do not use its camera or whole-body trajectory as primary motion.

Both human videos show matching visible poses at 16 reviewed time points using normal timestamp = game audio time + 7.3s, slow timestamp = 2 * game audio time + 9.8s. This is visual corroboration of prior audio alignment; subframe offsets not newly measured.

| Audio t | Normal recording t | Slow recording t | Visible reference cue |
|---:|---:|---:|---|
| 0 | 7.30 | 9.80 | upright cross-step, arms close |
| 1.65 | 8.95 | 13.10 | knee lift with crossed upper-body gesture |
| 3.00 | 10.30 | 15.80 | arm extends outward, upright transition |
| 5.25 | 12.55 | 20.30 | hands offset, knees slightly flexed |
| 6.45 | 13.75 | 22.70 | high diagonal kick, hands lower together |
| 6.87 | 14.17 | 23.54 | returning from kick, weight transfer |
| 7.18 | 14.48 | 24.16 | lifted/bent leg, torso turn and offset arms |
| 7.53 | 14.83 | 24.86 | deeper knee bend with upper-body accent |
| 7.79 | 15.09 | 25.38 | side-on stance, arms behind/down |
| 8.01 | 15.31 | 25.82 | continued bent-knee recoil |
| 9.20 | 16.50 | 28.20 | broad arm sweep above shoulder level |
| 10.60 | 17.90 | 31.00 | overhead arm rise with bent rear leg |
| 12.45 | 19.75 | 34.70 | second very high kick, nearly vertical |
| 13.85 | 21.15 | 37.50 | low rear-facing descent, arms extended to sides toward floor |
| 14.65 | 21.95 | 39.10 | supine position, one leg near vertical, arms wide |
| 16.00 | 23.30 | 41.80 | vertical leg hold with arms out |

The wide sideward arm support is important: don't substitute narrow symmetric push-up stance. Maintain transitions in the original sequence, including the bent-knee recoil and asymmetrical arms rather than independently posing each cue. Exact hand/finger shape, depth, anatomical side under possible mirroring and contact force are not measured from these distant frames; detailed crops and original animated reference must be inspected before claiming those details reproduced. No source media committed.

Stage 1 run 47787249508 CPU bake test had passed, browser playback was still running at observation; no comparative speed result or most-natural baseline established yet. Keep main and recovery branch unchanged pending that run. This evidence branch adds a read-only diagnostic for baked clip artifacts. It measures local signed angular velocities/accelerations and root motion, distinguishes accent windows from transitions, and flags discontinuities; these are diagnostic rankings, not visual pass/fail. Run node tools/analyze-human-recovery-continuity.mjs <artifact directory> after download. No animation modification, no deployment.