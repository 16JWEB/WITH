# Measured dance rig enrollment (local)

The common masters and their timing/rules are unchanged. Calibration is measured once on a *rest-pose* asset using its current local rig, including visible skinned shoes. It is not a per-frame physics simulation or a substitute for the dance QA matrix.

- Supported automatic aliases: conventional humanoid, VRoid-style and PMX names. Supply a canonical-key-to-bone-name map when aliases do not resolve. Geometry determines the measured lengths, never the inferred alpha-numeric suffixes. Keep explicit mappings case/asset exact.
- The compact Usagi adapter assigns chains via its existing signed limb objects. It has articulated paws, not 30 anatomically nonexistent finger bones. An arbitrary compact asset needs a compatible compact adapter, not a generic humanoid profile.
- Measurements are in rig-local units. The report includes actual arm/leg segment lengths, shoulder/hip widths, bind transforms, local aim directions and parent basis. It does not infer anatomical bone twist limits from appearance. Check end joints and the profile's orientation in the game.
- Shoe contact uses the lowest rig-Y vertex among visible ankle/toe-weighted skin for each side, expressed in ankle-local coordinates. The sampler records the low support surface points and their evidence counts.
- Collision output is an 85th-percentile distance capsule/sphere *proxy* from skin assigned to the nearest mapped bone. It is an initialization/diagnostic range, not a claim that a mesh does not intersect. The runtime keeps its native skin clearance and contact solvers. Sparse geometry, attachments/clothing, unusual footwear and unusual rig anatomy should be inspected and may require a reviewed profile override or an adapter.

## Register

Start with an already imported model in its **rest pose**. The application integration that loads the asset calls the API once before sending it to the common engine (existing character asset/menu registration stays separate):

    import {registerMeasuredDanceRigProfile} from './world/dance-rig-profiles.mjs';
    const {profile, calibration} =
      registerMeasuredDanceRigProfile(THREE, 'new-avatar', rig, {mapping: explicitOverrides});

The returned profile is immutable. To save it as JSON, omit the registry-supplied id and save the rest along with the same asset revision. For subsequent sessions:

    import {registerDanceRigProfile} from './world/dance-rig-profiles.mjs';
    registerDanceRigProfile('new-avatar', verifiedProfileJSON);

Next use the existing common entry:

    import {createDancePose} from './world/common-dance-engine.mjs';
    const pose = await createDancePose(THREE, {
      id: 'duet-a', characterId: 'new-avatar', original: rig,
      floorRoot, groundHeightAt
    });
    pose.apply(seconds);  // existing music clock
    pose.dispose();

Measured registration rejects missing/duplicate/ambiguous joints, invalid transforms or zero-length chains, invalid normalized axes, missing finger joints, missing soles and required collision proxy ranges. Runtime verifies the saved mapping resolves to the same named topology before starting. Recalibrate if replacing the asset revision; do not move a report generated for one asset to another. The existing four legacy profiles continue to bind using their established rules; a measured report does not silently convert them or overwrite calibration.

## Repeat the actual asset check locally

Set environment variables to the existing local dependencies if the repository's node_modules are not available:

    $env:WITH_TEST_DEPS = "$HOME\WITH-Apprentice-Floor-QA\node_modules"
    $env:WITH_TEST_CHROME = "C:\Program Files\Google\Chrome\Application\chrome.exe"
    node tools/test-dance-rig-calibration-browser.mjs "C:\path\to\evidence"

The checker uses the same PMX/patch/GLB and Usagi V3 loaders as the runtime. It reports four live calibrations, then renames the actual Apprentice skeleton to a new namespace, enrolls it as a generic rig, registers a round-tripped JSON profile, checks several deliberately invalid registration cases and samples four shared clips through the public engine. This is a registration/playback smoke test, not the entire real-asset frame matrix. Requests are routed to local files only; no servers are deployed.
