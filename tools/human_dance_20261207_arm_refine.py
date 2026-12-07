"""Manual 2D arm anchor refinement; source video stays local. Not verified 3D motion."""
import argparse, hashlib, json, math
from pathlib import Path
import cv2
import numpy as np
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
# Each tuple is in the 423x243 review tile (original crop x=60,y=100,w=540,h=310).
# Screen-left shoulder/elbow/wrist, then screen-right. Null = wrist obscured.
# M3 original, M1 donor candidate, never treated as interchangeable.
REVIEW={
846: ([(77,99),(43,70),None,(150,97),(193,68),None],[(288,105),(255,139),(272,91),(352,106),(383,117),(390,73)]),
849: ([(76,101),(50,70),None,(150,95),(185,64),None],[(290,107),(280,181),(305,133),(347,105),(379,108),(348,58)]),
855: ([(78,99),(51,69),None,(144,95),(171,63),None],[(279,103),(249,130),(255,79),(344,102),(366,132),(384,78)]),
858: ([(81,103),(54,70),None,(150,101),(166,65),None],[(281,103),(251,85),(267,43),(343,110),(365,158),(352,110)]),
861: ([(81,105),(55,70),None,(149,98),(163,64),None],[(283,107),(257,87),(284,43),(340,110),(355,164),(342,121)]),
867: ([(79,105),(55,71),None,(145,101),(160,66),None],[(286,106),(259,89),(284,47),(340,111),(362,161),(344,117)]),
870: ([(86,106),(61,69),None,(148,103),(161,68),None],[(289,103),(260,81),(287,42),(346,112),(362,163),(343,116)]),
873: ([(87,108),(66,73),None,(147,103),(160,76),None],[(286,105),(260,85),(284,45),(346,116),(364,160),(345,120)]),
879: ([(89,117),(57,88),None,(143,109),(143,79),None],[(291,111),(263,91),(296,53),(350,128),(367,170),(342,125)]),
882: ([(81,119),(52,88),None,(142,111),(143,81),None],[(299,116),(264,88),(302,50),(349,129),(359,168),(335,126)]),
885: ([(78,117),(44,87),None,(149,111),(160,79),None],[(287,106),(260,78),(291,39),(348,123),(363,159),(345,121)]),
891: ([(79,114),(39,162),(22,126),(151,107),(181,140),(169,92)],[(285,104),(260,75),(284,37),(346,111),(380,159),(354,114)]),
894: ([(74,116),(48,157),(20,125),(153,113),(193,132),(175,81)],[(290,101),(270,66),(285,35),(350,112),(397,135),(369,104)]),
897: ([(78,116),(32,133),(39,85),(157,103),(201,105),(174,59)],[(289,101),(276,88),(282,41),(347,108),(412,99),(380,71)]),
}
OLD={852:([[163,227],[124,185],None,[252,230],[290,185],None],[[435,239],[406,316],[390,258],[510,237],[540,235],[525,166]]),864:([[158,230],[137,188],None,[253,230],[275,183],None],[[433,229],[390,208],[427,157],[510,234],[527,300],[498,253]]),876:([[171,243],[140,206],None,[235,245],[248,199],None],[[427,255],[397,219],[443,160],[494,256],[514,313],[486,264]]),888:([[150,237],[115,251],[151,208],[255,230],[292,227],[267,198]],[[420,225],[395,191],[440,142],[509,230],[524,294],[500,245]])}
NAMES=('M3','M1')
ORDER=('screenLeftShoulder','screenLeftElbow','screenLeftWrist','screenRightShoulder','screenRightElbow','screenRightWrist')

def anchors():
    return {**OLD,**{f:tuple([[round(60+x*540/423,1),round(100+y*310/243,1)] if p is not None else None for p in row for x,y in [p or (0,0)]] for row in rows) for f,rows in REVIEW.items()}}

def walk(gray,a,b,point):
    p=np.array(point,np.float32).reshape(1,1,2); out={a:p.ravel().copy()}
    step=1 if b>a else -1
    params=dict(winSize=(21,21),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,30,.01))
    for f in range(a+step,b+step,step):
        q,ok,e=cv2.calcOpticalFlowPyrLK(gray[f-step],gray[f],p,None,**params)
        if q is None or not ok.item() or e.item()>24:break
        back,ok2,_=cv2.calcOpticalFlowPyrLK(gray[f],gray[f-step],q,None,**params)
        if back is None or not ok2.item() or np.linalg.norm(back-p)>2 or np.linalg.norm(q-p)>65:break
        v=q.ravel();
        if not (0<=v[0]<1232 and 0<=v[1]<687):break
        out[f]=v.copy();p=q
    return out

def run(source):
    with open(source,'rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=SOURCE:raise ValueError('source mismatch')
    cap=cv2.VideoCapture(str(source)); gray={}; count=0
    while True:
        ok,img=cap.read()
        if not ok:break
        if img.shape[:2]!=(1372,1232):raise ValueError('wrong dimensions')
        if 846<=count<=897:gray[count]=cv2.cvtColor(img[220:907],cv2.COLOR_BGR2GRAY)
        count+=1
    cap.release()
    if count!=1236 or len(gray)!=52:raise ValueError('wrong frame count')
    a=anchors(); keys=sorted(a); tracks={m:[[None]*6 for _ in range(52)] for m in NAMES}
    for mi,m in enumerate(NAMES):
        for f in keys:
            for j,p in enumerate(a[f][mi]):
                if p is not None: tracks[m][f-846][j]={'xy':p,'kind':'manual_approximate'}
        for left,right in zip(keys,keys[1:]):
            for j in range(6):
                p,q=a[left][mi][j],a[right][mi][j]
                if p is None or q is None:continue
                fw=walk(gray,left,right,p); bw=walk(gray,right,left,q)
                for f in range(left+1,right):
                    if f not in fw or f not in bw or np.linalg.norm(fw[f]-bw[f])>18:continue
                    t=(f-left)/(right-left); v=(1-t)*fw[f]+t*bw[f]
                    tracks[m][f-846][j]={'xy':[round(float(x),1) for x in v],'kind':'bidirectional_flow_candidate'}
    counts={}
    for m,rows in tracks.items():
        assert len(rows)==52
        flat=[p for row in rows for p in row]
        assert all(p is None or (0<=p['xy'][0]<1232 and 0<=p['xy'][1]<687) for p in flat)
        counts[m]={'manual':sum(p is not None and p['kind']=='manual_approximate' for p in flat),'flow':sum(p is not None and p['kind']=='bidirectional_flow_candidate' for p in flat),'missing':sum(p is None for p in flat),'complete_frames':sum(all(p is not None for p in row) for row in rows)}
    return {'status':'unvalidated_2d_candidates_only','source_sha256':SOURCE,'decoded_frames':count,'fps':30,'start_frame':846,'end_frame':897,'joint_order':ORDER,'coordinate_convention':'crop-local screen left/right, not anatomical; approximate manual anchors','counts':counts,'tracks':tracks,'limitations':['no pose model or fingers','null wrists remain unknown','no donor replacement applied','not game motion']}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--output',required=True);a=p.parse_args();cv2.setNumThreads(2); result=run(a.source);Path(a.output).write_text(json.dumps(result,separators=(',',':')),encoding='utf-8');print(json.dumps(result['counts']))
