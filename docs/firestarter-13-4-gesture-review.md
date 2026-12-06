# FIRESTARTER 13-4 gesture review

Base main c58496f11a572ea19743e40b5a9aa06f38831ef5; fixed-review 2a302b9c27e94b89052e57f8a094d1de1c5ab608. CI run 47696419649 completed successfully: 5/5 desktop/mobile-emulated profiles, 481 sequential pose ticks per profile, 20 indexed mesh ground-height checkpoints, 25 images per profile (125 total), zero transform recovery error and original body geometry restored. ZIPs downloaded and contact sheets inspected alongside the source reference sheet. Minimum ground clearance across reported checkpoints: approximately .01149 world units. This does not establish absence of costume/body interpenetration or frame-by-frame visual similarity. All five reports still log WebGL texture warnings. Prior real-time gate remains failed.

Visual finding: the high-arm gestures near 4, 6 and 12 s are obscured by the wide mascot body, especially both hands at frame 360. Candidate: bounded continuous raised-arm attachment shift only in advancedContact, fading out before floor poses, with an analytic shoulder seam guard. No bone length, scale, pose-track, sound, floor solver, costume asset or backdancer changes. Shared legacy dance does not use this correction. Bump only the administrator dance import revision on the candidate branch.

Actual Three.js r170 production-shape CPU fixture, before/after, 481 samples each, 163 raised-arm side/frame samples (spread >110, floor=0):
- mean distal skin vertex fraction outside analytic body profile: .5906228415877784 -> .9475886726526647.
- mean positive distal radial penetration proxy: .04015347840487233 -> .0014780216986804528 world units.
- frame 360 L/R outside fraction: 0/0 -> .8079470198675497/.7814569536423841.
- minimum limb vertex height .012 -> .012; high-plant hand max .05853164722693949 unchanged; exact local-transform and body geometry recovery passed.
- Distal exposure is a geometric proxy, not actual camera visibility or exact mesh intersection. No costume candidate render inspected yet.

Add regression assertions and a separate branch-only CI rerun of the real rig and fixed screenshots. Candidate full-costume images and intersection checks, texture issue and real-time performance remain pending. No main promotion. Scheduled development unchanged. Stage 13-5 must preserve quality and address the outstanding real-time gate, not waive it.
