# NEON 023 sparse expression companion

The master body motion, shared support, and audio are unchanged. Only NEON
roles A and B opt into this companion. Playback samples the same game clock
as the body pose. A missing/occluded observation is neutral; no expression is
held or extrapolated through missing footage, and all weights are restored on
stop/dispose. Each reliable observed run tapers inside its edges. No phoneme
is inferred from the music or transcript.

Inputs: local 023 native Face Landmarker output with two matching crops;
same-role projected nose/eye direction and torso/hip landmarks from the
tracked A/B review; contact-sheet spot checks with explicit exclusion windows
for overlap, occlusion, back turns, and possible late identity exchange.
The retained A count is 81 frames across 11 runs (~2.33 seconds between run
endpoints); the B count is 27 across three runs (~0.8 seconds). These are
upper time bounds for tapered, observable candidate tracks, not continuous
lip-sync. In particular B onset, B after the last accepted run, and the
unreliable end candidate near 22.09s remain neutral.

Mapping: named lip opening/rounding, smile, and blink targets only. The two
PMX avatars have unambiguous named morphs. PMX uses its unilateral-neutral
paired target for shared blink and smile, not a guessed wink target.
Apprentice's current face mesh has unnamed numeric target IDs; these are not
assumed to be ARKit/VRoid order. Usagi has no matching face morph channels.
Unsupported channels safely stay at their ordinary values. No head bone
or body retarget changes are introduced.

Local validation with installed Three and real PMX bytes:
    node tools/test-neon-face-companion.mjs <existing-node_modules> <optional-report.json>

Regeneration also needs the private local Face Landmarker JSONL and body
review JSON (not committed):
    python -B tools/build-neon-face-companion.py <native.jsonl> <body-review.json> world/neon-face-companion-data.mjs <report.json>
