# R15 screenshot correction

Source frames 160,166,171,177,184,190,194,200,205,210,214,219,224,230,235 reviewed; authored depth and directions rather than new AI inference. Changes only frames 160–175,185–207,210–231 (61 frames). 420/481 visible mesh frames identical to R14; 67 bones, 33382 vertices, 64050 triangles. Actual software-rasterized comparison H264 481 frames 30fps, AAC original 16s. Code commit f9cd67069424c45e43d9f87c9714a9c6bd190f57; local tested Git blob 989509849e4172691e1e017808c8817a538d7bba.

| Metric | R14 | R15 |
|---|---:|---:|
| 166 pelvis X (m) | .03298 | -.02702 |
| 190 wrist separation (m) | .48135 | .20710 |
| 200 wrist separation (m) | .23783 | .10236 |
| 200 kicking foot joint height (m) | 1.47103 | 1.72764 |
| 214 trailing foot relative depth to knee (m) | -.28151 | -.39938 |
| Max local angular step (deg) | 30 | 30 |
| Whole projected direction error vs original AI estimates (deg) | 13.96892 | 14.83099 |

Minimum visible Y -4.124e-9m numerical precision. Wrist distance not proof of hand contact; support leg is still bent in high-kick frames, torso and palm orientation differ visually in some frames, and finger collision and dynamic support not verified. Mean AI projected error regresses; no independent calibrated 3D truth. R15 is an opt-in candidate and no live deployment. Existing content and automation unchanged, source video and private observation data not uploaded.
