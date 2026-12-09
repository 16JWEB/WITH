# FIRESTARTER R6 — isolated offline floor candidate

Source: original 481 frames at 30 fps, reviewed again at 6-frame intervals from 390 to 480. Manual observations: back-facing turn around 402, crouch around 414, bilateral hand support around 420, roll to supine by 432, screen-left leg straight up after 438. These are visually authored pose/depth cues, not calibrated motion capture. No private video or observations committed.

Local render: actual JUNI V3 2E, 67 bones, 33,382 vertices, 64,050 triangles, 481 frames. H.264 16.033333 s, original AAC 16.000000 s. Offline software rasterizer, not live WebGL. Runtime bundle revision d435dcec05c8538c725453bc229cf81be93c41a6. R6 module SHA-256 b4b0197c9250a69304e82129f54b412eae96d6dc365a5ba2e1e0f4d0a1b1dcd4; Git blob 20f68b4d34ff27904ee875e41b8083f2bf79bffc.

| Metric | R5 | R6 |
|---|---:|---:|
| Maximum local bone change per source frame (degrees) | 30.000000000001315 | 30.000000000001315 |
| All visible mesh coordinates on frames 0–396 | baseline | bitwise identical (397 frames) |
| Frame 360 opposing hand mesh vertex gap | 1.068860346 mm | identical geometry |
| Horizontal toe displacement, fixed 214 prior stationary samples before frame 396 | 2.076684242 m | unchanged geometry in tested interval |
| Frame 420 left/right minimum hand vertex height | 0.226421641 m / 0 m | approximately 0 m / 0.037287491 m |
| Mean source-model projected segment direction error (degrees) | 11.248330968 | 12.094673381 |
| Frames 399–439 projected direction error (degrees) | 22.285621648 | 31.424333365 |

R6 has both hands within 5 cm of ground for 52 of 61 frames (420–480); minimum visible mesh y in modified interval is -0.008303786 m. Foot metric is preserved in its previous tested interval; new floor foot contact and center-of-mass support are not validated. The hand metric is nearest ground vertex, not evidence of load-bearing or palm pressure. Finger flexion is softened in the support phase but self-collision/triangle penetration is not verified. R6 visibly corrects raised screen-left leg and substantially reduces 14s bilateral hand height mismatch. Floor direction error nevertheless regresses; source-model measurements are not independent 3D ground truth, but must not be discarded. No production deployment. No changes to existing content or automation.

Next: source-aligned per-limb depth and direction refinement, true visible mesh support/collision tests, independent camera calibration and live playback validation. Keep R5 as the fallback.
