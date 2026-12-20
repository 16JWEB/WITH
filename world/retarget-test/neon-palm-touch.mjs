import {aimArrest2Arm} from './arrest2-quick-fix.mjs?v=retarget-420';
import {danceRigProfile} from './dance-rig-profiles.mjs?v=retarget-420';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-420';
import {bindNeonPalmMeet} from './neon-palm-meet.mjs?v=retarget-420';

const ease=(t,a,b)=>{
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*u*(u*(u*6-15)+10);
};
const envelope=(t,a)=>ease(t,a[0],a[1])*(1-ease(t,a[2],a[3]));
const slots=[
    {side:'L', swing:[15.53,15.84,16.28,16.53], body:[15.58,15.855,15.98,16.415]},
    {side:'R', swing:[15.57,15.82,16.217,16.385], body:[15.61,15.855,15.98,16.38]},
];
export function neonPalmTouchWeights(t){
    return Number.isFinite(t)?{reach:envelope(t,[15.745,15.89,15.955,16.205]),stage:slots.map(s=>[envelope(t,s.body),envelope(t,s.swing)])}:
        {reach:0,stage:[[0,0],[0,0]]};
}
const V=T=>new T.Vector3(), Q=T=>new T.Quaternion();
function actor(T,src,slot){
    const p=danceRigProfile(src?.characterId);
    if(!p||!src.original)return null;
    const {mapping:m}=resolveDanceSkeleton(src.original,p.mapping);
    const arm=['upperArm','lowerArm','hand'].map(k=>m[k+slot.side]);
    const fingers=['Index1','Middle1','Pinky1'].map(k=>m[k+slot.side]);
    const legs=['L','R'].map(side=>['thigh','shin','foot'].map(k=>m[k+side]));
    if(!m.pelvis?.parent||!m.head||!m.chest||[...arm,...fingers,...legs.flat()].some(b=>!b?.parent))return null;
    const vec=()=>V(T),quat=()=>Q(T);
    return {src,m,slot,arm,fingers,legs, legPos:legs.map(()=>[vec(),vec(),vec()]),ankleQ:legs.map(quat),
        u:vec(),e:vec(),h:vec(),head:vec(),chest:vec(),fingerPos:fingers.map(vec),axis:vec(), offset:vec(),
        target:vec(),pole:vec(),normal:vec(),world:quat(),goal:quat(),twist:quat(),hip:vec(),blend:vec(),length:0,need:0};
}
export function bindNeonPalmTouch(T,actorA,actorB,{stageYaw=0,canMove=()=>true}={}){
    const fallback=bindNeonPalmMeet(T,actorA,actorB);
    const A=actor(T,actorA,slots[0]),B=actor(T,actorB,slots[1]);
    if(!A||!B||!Number.isFinite(stageYaw))return fallback;
    const pair=[A,B],tmp=V(T),axis=V(T),leadAxis=V(T),target=V(T),cross=V(T),up=V(T).set(0,1,0),basis=new T.Matrix4(),
        x=V(T),y=V(T),z=V(T),q=Q(T), inv=Q(T),near=V(T), point=V(T),testTarget=V(T);
    leadAxis.set(-.92,0,-.39).normalize().applyAxisAngle(up,stageYaw);
    A.axis.copy(leadAxis);B.axis.copy(leadAxis).negate();
    function stage(r,[body,swing],i,t){
        const lengths=r.legs.map((leg,j)=>{
            for(let k=0;k<3;k++)leg[k].getWorldPosition(r.legPos[j][k]);
            leg[2].getWorldQuaternion(r.ankleQ[j]);
            return r.legPos[j][0].distanceTo(r.legPos[j][1])+r.legPos[j][1].distanceTo(r.legPos[j][2]);
        });
        r.m.pelvis.getWorldPosition(r.hip);
        const legLen=Math.min(...lengths);
        if(legLen<.25)return null;
        const swingSide=i;
        let advance=Math.min(.70,legLen*.66)*swing;
        let move=Math.min(.49,legLen*.54)*body;
        const lows=[],highs=[];
        for(let j=0;j<2;j++){
            const [hip,,ankle]=r.legPos[j];
            tmp.copy(ankle).sub(hip);
            const along=tmp.dot(r.axis);
            const safe=Math.sqrt(Math.max(0,lengths[j]*lengths[j]-tmp.lengthSq()+along*along))-.003;
            lows[j]=along-safe;highs[j]=along+safe;
        }
        // If the requested swing would split the two reachable intervals,
        // shorten the swing; never drag the opposite planted shoe along.
        advance=Math.max(0,Math.min(advance,highs[1-swingSide]-lows[swingSide]));
        lows[swingSide]+=advance;highs[swingSide]+=advance;
        const lo=Math.max(...lows),hi=Math.min(...highs);
        if(lo>hi)return null;
        move=Math.max(lo,Math.min(hi,move));
        return {advance,move,lo,swingSide,from:r.hip.clone(),to:r.hip.clone().addScaledVector(r.axis,move),
            footFrom:r.legPos[swingSide][2].clone(),footTo:r.legPos[swingSide][2].clone().addScaledVector(r.axis,advance),t};
    }
    function applyStage(r,p){
        if(p.advance<1e-7&&Math.abs(p.move)<1e-7)return;
        r.m.pelvis.position.copy(r.m.pelvis.parent.worldToLocal(p.to.clone()));
        r.m.pelvis.updateWorldMatrix(true,true);
        for(let i=0;i<2;i++){
            const [thigh,shin,ankle]=r.legs[i];
            target.copy(r.legPos[i][2]).addScaledVector(r.axis,p.swingSide===i?p.advance:0);
            r.pole.copy(r.legPos[i][1]).addScaledVector(r.axis,p.move*.72);
            aimArrest2Arm(T,thigh,shin,ankle,target,1,r.pole);
            ankle.quaternion.copy(ankle.parent.getWorldQuaternion(inv).invert().multiply(r.ankleQ[i]));
            ankle.updateWorldMatrix(false,true);
        }
        r.src.original.updateWorldMatrix(true,true);
    }
    function protectTarget(r,other){
        const centres=[[r.head,.17],[other.head,.19],[r.chest,.15],[other.chest,.17]];
        let guarded=false;
        // Continuous endpoint separation; no binary ray rejection at a
        // tangency. Preserve at least the existing clearance, then reapply
        // the arm-length limit without extending through the limb.
        for(let iteration=0;iteration<2;iteration++){
            for(const [centre,limitRadius] of centres){
                const radius=Math.min(limitRadius,r.h.distanceTo(centre)-.0004);
                tmp.copy(r.target).sub(centre);
                const gap=tmp.length();
                if(gap>=radius||gap<1e-8)continue;
                r.target.addScaledVector(tmp,(radius-gap)/gap);
                guarded=true;
            }
            tmp.copy(r.target).sub(r.u);
            if(tmp.length()>r.length*.960){
                r.target.copy(tmp.setLength(r.length*.960)).add(r.u);guarded=true;
            }
        }
        return guarded;
    }
    function measureArm(r){
        const [u,e,h]=r.arm;
        u.getWorldPosition(r.u);e.getWorldPosition(r.e);h.getWorldPosition(r.h);h.getWorldQuaternion(r.world);
        r.m.head.getWorldPosition(r.head);r.m.chest.getWorldPosition(r.chest);
        r.length=r.u.distanceTo(r.e)+r.e.distanceTo(r.h);
        for(let i=0;i<3;i++)r.fingers[i].getWorldPosition(r.fingerPos[i]);
        // Palm surface uses the centre of metacarpal span and a small
        // handedness-aware skin stand-off. No assumptions about hand width.
        r.offset.copy(r.fingerPos[0]).add(r.fingerPos[1]).add(r.fingerPos[2]).multiplyScalar(1/3).sub(r.h).multiplyScalar(.60);
    }
    function orient(r,i,w){
        y.copy(r.fingerPos[1]).sub(r.h).normalize();
        x.copy(r.fingerPos[0]).sub(r.fingerPos[2]);x.addScaledVector(y,-x.dot(y)).normalize();
        z.crossVectors(x,y);
        if(z.lengthSq()<.5)return false;
        r.normal.copy(z).normalize().multiplyScalar(r.slot.side==='L'?1:-1);
        q.setFromRotationMatrix(basis.makeBasis(x,y,z)).invert();
        y.copy(up);
        // Both common palm normals oppose along the same A-to-B horizontal axis.
        z.copy(axis);
        x.crossVectors(y,z).normalize();
        r.goal.setFromRotationMatrix(basis.makeBasis(x,y,z)).multiply(q).multiply(r.world);
        const angle=r.world.angleTo(r.goal);
        r.goal.slerp(r.world,1-w*Math.min(1,2.60/Math.max(angle,1e-6)));
        r.twist.copy(r.goal).multiply(q.copy(r.world).invert());
        r.offset.applyQuaternion(r.twist);r.normal.applyQuaternion(r.twist);
        return true;
    }
    return t=>{
        const weights=neonPalmTouchWeights(t);
        if(weights.stage.every(([a,b])=>a+b<1e-7))return fallback?.(t)??false;
        const plans=pair.map((r,i)=>stage(r,weights.stage[i],i,t));
        if(plans.some(p=>!p))return fallback?.(t)??false;
        tmp.copy(plans[1].to).sub(plans[0].to);tmp.y=0;
        // Keep two torso centres apart when the step converges. Changing
        // this bound changes only the reachable hip motion, never either
        // shoe's authored step path.
        if(tmp.lengthSq()<.36*.36){
            const along=tmp.dot(leadAxis);
            const lateralSq=Math.max(0,tmp.lengthSq()-along*along);
            let give=Math.sqrt(Math.max(0,.36*.36-lateralSq))-along;
            const capacity=plans.map(p=>p.move-p.lo);
            if(capacity[0]+capacity[1]<give)return fallback?.(t)??false;
            const n=Math.min(capacity[0],Math.max(give-capacity[1],give*.5));
            for(const [i,plan] of plans.entries()){
                plan.move-=i===0?n:give-n;
                plan.to.copy(plan.from).addScaledVector(pair[i].axis,plan.move);
            }
        }
        if(plans.some((p,i)=>canMove(pair[i].src,p)===false))return fallback?.(t)??false;
        pair.forEach((r,i)=>applyStage(r,plans[i]));
        const w=weights.reach;
        if(w<=0)return false;
        pair.forEach(measureArm);
        axis.copy(B.u).sub(A.u);axis.y=0;
        if(axis.lengthSq()<.01)return fallback?.(t)??false;
        axis.normalize();
        if(!orient(A,0,w)||!orient(B,1,w))return fallback?.(t)??false;
        const balance=A.length/(A.length+B.length),avgY=(A.u.y+B.u.y)*.50;
        let lo=.26,hi=.74;
        // Solve one continuous shared point along the shoulder segment.
        // Equalizing normalized reach adapts the point to a shorter model
        // without the frame-to-frame jumps of a spatial grid search.
        for(let step=0;step<18;step++){
            const mix=(lo+hi)*.5;
            point.copy(A.u).lerp(B.u,mix);
            point.y=point.y*.65+avgY*.35-.063;
            const a=testTarget.copy(point).sub(A.offset).addScaledVector(A.normal,-.008).distanceTo(A.u)/A.length;
            const b=testTarget.copy(point).sub(B.offset).addScaledVector(B.normal,-.008).distanceTo(B.u)/B.length;
            if(a>b)hi=mix;else lo=mix;
        }
        near.copy(A.u).lerp(B.u,(lo+hi)*.5);
        near.y=near.y*.65+avgY*.35-.063;
        let guarded=false;
        for(const [i,r] of pair.entries()){
            const [upper,elbow,wrist]=r.arm;
            r.target.copy(near).sub(r.offset).addScaledVector(r.normal,-.008).lerp(r.h,1-w);
            guarded=protectTarget(r,pair[1-i])||guarded;
            r.pole.copy(r.e);r.pole.y-=r.length*.14*w;
            }
        for(const r of pair){const [upper,elbow,wrist]=r.arm;aimArrest2Arm(T,upper,elbow,wrist,r.target,1,r.pole);
            wrist.quaternion.copy(wrist.parent.getWorldQuaternion(inv).invert().multiply(r.goal));
            wrist.updateWorldMatrix(false,true);
        }
        for(const r of pair)r.src.original.skeleton?.update();
        return !guarded&&w>.985&&A.normal.dot(B.normal)<-.77;
    };
}
