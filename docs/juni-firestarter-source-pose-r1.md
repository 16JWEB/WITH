# FIRESTARTER live-source R1

The 2026-12-06 live 16s recording was reviewed at 0.25s intervals. User examples: frame 23 (0.77s), ~2.5s, ~4.0s. R1 is an opt-in manually estimated screen-plane retarget candidate (21 direction keys, 0–5s). Source seconds are used without globally speeding up the clip. The comparison-video renderer clock was approximate, so the source-to-game audio offset is NOT validated. Camera-depth, anatomical side in occlusion, hand twist, foot planting and 5–16s remaining matching are not solved. The old profileturn baseline is unchanged outside the early cue. No original video is committed. Geometry tests measure error to manual targets, not independent ground truth. Browser capture requested at 4s; do not promote until actual rendering and floor/contact review.

## R2
Reviewed original 5.0–7.25s stills and added nine manually estimated direction keys, including the right high kick at 6.50s and overhead hands at 6.0s. Candidate profile heading is bounded and averaged to reduce abrupt whole-body yaw changes; support pivot blend widened only in profile mode. Original 3D depth, hand details and timing remain unverified. Added high kick height assertion and profile diagnostics without relaxing prior thresholds.

## R3
R2 CI 48325913545: source-direction test passed (212 frames, mean 86.73° → 5.07° relative to manual directions); 6.5s foot above pelvis 0.756m; profile foot step 0.414m failed existing 0.25m gate. R3 adds centered lower-body pose filtering, preserves out-of-window poses and logs worst frame; adds 24 manually estimated 7.5–13.25s keys and second kick test. 13.25–16s floor phrase remains baseline, audio offset still not verified. No video uploaded. No deployment until validation.
