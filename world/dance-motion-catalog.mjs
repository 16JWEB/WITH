// Single source of truth for the existing FIRESTARTER product, independent of UI and rig.
// When re-extracting, replace the paired motion/support files together. Bump revision for cache invalidation.
// No UI changes are needed. Duration is checked against the decoded source.
export const FIRESTARTER_RELEASE=Object.freeze({
 id:'firestarter',revision:'20261214-r2-candidate',duration:481/30,
 motion:'./assets/motion/firestarter-shared.motion',
 support:'./assets/motion/firestarter-support.bin',
 audio:'./assets/firestarter/FIRESTARTER_reextract_20261212.m4a',
});
export function danceAssetURL(path,release=FIRESTARTER_RELEASE){
 const url=new URL(path,import.meta.url);url.searchParams.set('motion',release.revision);return url;
}
export const FIRESTARTER_TRACK=Object.freeze({duration:FIRESTARTER_RELEASE.duration,audio:danceAssetURL(FIRESTARTER_RELEASE.audio).href});
