// Time-indexed horizontal contact only. This is not a sole-height solver.
// All contact intervals are half-open source-frame ranges; cuts start new shots.
const unit=x=>Math.min(1,Math.max(x,0));
const ease=x=>{x=unit(x);return x*x*x*(10+x*(-15+6*x));};
const snap=x=>Math.abs(x-Math.round(x))<1e-9?Math.round(x):x;
const validFrames=(x)=>Number.isFinite(x)&&x>=0;
const sideIndex=s=>{
    if(s!==0&&s!==1)throw TypeError('Foot side must be 0 (left) or 1 (right)');
    return s;
};

export function createStageFootContactPlan({
    fps,frameCount,cuts=[],contacts,transitionFrames=4,entryFrames=transitionFrames,releaseFrames=transitionFrames
}={}){
    if(!Number.isFinite(fps)||fps<=0||!Number.isSafeInteger(frameCount)||frameCount<1||
       !validFrames(entryFrames)||!validFrames(releaseFrames)||!Array.isArray(contacts)||contacts.length!==2||
       !Array.isArray(cuts)||cuts.some(n=>!Number.isSafeInteger(n)||n<=0||n>=frameCount)){
        throw TypeError('Invalid stage foot contact timeline');
    }
    const boundaries=[0,...Array.from(new Set(cuts)).sort((a,b)=>a-b),frameCount];
    const windows=contacts.map((side)=>{
        if(!Array.isArray(side)||side.some(r=>!Array.isArray(r)||r.length!==2||
            !r.every(Number.isSafeInteger)||r[0]<0||r[1]>frameCount||r[0]>=r[1])){
            throw TypeError('Invalid stage foot contact span');
        }
        const ordered=side.map(([a,b])=>[a,b]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
        const result=[];
        for(let i=1;i<boundaries.length;i++){
            const shotStart=boundaries[i-1],shotEnd=boundaries[i], spans=[];
            for(const [a,b] of ordered){
                if(a>=shotEnd)break;
                const start=Math.max(a,shotStart),end=Math.min(b,shotEnd);
                if(start>=end)continue;
                const prev=spans.at(-1);
                if(prev&&start<=prev[1])prev[1]=Math.max(end,prev[1]);
                else spans.push([start,end]);
            }
            for(let j=0;j<spans.length;j++){
                const [start,end]=spans[j],last=end-1;
                const prevLast=spans[j-1]?.[1]-1,nextStart=spans[j+1]?.[0];
                const fadeStart=Math.max(shotStart,start-entryFrames,Number.isFinite(prevLast)?(prevLast+start)/2:shotStart);
                const fadeEnd=Math.min(shotEnd,last+Math.max(1,releaseFrames),
                    Number.isFinite(nextStart)?(nextStart+last)/2:shotEnd);
                result.push({start,end,last,fadeStart,fadeEnd,shotStart,shotEnd});
            }
        }
        return result;
    });
    function sampleFrame(side,frame){
        const list=windows[sideIndex(side)];
        if(!Number.isFinite(frame))throw TypeError('Invalid stage foot contact frame');
        const f=Math.max(0,Math.min(frameCount-1,snap(frame)));
        // Independently locate the time each call; no mutable previous-frame state.
        let lo=0,hi=list.length;
        while(lo<hi){const m=(lo+hi)>>>1;if(list[m].fadeStart<=f)lo=m+1;else hi=m;}
        const event=list[lo-1];
        if(!event||f>=event.shotEnd)return null;
        const {start,end,last,fadeStart,fadeEnd,shotStart}=event;
        let weight;
        if(f<start)weight=fadeStart===start?0:ease((f-fadeStart)/(start-fadeStart));
        else if(f<=last||end===event.shotEnd)weight=1;
        else weight=1-ease((f-last)/(fadeEnd-last||1));
        if(!(weight>0))return null;
        // Horizontal release weight is distinct from vertical support confidence:
        // do not feed this weight into the ground/airborne stage controller.
        return {anchorFrame:start,weight,planted:f>=start&&f<end,shotStart};
    }
    const sample=(side,seconds)=>sampleFrame(side,seconds*fps);
    function apply(side,seconds,goal,anchorAt){
        const out=[goal[0],goal[1],goal[2]], event=sample(side,seconds);
        if(!event)return out;
        // Caller must sample the PRE-constraint stage goal at anchorFrame, in
        // the current rig's stage frame. Never seed from previous playback/IK.
        const anchor=anchorAt(event.anchorFrame,event.shotStart,side);
        if(!Number.isFinite(anchor?.[0])||!Number.isFinite(anchor?.[2])){
            throw TypeError('Invalid stage foot anchor');
        }
        out[0]+=event.weight*(anchor[0]-out[0]);
        out[2]+=event.weight*(anchor[2]-out[2]);
        return out;
    }
    return Object.freeze({fps,frameCount,sampleFrame,sample,apply});
}
