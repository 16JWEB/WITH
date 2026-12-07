# HUMAN FIRESTARTER V4 reference candidate

Admin branch only. Source hierarchy: human 1x for timing; human 0.5x for pose; new animation for visible hand shape only. No source footage committed. This patch adds a separate V4 selectable mode, preserves existing V2/V3/next and original 16s audio, and does not alter Usagi or production world.

## Visual review
0.5x recording timestamps (not audio timestamps): 7–12s walking with alternating cross step and hip accents; 13–18s shoulder brush and large overhead sweep; 20.5–23.4s staggered palms and high kick; 24.6–27.4s bent knees and alternating arms; 27.8–31.4s large circular arm sweep, rebound, overhead lift and rear leg flex; 32.6–34.6s rotating overhead cross and second high kick; 37–39.1s descent and one leg extension; 39.1–41.9s hold; 42.25–43.65s leg lowering and roll. Occluded hands and depth remain estimates.

## Implemented in this patch
V4 has a separate 120Hz deterministic upper-body bake (0–11.05s, 1327 samples), existing early V3 hand channels, separate left/right late wrist targets, bounded elbow and wrist rotation, and late sweep (8.55–11.05s). Estimated time mapping based on the two high kicks: audio t≈(slow-recording t−9.8)/2; not verified against the audio waveform. The existing 16-second root/leg/floor track is intentionally unchanged pending verified contact and audio alignment. This is not a complete 1921-pose new choreography or recovered 3D capture. Do not merge/deploy before numerical, visual and device checks. Browser and CPU checks are configured, not asserted passed.
