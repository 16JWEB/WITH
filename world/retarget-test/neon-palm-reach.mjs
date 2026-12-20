import {aimArrest2Arm} from './arrest2-quick-fix.mjs?v=retarget-420';
import {danceRigProfile} from './dance-rig-profiles.mjs?v=retarget-420';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-420';

// Front reference 023: A-left / B-right open palms turn inward on this beat.
// The observed wrists remain apart. No body-root, shoulder-anchor, leg, or
// time changes; in a wider duet draw the gesture toward the partner, not into
// an invented high-five. Apply after both participants sample the same clock.
const ease=(t,a,b)=>{
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u);
};
export function neonPalmReachWeight(t){
    return Number.isFinite(t)?ease(t,15.78,15.89)*(1-ease(t,15.975,16.105)):0;
}
function actor(T,src,side){
    const p=danceRigProfile(src?.characterId);
    if(!p||!src.original)return null;
    const m=resolveDanceSkeleton(src.original,p.mapping).mapping;
    const arm=['upperArm','lowerArm','hand'].map(k=>m[k+side]);
    if(arm.some(x=>!x?.parent)||!m.head||!m.chest)return null;
    const finger=['Index1','Middle1','Pinky1'].map(k=>m[k+side]);
    const tips=['Index3','Middle3','Pinky3'].map(k=>m[k+side]).filter(Boolean);
    const vec=()=>new T.Vector3(),quat=()=>new T.Quaternion();
    return {src,side,arm,m,finger,tips,u:vec(),e:vec(),h:vec(),head:vec(),chest:vec(),
        target:vec(),toward:vec(),tmp:vec(),pole:vec(),fingerPos:finger.map(vec),touch:[arm[1],arm[2],...tips],
        world:quat(),goalWorld:quat(),saved:arm.map(quat),savedGap:[],length:0};
}
export function bindNeonPalmReach(T,a,b,{stageYaw}={}){
    const A=actor(T,a,'L'),B=actor(T,b,'R');
    if(!A||!B)return null;
    const pair=[A,B],axis=new T.Vector3(),vertical=new T.Vector3(0,1,0);
    const stageRight=Number.isFinite(stageYaw)?new T.Vector3(Math.cos(stageYaw),0,-Math.sin(stageYaw)):null;
    const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),safeP=new T.Vector3(),diff=new T.Vector3();
    const matrix=new T.Matrix4(),refQ=new T.Quaternion(),goalQ=new T.Quaternion(),inv=new T.Quaternion();
    function palmOrientation(r,w){
        r.goalWorld.copy(r.world);
        if(r.finger.some(f=>!f))return;
        for(let i=0;i<3;i++)r.finger[i].getWorldPosition(r.fingerPos[i]);
        y.copy(r.fingerPos[1]).sub(r.h).normalize();
        x.copy(r.fingerPos[0]).sub(r.fingerPos[2]);
        x.addScaledVector(y,-x.dot(y)).normalize();
        z.crossVectors(x,y).normalize();
        if(z.lengthSq()<.5)return;
        refQ.setFromRotationMatrix(matrix.makeBasis(x,y,z)).invert();
        y.copy(vertical);
        // Index-to-pinky cross-direction flips the anatomical palm normal.
        z.copy(r.toward).multiplyScalar(r.side==='L'?1:-1);
        x.crossVectors(y,z).normalize();
        goalQ.setFromRotationMatrix(matrix.makeBasis(x,y,z)).multiply(refQ).multiply(r.world);
        const angle=r.world.angleTo(goalQ);
        r.goalWorld.slerp(goalQ,w*Math.min(.94,2.55/Math.max(angle,1e-6)));
    }
    function measure(r,other){
        return r.touch.map(bone=>{
            bone.getWorldPosition(safeP);
            return [safeP.distanceTo(r.head),safeP.distanceTo(other.head),safeP.distanceTo(r.chest),safeP.distanceTo(other.chest)];
        });
    }
    return t=>{
        const base=neonPalmReachWeight(t);
        if(base<=0)return false;
        for(const r of pair){
            const [u,e,h]=r.arm;
            u.getWorldPosition(r.u);e.getWorldPosition(r.e);h.getWorldPosition(r.h);
            r.m.head.getWorldPosition(r.head);r.m.chest.getWorldPosition(r.chest);
            r.length=r.u.distanceTo(r.e)+r.e.distanceTo(r.h);
            if(r.length<.1)return false;
        }
        const relative=A.u.distanceTo(B.u)/(A.length+B.length);
        const w=stageRight?base:base*(1-ease(relative,1.46,1.92));
        if(w<.01)return false;
        axis.copy(B.u).sub(A.u);axis.y=0;
        if(axis.lengthSq()<.015)return false;
        axis.normalize();
        const averageY=(A.u.y+B.u.y)*.5;
        for(const [i,r] of pair.entries()){
            const other=pair[1-i], [upper,elbow,wrist]=r.arm;
            r.toward.copy(axis).multiplyScalar(i?-1:1);
            r.target.copy(r.u).addScaledVector(r.toward,r.length*.84);
            r.target.y=r.u.y-r.length*.16+Math.max(-.13,Math.min(.13,(averageY-r.u.y)*.38));
            // An inward hand should never push through its own chest.
            if(diff.copy(r.target).sub(r.chest).length()<r.length*.27)return false;
            r.tmp.copy(r.h).sub(r.u);
            const startLength=r.tmp.length();
            if(startLength<1e-4)return false;
            r.target.sub(r.u).normalize();
            r.tmp.normalize().lerp(r.target,w).normalize();
            r.target.copy(r.u).addScaledVector(r.tmp,Math.min(r.length*.993,startLength+(r.length*.993-startLength)*w));
            wrist.getWorldQuaternion(r.world);
            palmOrientation(r,w);
            r.pole.copy(r.e);r.pole.y-=r.length*.14*w;
            for(let j=0;j<3;j++)r.saved[j].copy(r.arm[j].quaternion);
            r.savedGap=measure(r,other);
        }
        for(const [i,r] of pair.entries()){
            const [upper,elbow,wrist]=r.arm;
            aimArrest2Arm(T,upper,elbow,wrist,r.target,1,r.pole);
            wrist.quaternion.copy(wrist.parent.getWorldQuaternion(inv).invert().multiply(r.goalWorld));
            wrist.updateWorldMatrix(false,true);
        }
        // Reject the two-actor edit together when either hand or elbow
        // enters a protected head/upper-torso region more than it did before.
        let unsafe=false;
        for(const [i,r] of pair.entries()){
            const other=pair[1-i], after=measure(r,other);
            const thresholds=[r.length*.27,other.length*.30,r.length*.18,other.length*.20];
            if(after.some((d,j)=>d.some((v,k)=>v<Math.min(thresholds[k],r.savedGap[j][k])-.008)))unsafe=true;
        }
        if(unsafe)for(const r of pair){
            for(let j=0;j<3;j++)r.arm[j].quaternion.copy(r.saved[j]);
            r.arm[0].updateWorldMatrix(true,true);
        }
        for(const r of pair)r.src.original.skeleton?.update();
        return !unsafe;
    };
}
