"""V2-3 regression diagnostic: independent crop agreement, not release pose."""
import argparse, hashlib, json, math
from itertools import combinations
from pathlib import Path
import cv2,numpy as np
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
MODEL='4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad'
FRAMES=[264,267,270,273,276,654,657,660,663,666]
REF={270:([[663,232],[651,235],[598,224]],[[748,233],[682,298],[642,239]]),660:([[244,360],[193,437],[100,538]],[[313,357],[316,460],[350,616]])}
CHAINS={'arms':((11,13,15),(12,14,16)),'legs':((23,25,27),(24,26,28))}
def digest(p):
    with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def gate(rs,typ):
    rois={}
    for r in rs:rois.setdefault(tuple(r['roi']),[]).append(r)
    rr=[v[0] for v in rois.values() if len(v)==1]
    out=[];supports=[]
    for side in [0,1]:
        votes=[]
        for r in rr:
            p=r['points'];ch=sorted(CHAINS[typ],key=lambda c:p[c[0]][0])[side];votes.append([p[j] for j in ch])
        pts=[];sup=[];eligible=list(range(len(votes)))
        for j in range(3):
            good=[k for k in eligible if min(votes[k][j][2:])>=.55 and 0<=votes[k][j][0]<1232 and 0<=votes[k][j][1]<687]
            subsets=[s for n in range(3,len(good)+1) for s in combinations(good,n) if all(math.dist(votes[a][j][:2],votes[b][j][:2])<=25 for a,b in combinations(s,2))]
            if not subsets:pts.extend([None]*(3-j));sup.extend([0]*(3-j));break
            s=max(subsets,key=lambda s:(len(s),-sum(math.dist(votes[a][j][:2],votes[b][j][:2]) for a,b in combinations(s,2))))
            if len(s)<=len(good)/2:pts.extend([None]*(3-j));sup.extend([0]*(3-j));break
            pts.append(np.round(np.median([votes[k][j][:2] for k in s],axis=0),2).tolist());sup.append(len(s));eligible=list(s)
        out.extend(pts);supports.extend(sup)
    return out,supports
def run(source,model,output):
    import mediapipe as mp
    assert digest(source)==SOURCE and digest(model)==MODEL
    cap=cv2.VideoCapture(str(source));cv2.setNumThreads(1);rows=[]
    opts=mp.tasks.vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=str(model)),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_poses=4,min_pose_detection_confidence=.4,min_pose_presence_confidence=.4)
    try:
        with mp.tasks.vision.PoseLandmarker.create_from_options(opts) as det:
            for f in FRAMES:
                cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,img=cap.read();assert ok and img.shape[:2]==(1372,1232)
                im=img[220:907];hx=695 if f<350 else 260;hy=180
                for wid,shift in [(220,0),(310,0),(390,0),(260,-60),(260,60)]:
                    x=max(0,hx-wid+shift);X=min(1232,hx+wid+shift);crop=im[:,x:X]
                    res=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)))
                    for p in res.pose_landmarks:
                        coords=[[round(q.x*(X-x)+x,2),round(q.y*687,2),round(q.visibility,3),round(q.presence,3)] for q in p]
                        h=np.mean([coords[j][:2] for j in [0,2,5,7,8]],0)
                        if abs(h[0]-hx)>65 or abs(h[1]-hy)>85:continue
                        rows.append({'frame':f,'roi':[x,0,X,687],'head':h.tolist(),'points':coords})
    finally:cap.release()
    result=[]
    for f in FRAMES:
        typ='arms' if f<350 else 'legs';pts,sup=gate([r for r in rows if r['frame']==f],typ)
        row={'frame':f,'type':typ,'points':pts,'support':sup}
        if f in REF:
            ref=sum([list(ch) for ch in REF[f]],[]);row['errors']=[None if p is None else round(math.dist(p,q),2) for p,q in zip(pts,ref)]
            row['pass']=all(e is not None and e<=35 for e in row['errors'])
        result.append(row)
    Path(output).write_text(json.dumps({'status':'diagnostic_only_not_release','source_sha256':SOURCE,'model_sha256':MODEL,'inferences':len(FRAMES)*5,'head_window_candidates':len(rows),'rows':result,'limitations':['Head windows are coarse manually selected for these two short intervals only. No independently verified person identity.','Agreement between crops of same model is not independent anatomical evidence. Shared errors possible.','Missing joints remain null. No physical laterality, temporal interpolation, fingers, rig or playback integration.','Reference positions are approximate; not used to select votes. Failed reference gate blocks promotion.']},indent=2),encoding='utf-8')
    print(json.dumps(result))
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['source','model','output']:p.add_argument('--'+name,required=True)
    a=p.parse_args();run(a.source,a.model,a.output)
