# WITH CHARACTER ENGINE — Phase A

Isolated preparation only. No meshes, animations, GPU inference, production imports or Pages deployments. Base main f7eb9667ebcc023c45861281464375bc3a24ab22.

## Existing assets to reuse
- world/master-motion-v2-admin.js: 67-bone adapter, authored joint swing/twist limits, scapula rhythm and distributed twist. Not clinical ranges or an independently validated anatomical model.
- world/human-shell-skin-v1-admin.js: weighted skin and 67-bone binding.
- world/human-dance-fixed-limb-depth-v2-admin.mjs: fixed bone aiming.
- AI MOTION LAB: offline model evidence, not calibrated ground truth.

## A1 contract
Right-handed, Y up, +Z semantic forward, meters; local offset in parent coordinates; quaternion xyzw, active rotations; local rotation = rest * delta; world = parent * local. Root translation in world units. Bone length preserved by FK. Skeleton IDs are arbitrary, semantic L/R mapping MUST be explicit per adapter; do not infer from X sign. Single root, acyclic hierarchy, finite transforms. Zero-length helper bones allowed. Scale/shear not supported; importers must handle explicitly. No anatomical limits in this module. A01 legacy adapter candidate imports 65/67-bone definitions, inserts zero-offset scapula helpers when absent, and exposes explicit alternatives: preserve geometry and swap side labels, or reflect X and preserve labels. The latter conjugates rotations as [qx,-qy,-qz,qw]. Neither policy independently verifies anatomical ownership; select via real bind/rest and asymmetric motion validation in Phase B. No screen-plane projection; every transform is 3D. Actual mesh binding remains unverified.

Run: node tools/character-engine-phase-a/skeleton.test.mjs

## Character profiles (required across all Phase A modules)
- male and female: same semantic 67-joint topology, editable independent body dimensions. These are illustrative presets, not fixed sex-specific anatomical rules.
- usagi: same 67 core joints, compact limb proportions, rounded-paw finger controls, six ear joints and two tail joints (75 total). Extra bones can be ignored by common human motion; dedicated controls follow later.
- Each profile must pass the same invariants for FK, IK, motion, contacts and retargeting. Actual JUNI/Usagi rig binding and mesh fit remain unverified. Legacy side conventions must be explicitly mapped; do not assume matching names establish compatibility.
- Run: node tools/character-engine-phase-a/profiles.test.mjs

## Roadmap (sequential acceptance gates)
- A01 skeleton contract/FK and legacy 65/67-bone mapping candidate; CI checks actual legacy definition and synthetic 67-bone/nonidentity rest round trips. CI success at 260c46a (run 48487229217); real mesh validation remains Phase B. Maintain full 3D coordinates and local/world rotations for all three profiles.
- A02a hand controls implemented: 15 independent joints per side, flex/spread/axial channels, thumb base opposition components, wrist and forearm pronation/supination, 3D palm basis. Explicit sparse input and clamp reports. Pure math 1431 checks executed; full FK regression in CI. Authored ranges adapted from existing hand/anatomy engines, not clinical or calibrated. No contact/mesh collision guarantee. CI success at 91095a4 (run 48487888345). A02b body swing/twist implemented for 21 body channels, with asymmetric authored ranges, elliptical swing projection, knee flexion-dependent twist, mirrored local-axis quaternion canonicalization at 180 degrees, optional clavicle/scapula coupling and orientation residual. Pure math 6075 checks executed; full three-profile FK regression added to CI. Body and hand channels remain disjoint. Coupling assumes synthetic identity rest bases; does not guarantee shoulder position, mesh deformation or anatomical realism. A02b CI success at 5b9552a (run 48492537340). A02c implemented bounded 3D fingertip target solver, thumb/index tip contact proxy, inter-digit capsule overlap metrics and optional penalty, character-dependent proxy radii, independent active digit selection and explicit residuals/unreachable status. Geometry math 1085 checks executed. Full 3-profile solver tests in CI; contact convergence and mesh collision are not guaranteed. No palm/body/object collision yet; distal endpoint is extrapolated, not an observed surface. A02c CI success at b1ec9a8 (run 48493374685). A02d palm/object contact and coupled grip candidate implemented: sphere/capsule object proxies, signed tip surface gaps, palm normal alignment and overlap, coupled digit curl prior, bounded optimization with self/object collision penalties and explicit contact residuals. Pure math 3035 checks executed. Full six-hand regression added to CI. Wrist is fixed, contact is a geometric proxy, no force closure, calibrated mesh or actual object physics guaranteed. A02d CI success at ebb39f6 (run 48493859585). Preserve independent finger controls for all three profiles; validate real mesh and thumb shape in Phase B.
- A03a analytical two-link 3D limb IK candidate: arm and leg, explicit bend pole with previous-pose fallback, clamped reachable annulus, straight/folded and antipodal cases, local-rest/world quaternion reconstruction, optional end orientation, preserved unrelated finger channels. Pure geometry 1804 assertions executed; maximum link length error 3.331e-16 m. Three-profile FK integration tests added to CI. No body limits or collisions applied; no temporal continuity or mesh fidelity guarantee. A03a CI success at 8839a42 (run 48497114802). A03b implements projected CCD plus local-axis search using existing body and hand limits, forearm/wrist quaternion projection, pole penalty, best candidate comparison, position/orientation residual and explicit chain-only limit scope. Unrelated digit channels preserved. Three-profile tests added for valid hand rotation roundtrip, known feasible targets, movement from rest, bounded channels, length invariants and unreachable diagnostics. New test execution pending CI. No guarantee of globally optimal solution, temporal continuity, collisions or actual mesh fidelity. Next: verify A03b CI and fix failures first; then multi-chain IK and shared pelvis/torso coordination.
- A04 contact/balance: phase, floor, locks and explicit estimates.
- A05 deformation contract: weights, bind matrices, synthetic invariants; actual mesh in Phase B.
- A06 motion schema: timestamps, provenance, root, contact, confidence, versioning.
- A07 retarget: rest basis, proportions and semantic mapping.
- A08 blending/state transitions.
- A09 interaction target constraints.
- A10 expression/control contracts.
- A11 AI adapter interfaces, licenses and evidence provenance; GPU inference in Phase B.
- A12 test and optimization harness throughout.

No visual fidelity claims from synthetic tests. Do not modify main, existing schedules, game assets or deployments. One small reviewed change per iteration; record tests, SHA and blockers. Stop rather than overlap competing writes. No claims of tests that did not execute.
