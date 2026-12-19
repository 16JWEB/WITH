
# NEON shared A/B walk-off (admin candidate)

- Runtime duration: 1,486 frames at 60 FPS (24.7667 s).
- The initial 1,344 shared input frames of both roles and support channels are byte-identical; frame 1,344 is a duplicate of the original last frame for a continuous splice. A travels left and B right.
- 023 segment 5 A track 1 is associated through source frame 118 and B track 6 through frame 107. Limb pose does not use unassociated frames past those limits. Visible body/edge tracks provide lateral travel through the last visible evidence; cropped observations do not imply motion-capture of hidden limbs.
- The appended standing walk-off does not turn on the body-floor (lying) support channel.
- The original 22.4 s music prefix is identical at the decoded 48 kHz PCM sample level. Its matching 569 reference supplies 1.4 s more music at aligned source time 22.35738 s, with a 170 ms fade and silent end hold. No claim that this audio equals the 023 camera recording.
- Existing admin gates and release version remain unchanged. Existing shared NEON runtime is used, and other dances are unchanged.
- Because the media clock governs motion, main-world playback wraps with the audio only while the session is active; stop clears loop and detaches the audio.
