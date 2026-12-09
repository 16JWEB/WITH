# FIRESTARTER R12 — detail refinement, offline only

Reviewed source frames 22, 50, 55, 98, 104, 108, 113, 118, 123, 127, 132, 137, 143, 150. Source face orientation and hand directions are visually authored estimates; the head yaw/pitch rotation order was corrected after the initial test. The raised wrist is assigned by visible location in frames 108–124 rather than trusting a changing per-frame side label. Reuses R5 hand model observations on 44/100 corrected frames, including 8 reassigned observations; remaining 56 use authored finger flex/spread. No new inference or independent eye gaze or digit collision validation.

Actual local JUNI V3 2E 67-bone female rig (0.336m bind shoulder span), 33,382 vertices, 64,050 triangles. Mesh export 481 frames. Video H.264 481 frames, 16.033333 s; AAC from original audio 16.000000 s. Reused prior R11 raster frames for 381 verified identical mesh frames, newly rasterized 100 modified frames, relabeled and re-encoded the complete video. Software rasterization, not live WebGL.

| Measurement | R11 baseline | R12 |
|---|---:|---:|
| Mean existing AI projected body-segment error (deg) | 12.669009777 | 12.668972397 |
| Maximum local bone angular change (deg/frame) | 30 | 30 |
| Minimum visible vertex Y (m) | -1.7944e-10 | -1.1102e-16 |
| Head forward angular deviation from authored cue at ten checked frames (deg) | 25.8721 | 0.7013 |
| Wrist-to-middle direction deviation from same-frame target (deg) | 19.1525 | 2.9141 |

Head and wrist pre-correction metrics captured inside R12 after its bounded lumbar edit, before head/hand edit; these are internal target-fit metrics, not independent ground truth. Checked frames 22,50,55,108,113,118,123,127,137,143. Pelvis, thigh, shin and foot world positions unchanged in all 481 samples. Upper arm, forearm and wrist positions shift up to 15.284 mm from the lumbar edit. Head pitch at 118 = 18.5°, at 127 = 26.5°, at 137 = 20.7°. Frames outside 16–28, 44–67, 93–155 bitwise identical to R11 rendered mesh; 381/381. Existing floor phase and prior 12s contact geometry retained. No validation of dynamic balance, actual palm normal, finger self-intersection, independently estimated eye gaze or hair dynamics. User visual target differs from current torso depth and silhouette, and further source verification remains necessary. No production deployment, private source upload or automation change.

Local Git blob f1c5a335b211a9c86d3ada6dfc672e00e03cca3a matched remote. Local SHA256 21dc1b5a7a1f4b3711708a1e9d62f1ded28e600dbe366ec6e0ff0514762b2ceb. Code commit 25d0a87c7607521ef7dad4d52554a1c50a41e218. Runtime bundle d435dcec05c8538c725453bc229cf81be93c41a6.
