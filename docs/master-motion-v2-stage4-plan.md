# MASTER MOTION V2 — Stage 4: precision hands (admin only)

Baseline: main merge 0c000a043395f59b1a8855ac818879420b7182e7, stage 3 CPU/browser run 47712756618 passed. Existing independent hand engine in world/master-motion-hands-admin.js is read-only. It already has 30 finger joints, presets, confidence-aware annotations, segment collision proxy and thumb/index contact fitting. Stage 4 extends V2 independently rather than replacing that engine.

## Planned increments
1. Calibrate side-specific local axes, thumb opposition and independent wrist motion on actual 67-bone skinned rig. Check MCP/PIP/DIP flexion, spread, anatomical limits, mirrored behavior and distal coupling.
2. Add palm cupping/opposition and bounded corrective mesh deformation; keep existing skeleton compatible and preserve hand/forearm bone lengths.
3. Improve continuous finger wave, tutting, independent fingers, grasp and contact; replace discontinuous preset transitions in V2 only. Measure fingertip distances and segment overlap, distinguish intended contact from penetration.
4. Admin-only hand close-up, side selection, manual joint controls and V1/V2 comparisons. Check mobile layout, WebGL cleanup and access loss.
5. Add isolated 30 FPS synthetic fixtures and CPU/desktop/mobile browser validation, then consider bounded integration into existing 481-frame comparison. Unobserved original video finger channels must remain estimates, not measured reference data.

## Gates
- Both hands / all 30 weighted finger joints move actual finite vertices, normalized quaternions, fixed bone lengths, neutral reset and deterministic seek.
- Quantified collision/contact metrics, no regressions to source timing, root, high kick and preserved floor phrase. Retain existing stage 3 contact behavior.
- Independent CPU and browser checks must pass before admin integration; real mobile hardware and visual similarity remain separately reported.
- No writes to V1, Usagi, backdancer, official world, audio or automation schedule. Stage 5 skin/deformation and stage 6 full clip regression remain separate.
- This commit prepares the plan only; no runtime implementation or validation claim.
