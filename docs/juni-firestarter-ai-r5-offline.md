# FIRESTARTER R5 offline candidate — verification

R5 uses the R4 baseline and adds confidence-gated screen-direction refinement, hand retry observations, a bounded 12 s palm-proximity solve, and a manually authored floor-entry support candidate. Private source footage and observations remain outside GitHub. The original 481 timestamps remain unchanged.

Actual offline test: JUNI V3 2E, 67 bones, 481 rendered frames; H.264 30 fps video (16.033333 s), original AAC audio (16 s).

| Metric | R4 | R5 |
|---|---:|---:|
| Detected hand slots / 962 | 288 | 336 |
| Accepted hand slots / 962 | 251 | 285 |
| Both hands accepted frames | 55 | 59 |
| Mean projected body-segment direction error (degrees) | 12.155680659316538 | 11.248330968037582 |
| Floor frames 399–439 projected direction error (degrees) | 21.544186874983023 | 22.285621648036912 |
| Maximum local bone angular step (degrees) | 30 | 30.000000000001315 |
| Horizontal toe displacement on the same 214 source-stationary candidate intervals (model units in metres) | 2.0766842423275724 | 2.076684242327572 |
| Frame 360 nearest opposing hand-mesh vertex distance (m) | 0.10695750134967091 | 0.0010688603463294127 |
| Frame 360 wrist separation (m) | 0.18436643660776109 | 0.09220094006593779 |
| Frame 420 minimum hand-surface heights (m) | 0.2833379508419749, 0 | 0.2264216409263231, 0 |

Hand retries used the same MediaPipe model as R4 with wrist-oriented rotated crops, inverse coordinate mapping, contrast variants and original ownership/ambiguity gates. All R4 accepted observations were preserved. This is not independent ground truth. Accepted hand slots do not imply all 21 landmarks are accurate.

The projection error is against source-model observations, not independent calibrated 3D truth. The near-contact measurement is vertex-to-vertex proximity, not verified surface collision or nonpenetration. Floor-entry orientation is partly authored because monocular depth and ownership are ambiguous; floor direction error worsens slightly and one hand remains elevated by 22.6 cm at frame 420. Minimum visible mesh height in final offline render is -0.007707169 m. The existing R4 lower-body stationary-toe metric is preserved; this does not guarantee all feet are planted.

Local tested module SHA-256: e13af3c60c4b23e49b73a0f665fff9795e5b3145b61c77833810b8010f9e4c7c.
Code commit: c7047bc52c138f8ce405d5e554201967e1cfcab6.

Do not promote to main or live world. Next gate: bilateral palm support and trunk/pelvis depth consistency at 13–16 seconds, actual surface collision and penetration checks, further hand recall, live in-game review. No changes to automation.
