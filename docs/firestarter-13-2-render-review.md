# FIRESTARTER 13-2 — actual Three.js mesh verification

Base main c58496f11a572ea19743e40b5a9aa06f38831ef5, final review a61c47c6f71747761dea1252a3db4d5db5aecb56. **Hold promotion.** No runtime or deployment changes in this commit.

Fetched upstream Three.js r170 (1,314,659 source characters) through GitHub and executed it in the JS runtime. Existing garment-floor, garment-cache, stationary-cache and scalar costume tests passed.

Executed a flat-ground fixture using the real production body/ear mesh generation, production rounded skinned limb geometry, world rig, neck controller and FIRESTARTER contact/pose controller, without textures or costume assets. Full 481 samples (30 Hz):
- Lowest limb vertex height: 0.012 world units, frame 267.
- Both-hand high-plant window (handPlant > .85, floor > .85): 2 frames, maximum distal hand height 0.05853164722693949 units. This is not a measurement of every floor frame.
- Max root displacement per sample: 0.016065385230853907 units, on unobstructed flat floor.
- Non-finite transform frames: 0. Recovery restored every sampled local transform exactly and restored original body geometry.
- CPU fixture wall time 15.702 s in isolated JS runtime; NOT a frame rate or GPU benchmark.

A branch-only GitHub Actions QA workflow and browser harness are included for actual local world rendering with pinned Three.js 0.170.0, Chrome and desktop/mobile emulation. Test parent grants access only in localhost harness; production access and runtime source unchanged. It captures screenshots and software WebGL frame timings; not actual Android or PC GPU performance. CI and visual comparison against the source recording remain pending; no full costume penetration or source visual similarity claim. User's scheduled development is untouched. Do not merge until remaining acceptance gates are met.
