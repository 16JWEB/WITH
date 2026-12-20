# Canal house: window placement

- The housing manager's **배치하기** entry opens **보유 하우징 물품**. If the wallet does not own the glass window, the list is empty; no free ownership is created.
- Choose the window to preview it directly on the entrance-side (canal-facing) wall. PC pointer follows the ray target; click a valid spot to place. A phone tap picks the spot, then **여기에 놓기** confirms it. Drag to turn the existing world camera. The same wall can be edited by keyboard (Left/Right, Enter, Escape).
- Reopen **배치하기** and choose the placed item. Hover highlights the exact window mesh shapes on PC; a click/tap opens **배치하기 / 회수하기**. Moving never clears the original until successful save; reclaim removes the placement but leaves wallet ownership untouched.
- Existing room shell provides **room.shellHalf** or **room.limit + 1**; the pane uses fixed size and fixed height across expansions. The endpoint is a quarter-unit offset on the south wall. Corners and an entrance exclusion zone are not valid.
- Storage is browser-local, separated for test/official. Key: WITH.[admin.]world.housing-placement.v1. Payload: {"version":1,"items":[{"id":"glass-window","wall":"south","offset":4}]}. Empty list means reclaimed; unsupported/corrupt data is not overwritten.

## World integration
1. Read saved placement with `readWindowPlacement({room,admin:adminWorld})`, then initialize the window renderer only if `await wallet.readHousingWindow()` confirms ownership.
2. Initialize `installHousingPlacement(T,{stage,canvas,camera,room,admin:adminWorld,wallet,onChange,getPlacedMesh,canInteract})`. `onChange(placement|null)` reconnects/removes the window view. `getPlacedMesh()` returns the live `{root,pane}` handle. Use `onPlace:()=>placementUI.open()` in the housing manager.
3. While `placementUI.active`, skip only the game's tap-to-interact/door handler and hide the management prompt; leave existing canvas camera drag handlers intact. Do not infer ownership from the local placement payload.
4. No network, purchases or wallet writes occur here. Actual wallet ownership and exterior rendering are provided by their own modules.

Locally run `node tools/test-housing-placement.mjs` for the storage/geometry contract. To exercise the actual browser controls with a synthetic owned wallet, set WITH_TEST_DEPS to the existing directory containing Playwright and Three, then run the same command. This test uses the existing game math, a camera projection, and a stand-in window mesh; it does not claim the live external renderer or server is tested.
