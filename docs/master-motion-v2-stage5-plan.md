# MASTER MOTION V2 — Stage 5: skin and body deformation (admin only)

Baseline: main merge 95c73c1ed3776303d566927b3d6b415fb128efda; stage 4 integration run 47714617036 CPU and desktop/mobile browser/audio passed. Preserve the 67-bone V2 rig, 30 finger channels, palm and shoulder morphs, lower-body contact and original 481-frame timing. This is a preparation commit, not a tested runtime feature.

## Work sequence
1. Inspect bind geometry, skin indices/weights, joint axes, actual vertex seams and existing corrective morphs. Record neutral pose, extreme bend and axial twist baseline; distinguish the present segmented lab mesh from a continuous production-quality skin.
2. Improve normalized joint-local weights and corrective deformation around shoulder, elbow, forearm, hip, knee, ankle, wrist and finger bases. Preserve segment lengths and joint centers. Evaluate volume loss, stretching and twisting; avoid indiscriminate smoothing.
3. Add bounded pose-driven corrective shapes for elbow/knee flexion, shoulder elevation and torso rotation; preserve existing shoulder and palm morphs. Test blended morphs and bilateral symmetry. Do not introduce unverified claims of realistic muscles or anatomical reconstruction.
4. Add measured self-intersection/clearance diagnostics for torso/limb and adjacent joint regions. Distinguish proxy distances from actual mesh intersections. Protect foot and hand support and floor choreography; retain existing 2.46 mm source floor penetration as an explicit baseline rather than silently changing source data.
5. Admin-only comparative deformation lab with neutral/extreme poses, V2 before/after, selectable camera and joint close-ups, resource disposal and mobile layout. Include measurable CPU cost and browser frame-time reporting, not hardware FPS claims from emulation.
6. Run CPU and desktop/mobile WebGL gates before admin integration; stage 6 is reserved for complete choreography reapplication and regression. Any stage-5 FIRESTARTER pilot must be independently gated and preserve the existing floor-support frames.

## Acceptance gates
- Finite vertices/normals/matrices, valid skin indices and normalized nonnegative weights; 67 bones and original joint offsets preserved.
- Quantify deformation against baseline across flexion, twist and combinations, verify neutral restoration, deterministic seeks and no new material contact regressions. Report actual residuals rather than claiming zero intersection from proxies.
- Existing 726-frame lower-body, 366-frame hands, 24 overlap stress cases and 481-frame comparison regressions must pass.
- CPU and browser evidence plus measured frame-time and cleanup; real phone visual/performance QA remains separate.
- No writes to V1, Usagi, backdancer, official world, original audio/clip or automation schedule.
