# FIRESTARTER 13-3 completed CI failure triage

Both previous runs completed. Run 47694738343: actual rig and regression tests passed, all five browser profiles timed out awaiting a capture. Run 47695561355: real-mesh passed; all five browser profiles failed. All six ZIP artifacts retrieved and report/clock data inspected, five profile screenshot sets inspected.

| Profile | Non-recovery renders sampled | Max clock jump seconds |
|---|---:|---:|
| desktop-basic | 7 | 6.190242 |
| mobile-basic | 7 | 6.287073 |
| desktop-elsa | 3 | 8.619510 |
| mobile-mojiri | 6 | 6.421774 |
| mobile-pikachu | 11 | 4.590558 |

Counts are from 16-second software WebGL test runs, not device GPU FPS. Screenshots show real world and outfits, but predominantly rear view, late/missing captures. All profiles logged WebGL INVALID_VALUE texSubImage2D bad image data and immutable texture warnings; source not localized. No page exceptions. No visual similarity or all-costume floor/penetration pass can be claimed.

Added a separate fixed-frame review mode to existing QA-only harness: sequential real 481 pose ticks, 20 predetermined frame checkpoints with front/side captures, actual indexed visible mesh ground heights, exact transform restoration, and independent per-profile artifacts. Audio intentionally stopped for this deterministic review; real-time test is retained unchanged and remains failed, not waived. This is a diagnostic path, not a game fix or performance pass. Syntax checked; actual fixed-frame results pending. No main promotion until actual device timing, visual comparison, texture fault and all acceptance gates are resolved. No changes to runtime, production, backdancer, scheduled development.
