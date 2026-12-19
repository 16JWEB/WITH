# Shared master update and regression workflow

The production-shaped master bytes, support weights, rule selector and source clock are captured in the generated integrity module, initially from local baseline da41a8a. The four shared masters stay in their existing locations. A character never needs a copied clip; a new binder receives the same decoded master object. Leni's exact generated reference stays the regression oracle, and Leni's reference cache is keyed by master object as well as profile.

```powershell
node tools/sync-dance-masters.mjs --verify
node tools/sync-dance-masters.mjs --id duet-a --candidate C:\path\new-master.motion
node tools/sync-dance-masters.mjs --id duet-a --candidate C:\path\new-master.motion --apply
node tools/test-dance-master-sync.mjs
```

Dry-run is default. Use a separate local worktree for modifications. The updater rejects an invalid WDC2 shape or timing, stale active bytes, or a source edit intersecting protected authored cue inputs. The conflict report identifies the source frame ranges and sections; resolve by reviewing and reauthoring the affected cue against the original or by keeping the previous bytes there, never silently ignoring an authored rule. Keep audio and paired NEON roles aligned before proposing a changed clock. Only fixed-timeline changes are supported by this command.

Foot adjustments recompute support only around affected source feet; preserved body contact stays untouched. Existing support can be reduced where modified soles lift/slide relative to the previous contact observations; the algorithm will not invent a new plant where no reliable contact was approved. It does not replace per-character in-engine contact/collision QA. Arrest consumes half-open contact intervals; FIRESTARTER and NEON consume their existing three-channel support assets. Content revisions key the fetched data; modern browsers verify both revision digests before passing data to the shared binder. Verify a working copy after an interrupted update, and only commit the motion + support/contact metadata + manifest together. No server deployment is part of this workflow.
