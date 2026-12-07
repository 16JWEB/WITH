# Human dance 2026-12-07 — administrator-only development

Status: source metadata verified; choreography not yet implemented. Keep main, official world, Usagi, existing FIRESTARTER and backdancer assets unchanged. Work on this branch only until verified; no public release.

## Source
- User-supplied 41.2 s video, 1232x1372, 30 FPS, 1236 frames; audio AAC-LC 48 kHz stereo, 41.216 s, starts at 0.
- Video SHA-256: 7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb.
- Audio can be stream-copied with ffmpeg -i INPUT -vn -c:a copy OUTPUT.m4a; preserve timing and audio payload. Source media is not committed here. Do not publish source/audio to a public repository or public world without confirming distribution rights. Use authorized private/admin asset storage if available.
- Source is a screen recording containing multiple performers, stage lighting and browser UI. Track a consistently visible lead dancer and corroborate shared steps against others; record occlusions and individual variations, do not mistake camera changes for root motion.

## Stages (sequential, independent commits)
1. Recover exact source, crop performance region, analyze all 1236 frames, identify cuts, lead identity continuity, audio onset/beat grid. Produce confidence-tagged 2D landmarks with manual review; don't fabricate missing measurements.
2. Reconstruct motion on the existing verified human rig, including pelvis/root, spine, clavicle, scapula, neck, eye direction, shoulder, elbow, forearm twist, wrists, 30 finger articulations where visible, legs and feet. Record uncertain depth/fingers as inferred, avoid overclaiming. Preserve skeleton compatibility.
3. Build continuous 120 Hz track (4944 video-duration samples; interpolation is not new source evidence); quaternion continuity, contacts, foot locking, weight transfers, pose/angle checks and camera-independent root motion. Use exact source audio clock and measured offset, not an arbitrary BPM.
4. Add isolated administrator-only preview entry with audio sync, pause/scrub, replay, source comparison where authorized; no main or production changes. Validate real mesh, joint limits, foot/hand contact when applicable, interpenetration, playback end, PC/mobile performance and existing regression tests. If tests fail, repair before advancing. Do not call a synthetic-only test real browser or device validation.
5. Provide actual commit IDs, Actions links, metrics, verified/unverified checklist and preview readiness; stop when complete. If missing source or permissions prevent progress, report precise blocker instead of guessing. Existing paused automations remain paused.
