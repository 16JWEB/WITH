export const ARREST_MOTION=Object.freeze({
    id:'usagi-arrest',
    name:'체포',
    character:'우사기',
    price:2000,
    asset:'./assets/motion/usagi-arrest.bin',
    fps:30,
    frameCount:1236,
});

export const ARREST2_MOTION=Object.freeze({
    id:'arrest2',
    name:'체포',
    character:'우사기',
    price:2000,
    asset:'./assets/motion/usagi-arrest2.bin?v=arrest-support-v004',
    fps:60,
    frameCount:2472,
});

export const MOTION_ACADEMY_PRODUCTS=Object.freeze([ARREST_MOTION,ARREST2_MOTION]);
export const motionAcademyProduct=id=>MOTION_ACADEMY_PRODUCTS.find(product=>product.id===id);
