# R10 user-marked turn phrase — offline review

Original source frames 90, 98, 104, 108, 113, 118, 123, 127, 132, 137, 143, 150 reviewed against user annotated frames 108, 113, 118, 127, 137. Manual screen-space pose cues and hypothesized depth, not new calibrated 3D inference. Keep anatomical right (rig L) as the raised arm during 108–127, opposite arm near the body. Independent pelvis/chest/head orientation, bounded hip shift, foot IK, coarse open-hand pose; R10 second iteration improves 104 arm timing, head pitch, foot orientation and 137 knee flexion.

Actual local JUNI V3 2E software rasterization: 67 bones, R8 shoulder span .336 m, 33,382 vertices, 64,050 triangles, 481 frames, H.264 16.033333 s and original AAC 16 s. Runtime revision d435dcec05c8538c725453bc229cf81be93c41a6. Final local and remote Git blob both 26cdea1a1533b2b199939864f24aa129aa7b6ae6. Code commit 2e10fe4edb164389ae73bcb3ee50a9b3ca32775b.

| Metric | R9 | R10 initial | R10 final |
|---|---:|---:|---:|
| Whole projected segment error against existing AI observations (deg) | 11.0912 | 13.2593 | 12.9360 |
| Same error, frames 91–156 (deg) | 6.2018 | 20.0892 | 18.0182 |
| Max local bone angular change (deg/frame) | 30 | 30 | 30 |
| Both ankle joints cumulative horizontal travel, 105–127 (model m) | 1.027071 | .163833 | .158548 |
| Identical R9 mesh frames outside correction interval | baseline | 415/415 | 415/415 |

At frame 113 the non-raised R hand relative height to its shoulder changes from +.272 m to -.528 m, at 118 from +.401 m to -.533 m. Raised L hand remains +.475 and +.465 m above its own shoulder respectively. Minimum final visible vertex Y is -6.05e-10 m (floating point precision). Not evidence of physical balance, hand self-collision clearance or sole contact throughout. The corrected interval intentionally disagrees with some existing AI labels; the increased direction error cannot be dismissed or treated as proof of success. Visual review still shows differences in pelvic roll, arm depth, head facing, knee and finger detail. Hair remains rigid head-linked and eye gaze not independently solved. Existing R9 initial corrections, R8 proportions, R7 floor phrase preserved in rendered coordinates outside 91–156. No production deployment, no private source uploaded, no automation changes. Keep R9 fallback and require corrected source labels and live verification before promotion.
