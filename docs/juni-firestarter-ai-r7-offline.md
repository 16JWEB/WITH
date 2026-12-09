# FIRESTARTER R7 — offline actual mesh review

The original 481 source timestamps are preserved. R7 builds on R6, refining only frames 397–480 using existing source-model screen directions and a bounded estimated-depth adjustment. The raised screen-left leg receives a conservative gain. Bilateral palm IK has four outer iterations and uses visible geometry height. Final clearance checks the actual displayed body, hands and head, not only the prior proxy mesh. No new independent source inference or calibrated 3D motion capture is claimed.

Actual local render: JUNI V3 2E, 67 bones, 33,382 vertices, 64,050 triangles, 481 frames; H.264 16.033333 s, original AAC 16.000000 s; offline software rasterizer. Runtime revision d435dcec05c8538c725453bc229cf81be93c41a6. Code SHA256 d769b90c53916671607ffdb325f518f70fda5f453e0efd372b051d11737f4b6b, Git blob 35efeecc6e9ea58a3f83b34aeb135c4d2b38dacf (matched remote). Code commit 6629b1e61679ecabcfc0206ea01736c8052c3ee1.

| Actual measured metric | R5 | R6 | R7 |
|---|---:|---:|---:|
| Whole source-model projected segment error, degrees | 11.248330968 | 12.094673381 | 10.730374315 |
| Frames 399–439 projected segment error, degrees | 22.285621648 | 31.424333365 | 20.353507696 |
| Maximum local bone angular step, degrees | 30 | 30 | 30 |
| Frame 420 actual left/right hand minimum vertex height, metres | .22642164 / 0 | 0 / .03728749 | .02669179 / .0001 |
| Both actual hands within 5cm of floor, frames 420–480 | 7/61 | 52/61 | 60/61 |
| Minimum actual visible vertex Y, frames 397–480, metres | -.007707169 | -.008303786 | .0001 |
| Maximum hand-floor distance across frames 420–480, metres | .8721522 | .1571583 | .08272835 |

Frames 0–396 of rendered geometry are bitwise identical to R5 and R6: 397 frames, preserving frame 360 proximity and the previous 214 stationary-toe test intervals. This does not prove new floor foot stability. The projected errors are against existing AI observations, not independent ground truth. Nearest hand vertex proximity to the plane does not establish actual force-bearing support. No calibrated centre-of-mass or dynamic support test performed.

Nonadjacent triangle intersection diagnostic on each actual temporary hand mesh (1044 triangles/side), using strict interior segment-triangle intersections and excluding shared indices, found 11,475 left and 11,405 right intersecting triangle pairs across frames 397–480 in both R6 and R7. Every one of the 84 frames had intersections. The counts include potential original overlapping component seams; coplanar intersections are excluded. This is not a validated digit-specific collision count and does not establish complete finger collision removal. A dedicated hand topology/digit collision repair is necessary. No new finger inference was performed. Visual review still shows squat depth and arm placement differences.

The full offline comparison video was checked for 481 video frames and original audio. Do not promote to main/live world until finger topology, physical support and live playback gates pass. Existing content and automation unchanged; no private source or observations committed.
