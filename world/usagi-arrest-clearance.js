export function createArrestClearance(T, rig, neck, arms) {
    const center = new T.Vector3();
    const headFrame = new T.Quaternion();
    const inverseHead = new T.Quaternion();
    const inverseRig = new T.Matrix4();
    const sample = new T.Vector3();
    const offset = new T.Vector3();
    const from = new T.Vector3();
    const to = new T.Vector3();
    const pivot = new T.Vector3();
    const parentFrame = new T.Quaternion();
    const rigFrame = new T.Quaternion();
    const turn = new T.Quaternion();
    const identity = new T.Quaternion();
    const points = arms.map(() => Array.from({length: 4}, () => new T.Vector3()));
    const palmTip = new T.Vector3(0, -.16, 0);
    const radii = new T.Vector3(.65, .44, .57);
    const left = new T.Vector3(), right = new T.Vector3();
    const headSamples = [.5, 1];
    const armSamples = [.25, .5, .75, 1];

    function avoid(bone, point, displacement) {
        pivot.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverseRig);
        from.subVectors(point, pivot);
        to.copy(from).add(displacement);
        if (from.lengthSq() < 1e-8 || to.lengthSq() < 1e-8) return;
        turn.setFromUnitVectors(from.normalize(), to.normalize());
        const angle = turn.angleTo(identity);
        turn.slerp(identity, 1 - Math.min(1, .18 / Math.max(angle, 1e-8)));
        bone.parent.getWorldQuaternion(parentFrame);
        parentFrame.invert().multiply(rigFrame);
        bone.quaternion.premultiply(turn.premultiply(parentFrame).multiply(parentFrame.invert()));
    }

    function readArm(index) {
        const {bones} = arms[index];
        bones[0].updateWorldMatrix(true, true);
        const arm = points[index];
        for (let i = 0; i < bones.length; i++) {
            arm[i].setFromMatrixPosition(bones[i].matrixWorld).applyMatrix4(inverseRig);
        }
        arm[3].copy(palmTip).applyMatrix4(bones[2].matrixWorld).applyMatrix4(inverseRig);
    }

    return function applyClearance() {
        neck.headPose(center, headFrame);
        inverseHead.copy(headFrame).invert();
        rig.updateWorldMatrix(true, false);
        inverseRig.copy(rig.matrixWorld).invert();
        rig.getWorldQuaternion(rigFrame);
        for (let pass = 0; pass < 4; pass++) {
            for (let side = 0; side < arms.length; side++) {
                readArm(side);
                const arm = points[side];
                const {bones} = arms[side];
                for (let segment = 0; segment < 3; segment++) {
                    for (const fraction of headSamples) {
                        sample.lerpVectors(arm[segment], arm[segment + 1], fraction);
                        offset.copy(sample).sub(center).applyQuaternion(inverseHead).divide(radii);
                        const distance = offset.length();
                        const clearance = segment === 2 ? 1.12 : 1.15;
                        if (distance >= clearance) continue;
                        if (distance < 1e-5) offset.set(0, 0, 1);
                        offset.setLength(clearance).multiply(radii).applyQuaternion(headFrame)
                            .add(center).sub(sample);
                        avoid(bones[segment], sample, offset);
                        readArm(side);
                    }
                }
            }

            if (pass === 3) break;
            let closest = .17;
            let leftSegment = -1;
            let rightSegment = -1;
            for (let a = 0; a < 3; a++) {
                for (let b = 0; b < 3; b++) {
                    for (const u of armSamples) {
                        for (const v of armSamples) {
                            from.lerpVectors(points[0][a], points[0][a + 1], u);
                            to.lerpVectors(points[1][b], points[1][b + 1], v);
                            const distance = from.distanceTo(to);
                            if (distance >= closest) continue;
                            closest = distance;
                            leftSegment = a;
                            rightSegment = b;
                            left.copy(from);
                            right.copy(to);
                        }
                    }
                }
            }
            if (leftSegment < 0) continue;
            offset.subVectors(left, right);
            if (offset.lengthSq() < 1e-8) offset.set(0, 0, 1);
            offset.setLength((.17 - closest) * .55);
            avoid(arms[0].bones[leftSegment], left, offset);
            avoid(arms[1].bones[rightSegment], right, offset.negate());
        }
    };
}
