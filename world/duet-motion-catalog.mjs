// Two independently extracted dancers share the original duet audio clock.
const duration = 672 / 30;
const audio = './assets/motion/duet-source-22s.m4a?v=20261219-1';
export const DUET_TRACKS = Object.freeze({
    'duet-a': Object.freeze({name:'Neon A', duration, audio, motion:'./assets/motion/duet-a-height-023.motion?v=20261219-3', support:'./assets/motion/duet-a-height-023-support.bin?v=20261219-3'}),
    'duet-b': Object.freeze({name:'Neon B', duration, audio, motion:'./assets/motion/duet-b-height-023.motion?v=20261219-3', support:'./assets/motion/duet-b-height-023-support.bin?v=20261219-3'}),
});
export const isDuetDance = id => Object.hasOwn(DUET_TRACKS, id);
