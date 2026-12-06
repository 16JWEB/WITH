# FIRESTARTER 13 — pre-promotion verification report

Status: **HOLD — 12-2 visual gate remains open.** This is a verification-only commit, not a deployment or a completed stage 13. Base main c58496f11a572ea19743e40b5a9aa06f38831ef5; candidate 56960df752f4cb2802d9676e893601bbfbbb615b.

## Verified in this run

- FFmpeg decoded all 481 reference video frames, PTS 0 through 480 at 1/30 second; 16.0333 s video. Embedded AAC is 16.000 s, 48 kHz, stereo, 388185 bytes. Local and GitHub Git blob hash: 0e593d410c1bc7164489f32ea2c9c315100e2587. Local SHA-256: 4b00e81ac91c412b3570c1895333727a3b8f3d309a3c3e9ffcc8222b12123343.
- Decoded PCM SHA-256 of original video and embedded audio both 905c955ce40c52d3ad5b84d3defa77064cc2ca2d0397fb22c2468d633d494ec7.
- Local copies of audio controller and playback guard independently checked with git hash-object: 4db081f62ddfde81e45af04a21957d35cef5cbbb and e1f8410a9fd83d89a43f7ec3d442ffe34865ad59 respectively, matching fetched GitHub files.
- Actual headless Chromium 144.0.7559.96, muted output, in-memory fetch of verified audio: ready, 16.000 s duration, naturally ended at 16 s, 966 rAF samples, maximum media-clock versus guard output difference 0 s, wall time 16.0837 s, no playback errors during normal run. Restart/stop and unexpected-stop detection passed. No claim of actual visual/audio-output latency or live Pages test.
- Executed existing landing assertions using fetched JS in isolated JS runtime: 30 FPS 481 samples max support delta 0.4019341196544839 (limit .41), 60 FPS 961 samples 0.2128163928894215 (limit .22), 120 FPS 1921 samples 0.13118085599594478 (limit .14). All passed including final floor pose and reference touchdown.
- Executed existing costume scalar/morph mock assertions and playback guard assertions: passed. 481 authored pose samples finite, no invalid limb count. These are not real mesh or GPU tests.

## Remaining acceptance gates

The actual world imports Three.js 0.170.0 from cdn.jsdelivr.net. Container DNS lookup for that CDN, Pages, and raw.githubusercontent.com failed; Three.js is not installed locally. Thus the actual administrator scene could not be booted. No actual character mesh/skin render, hand/foot world-space contact measurements, garment intersection checks, side-by-side visual beat comparison, normal pose restoration in scene, PC/Android GPU timing, or Pages smoke test was performed. Existing Three.js-dependent garment geometry tests not run. Do not promote until those checks pass.

No defect was demonstrated in the tests completed this run; no runtime source was changed. The strict playback guard stays on its existing review branch. Public world, main administrator deployment, backdancer, and automation remain unchanged.
