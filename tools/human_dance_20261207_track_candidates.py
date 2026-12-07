# Reproducible experimental candidate pass. Requires Python, OpenCV, numpy.
# Input source must be supplied locally; never store the source video in this repo.
import cv2, numpy as np, hashlib, json, sys
from pathlib import Path
HEADS=[
[(120,38),(170,47),(224,48),(276,35)],[(119,47),(170,56),(222,56),(274,46)],[(120,55),(173,60),(223,61),(278,49)],[(126,50),(178,58),(225,59),(283,47)],
[(126,56),(175,62),(225,61),(279,53)],[(126,55),(175,60),(226,60),(280,49)],[(126,54),(177,59),(225,60),(280,48)],[(113,66),(167,56),(220,64),(276,49)],
[(112,55),(162,63),(217,64),(278,52)],[(125,55),(176,64),(228,62),(282,51)],[(110,50),(163,55),(215,58),(274,47)],[(110,49),(163,56),(218,55),(274,46)],
[(97,52),(173,59),(241,51),(300,52)],[(94,60),(173,66),(232,58),(301,59)],
[(98,45),(175,50),(234,42),(304,45)],[(96,50),(172,58),(231,49),(304,53)],[(97,42),(175,47),(232,37),(299,42)],[(104,47),(173,54),(229,45),(297,49)],
[(102,48),(173,63),(224,45),(299,49)],[(96,55),(164,65),(229,57),(304,56)],[(101,53),(157,49),(225,48),(304,55)],[(91,55),(148,54),(220,58),(290,62)],
[(84,51),(136,52),(201,47),(282,54)],[(84,49),(146,47),(216,50),(293,53)],[(91,55),(156,54),(219,57),(295,60)],[(86,49),(153,46),(209,52),(286,52)],
[(82,54),(155,53),(215,55),(290,60)], [None,(146,68),(237,66),None],
[None,(150,64),(235,60),None],[(67,65),(151,56),(241,56),(334,62)],[(68,58),(152,54),(237,54),(332,60)], [None,(153,60),(234,57),None],
[(65,54),(149,59),(244,58),(320,59)],[(108,56),(170,63),(228,55),(282,63)],[(117,70),(173,72),(216,66),(261,79)],[(117,55),(165,59),(221,49),(267,60)],
[(118,53),(175,56),(224,48),(271,58)], [None,None,None,None],[(126,53),(170,55),(223,49),(271,58)],[(131,57),(173,62),(225,54),(278,65)],
[None,None,None,None],[None,None,None,None]]
N=1236; W=1232; H=687; CUT=350; SCALE=0.5
ARM={852:([[163,227],[124,185],None,[252,230],[290,185],None],[[435,239],[406,316],[390,258],[510,237],[540,235],[525,166]]),864:([[158,230],[137,188],None,[253,230],[275,183],None],[[433,229],[390,208],[427,157],[510,234],[527,300],[498,253]]),876:([[171,243],[140,206],None,[235,245],[248,199],None],[[427,255],[397,219],[443,160],[494,256],[514,313],[486,264]]),888:([[150,237],[115,251],[151,208],[255,230],[292,227],[267,198]],[[420,225],[395,191],[440,142],[509,230],[524,294],[500,245]])}
EXPECTED='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'

def walk(gray, frame, pos, direction, limit):
    result={frame:np.asarray(pos,np.float32)}
    if not np.isfinite(pos).all(): return {}
    p=np.asarray(pos,np.float32).reshape(1,1,2)*SCALE
    settings=dict(winSize=(21,21),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,20,.03))
    for f in range(frame+direction,limit+direction,direction):
        if (f<CUT)!=(frame<CUT):break
        a,b=gray[f-direction],gray[f]
        q,ok,e=cv2.calcOpticalFlowPyrLK(a,b,p,None,**settings)
        if q is None or not ok[0,0] or e[0,0]>24:break
        r,ok2,_=cv2.calcOpticalFlowPyrLK(b,a,q,None,**settings)
        if r is None or not ok2[0,0] or np.linalg.norm(r-p)>1.8 or np.linalg.norm(q-p)>35:break
        z=q.reshape(2)/SCALE
        if not (0<=z[0]<W and 0<=z[1]<H):break
        result[f]=z;p=q
    return result

def track(gray,anchors,maxspan=18,agreement=25):
    out=[None]*N; keys=sorted(anchors)
    for f in keys:
        if anchors[f] is not None:out[f]=[round(float(v),1) for v in anchors[f]]+['manual_coarse']
    for a,b in zip(keys,keys[1:]):
        if anchors[a] is None or anchors[b] is None or (a<CUT)!=(b<CUT) or b-a>2*maxspan:continue
        fw=walk(gray,a,anchors[a],1,b-1);bw=walk(gray,b,anchors[b],-1,a+1)
        for f in range(a+1,b):
            if f not in fw or f not in bw or np.linalg.norm(fw[f]-bw[f])>agreement:continue
            t=(f-a)/(b-a);p=fw[f]*(1-t)+bw[f]*t
            out[f]=[round(float(v),1) for v in p]+['bidirectional_flow_candidate']
    return out

def run(source,output):
    cv2.setNumThreads(2)
    if hashlib.sha256(Path(source).read_bytes()).hexdigest()!=EXPECTED:raise ValueError('source mismatch')
    cap=cv2.VideoCapture(source); gray=[]
    while True:
        ok,im=cap.read()
        if not ok:break
        gray.append(cv2.resize(cv2.cvtColor(im[220:907,:W],cv2.COLOR_BGR2GRAY),(616,344),interpolation=cv2.INTER_AREA))
    cap.release();assert len(gray)==N
    head={m:{} for m in ('M1','M2','M3','M4')}
    for sec,row in enumerate(HEADS):
        order=['M1','M2','M3','M4'] if sec<12 else ['M3','M1','M4','M2']
        for m,p in zip(order,row):head[m][sec*30]=None if p is None else [p[0]*W/393,p[1]*H/218]
    for f,coords in [(349,{'M1':[348,160],'M2':[508,168],'M3':[676,170],'M4':[860,155]}),(350,{'M3':[314,161],'M1':[540,184],'M4':[748,162],'M2':[936,168]})]:
        for m,p in coords.items():head[m][f]=p
    ht={m:track(gray,a) for m,a in head.items()}
    at={m:[track(gray,{f:row[idx][j] for f,row in ARM.items()},maxspan=12,agreement=22) for j in range(6)] for idx,m in enumerate(('M3','M1'))}
    repairs=[]
    for f in range(846,898):
        t=[x[f] for x in at['M3']];d=[x[f] for x in at['M1']]; pts=[None]*6
        w=lambda v: (lambda z:z*z*(3-2*z))(min(1,max(0,v)))
        weight=w((f-846)/9)*w((897-f)/9)
        if all(x is not None for x in [t[0],t[3],d[0],d[3]]):
            T=np.array(t[3][:2])-t[0][:2];D=np.array(d[3][:2])-d[0][:2];scale=np.linalg.norm(T)/max(1,np.linalg.norm(D));theta=np.arctan2(T[1],T[0])-np.arctan2(D[1],D[0]);R=np.array([[np.cos(theta),-np.sin(theta)],[np.sin(theta),np.cos(theta)]])*scale
            for j in (0,3):
                pts[j]=t[j][:2]
                for k in (j+1,j+2):
                    if d[k] is None:continue
                    cand=np.array(t[j][:2])+R@(np.array(d[k][:2])-d[j][:2])
                    if t[k] is None and weight<1:continue
                    p=cand if t[k] is None else (1-weight)*np.array(t[k][:2])+weight*cand
                    if 0<=p[0]<W and 0<=p[1]<H:pts[k]=[round(float(v),1) for v in p]
        repairs.append({'frame':f,'weight':round(weight,4),'points':pts,'status':'inferred_candidate_only'})
    def stats(t):return {'manual':sum(p is not None and p[2]=='manual_coarse' for p in t),'flow':sum(p is not None and p[2]=='bidirectional_flow_candidate' for p in t),'missing':sum(p is None for p in t)}
    metrics={'decoded_frames':len(gray),'head':{m:stats(t) for m,t in ht.items()},'arm':{m:[stats(t) for t in a] for m,a in at.items()},'repair_frames_with_any_arm':sum(any(r['points'][j] is not None for j in (1,2,4,5)) for r in repairs),'repair_frames_with_all_four_arm_points':sum(all(r['points'][j] is not None for j in (1,2,4,5)) for r in repairs)}
    for t in list(ht.values())+[x for a in at.values() for x in a]:
        assert len(t)==N
        assert all(p is None or 0<=p[0]<W and 0<=p[1]<H for p in t)
    assert repairs[0]['weight']==repairs[-1]['weight']==0
    result={'status':'experimental_2D_feature_candidates_not_pose_estimation','source_sha256':EXPECTED,'fps':30,'cut_frame':CUT,'coordinate_convention':'stage crop pixels, mirrored screen left/right','head_candidates':ht,'arm_candidates':at,'arm_joint_order':['screenLeftShoulder','screenLeftElbow','screenLeftWrist','screenRightShoulder','screenRightElbow','screenRightWrist'],'solo_repair_preview':repairs,'metrics':metrics,'limitations':'Manual coarse head anchors by position and visual continuity, candidate identity only; no 3D, fingers, actual pose detection, verified identity crossings, full repair or game test. Missing is null; no tracking across cut.'}
    Path(output).write_text(json.dumps(result,separators=(',',':')));print(json.dumps(metrics))
if __name__=='__main__':run(sys.argv[1],sys.argv[2])
