# FIRESTARTER R4 private offline evidence

- Source: 481 frames, 30 fps, 16.033 s video, 16.000 s audio. Source SHA256 cfabf528c33ec7136f83f747d67efc268d2e5c9d10768e37886cc21aae50c49a. No private source or observations committed.
- Official MediaPipe Hand Landmarker v1, SHA256 fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1; package run 48337585512, artifact 16299989732.
- 481 frames analyzed; 288/962 hand slots detected; 251 pass wrist-ownership >=0.45 and ambiguity rejection; both accepted on 55 frames. Each accepted observation contains 21 estimated landmarks; ownership is not per-landmark accuracy. No independent hand model used.
- R4 actual offline JUNI V3 2E geometry, 67 bones, 33,382 vertices, 64,050 triangles, 481 frames. Runtime bundle revision d435dcec05c8538c725453bc229cf81be93c41a6. Software rasterization, not live WebGL.
- Max per-frame local bone rotation R3 30.000000000000824 deg, R4 29.999999999999993 deg. Original frame timestamps preserved.
- R3/R4 mean projected body-segment direction error relative to same source-model observations: 11.4304 / 12.1557 degrees (regression). Frames 399–439: 24.5655 / 21.5442 degrees. This is not independent 3D validation.
- Same 214 source-stationary near-floor shoe samples, horizontal toe displacement sum R3 4.248509469357328 m, R4 2.0766842423275724 m; 51.1% reduction. These are model-space distances, not calibrated real-world distances or all shoe contacts.
- Eight observed close-hand frames: 180, 196, 198, 199, 200, 360, 363, 364. Each final wrist separation reduced, but none verified actual physical contact. At 12s (frame 360), 0.22069 -> 0.18437m; target 0.10396m.
- Rendered visual minimum height across vertices -0.00153407 m; the clearance solver uses the connected-shell proxy, not the final visible mesh. Face orientation is coarse nose-ear facing, not true gaze; individual finger flexion only for accepted hands, baseline otherwise, no fully validated finger collisions.
- Manual visual review: 14s floor entry still substantially mismatched; 12s hands still separated; no promotion. R4 remains opt-in offline and does not modify production or existing automation. Next: higher recall hand inference, actual palm contact constraints, floor support IK and full visible-mesh contact tests, reduce whole-track error, validate in-game before deployment.
