"""Conservative adjacent-frame torso linkage; chunk-local candidates, never identity truth."""
import numpy as np

def track_step(poses,prev,w,h,nextid,cut=False):
    prev=[] if cut else prev
    signatures=[]
    for p in poses:
        if min(min(p[j].visibility,p[j].presence) for j in (11,12,23,24))<.5:
            signatures.append(None);continue
        a=np.array([[p[j].x*w,p[j].y*h] for j in (11,12,23,24)])
        signatures.append((a,a.mean(0),max(1.,np.linalg.norm(a-a.mean(0),axis=1).max()*2)))
    cost=np.full((len(prev),len(poses)),np.inf)
    for i,(tid,b) in enumerate(prev):
        for j,a in enumerate(signatures):
            if a is None:continue
            s=max(a[2],b[2])
            if .67<=a[2]/b[2]<=1.5:
                cost[i,j]=.5*(np.linalg.norm(a[1]-b[1])+np.linalg.norm(a[0]-b[0],axis=1).mean())/s
    ids=[None]*len(poses);linked=[False]*len(poses)
    for i,j in zip(*np.where(cost<=.22)):
        d=cost[i,j];rivals=[cost[i,k] for k in range(len(poses)) if k!=j]+[cost[k,j] for k in range(len(prev)) if k!=i]
        if rivals and min(rivals)-d<.12:continue
        ids[j]=prev[i][0];linked[j]=True
    for j,a in enumerate(signatures):
        if a is not None and ids[j] is None:
            ids[j]=nextid;nextid+=1
    return ids,linked,[(t,a) for t,a in zip(ids,signatures) if t is not None],nextid

def self_test():
    from types import SimpleNamespace as P
    def pose(cx):
        p=[P(x=cx,y=.5,visibility=1.,presence=1.) for _ in range(33)]
        for i,x,y in ((11,cx-.06,.3),(12,cx+.06,.3),(23,cx-.06,.55),(24,cx+.06,.55)):
            p[i]=P(x=x,y=y,visibility=1.,presence=1.)
        return p
    ids,links,prev,n=track_step([pose(.3),pose(.7)],[],100,100,0)
    assert ids==[0,1] and not any(links)
    ids,links,prev,n=track_step([pose(.71),pose(.31)],prev,100,100,n)
    assert ids==[1,0] and all(links)
    ids,links,prev,n=track_step([pose(.71),pose(.31)],prev,100,100,n,cut=True)
    assert ids==[2,3] and not any(links)
    _,_,prev,n=track_step([pose(.3)],[],100,100,n)
    ids,links,prev,n=track_step([pose(.3),pose(.301)],prev,100,100,n)
    assert not any(links) and len(set(ids))==2
    print('PASS: order swap, explicit cut, and ambiguous torso links')
if __name__=='__main__': self_test()
