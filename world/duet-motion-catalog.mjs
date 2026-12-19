// Two independently extracted dancers share the original duet audio clock.
const duration = 1486 / 60;
const audio = './assets/motion/NEON-upload-audio-aligned-candidate-1486f.m4a?v=20261219-capture192219';
export const DUET_TRACKS = Object.freeze({
    'duet-a': Object.freeze({name:'Neon A', duration, audio, motion:'./assets/motion/duet-a-walkoff-023.motion?v=20261219-exit1', support:'./assets/motion/duet-a-walkoff-023-support.bin?v=20261219-exit1'}),
    'duet-b': Object.freeze({name:'Neon B', duration, audio, motion:'./assets/motion/duet-b-walkoff-023.motion?v=20261219-b-step2', support:'./assets/motion/duet-b-walkoff-023-support.bin?v=20261219-exit1'}),
});
export const isDuetDance = id => Object.hasOwn(DUET_TRACKS, id);
