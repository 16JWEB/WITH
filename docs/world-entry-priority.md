# World entry priority, test 4.46

Scope: authorized test world only. The public version remains 2.70. Ambient occlusion, textures, shadow settings, models, map collision, and current character restoration are unchanged.

- Load independent required entry modules concurrently; initialize each at its original dependency point.
- Avoid full-scene shader warmup plus a duplicate pre-render in the test world. The actual first rendered frame remains the loading-overlay exit; deferred material compilation may occur as a previously unseen area becomes visible.
- Do not request the inline dance preview module on entry. Prepare it when Motion Academy opens; the dance tab shows preparation and retry feedback until ready, so the first actual play click retains audio activation.
- Load native preview factories when an equipped PMX preview is first opened. Legacy admin Arrest soundtrack is attached to its media element on the first trusted play click, rather than entry. Existing motion payloads were already first-use lazy.

Local browser test, cold contexts, same 65ms simulated per-script transfer delay (not real phone/network performance):
- Desktop academy: 10.263s → 6.553s; 140 → 137 initial requests.
- Mobile touch emulation academy: 9.287s → 6.544s; 140 → 137.
- Initial optional dance module/audio requests: 2 → 0, then actual It's me preview advances correctly after clicking.
- Outdoor smoke: meadow desktop saved LENI restored before first frame (10.363s); Christmas mobile emulation saved LENI restored before first frame (10.508s); both had zero optional dance requests. Desktop movement verified.

