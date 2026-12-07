"""1C-3 sparse source review. Coordinates are evidence candidates, not anatomical pose."""
import argparse,hashlib,json,math
from pathlib import Path
import cv2
import numpy as np
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
BASE='8b4e08509c593fe14a25730bdc2996a8e669bb0093c6d2bfc9c9401277db6018'
N,W,H,CUT=1236,1232,687,350
# Manual review on 616x344 tiles. Screen-side shoulder chains, NOT anatomical sides.
# Ambiguous arm/leg chains intentionally omitted. Pelvis is an approximate visual proxy.
A={
25:[(349,91),(347,111),(327,118),(371,118),(298,151),(397,150),(320,160),(375,161),(349,180),(319,235),(377,234),(302,303),(388,303)],
70:[(350,94),(350,116),(328,123),(373,123),(298,153),(397,154),(320,163),(376,164),(349,182),(319,236),(377,237),(302,305),(389,306)],
115:[(361,89),(350,114),(328,122),(375,123),(299,150),(396,149),(324,160),(377,160),(348,179),(322,231),(374,230),(305,302),(388,303)],
160:[(357,88),(352,112),(330,121),(375,120),(299,151),(397,151),(324,160),(377,160),(350,180),(323,232),(376,232),(306,302),(389,303)],
200:[(337,101),(341,122),(322,130),(356,128),None,None,None,None,(352,181),(316,244),(377,239),(296,310),(390,309)],
245:[(342,96),(343,115),(325,124),(361,125),None,None,None,None,(347,180),(318,238),(381,235),(296,307),(390,308)],
285:[(350,101),(350,119),None,None,None,None,None,None,(338,180),(312,233),(358,234),(286,302),(379,303)],
330:[(341,87),(342,107),(321,117),(364,116),(291,143),(399,146),(317,157),(375,158),(343,175),(315,226),(373,226),(302,298),(390,300)],
370:[(156,85),(145,110),(120,120),(171,119),(96,141),(185,143),(120,158),(174,160),(143,177),(116,219),(180,229),(100,285),(181,293)],
400:[(146,85),(146,108),(121,119),(166,118),(101,136),(184,140),(125,160),(169,163),(145,179),(119,230),(173,234),(103,296),(177,297)],
435:[(151,85),(148,108),None,None,None,None,None,None,(151,179),None,(164,232),None,(167,304)],
655:[(132,83),(135,109),(111,118),(153,118),None,None,None,None,(129,179),(106,221),(160,222),(86,282),(165,303)],
675:[(143,80),(131,107),(108,118),(151,115),None,None,None,None,(128,174),(113,229),(177,218),(100,302),None],
795:[(94,83),(92,103),(73,110),(115,111),(52,77),None,None,None,(94,175),(81,231),(100,230),(71,302),(100,301)],
825:[(102,95),(102,114),(82,120),(124,120),(70,85),(159,112),None,None,(101,180),(90,237),(114,237),(88,305),(111,305)],
850:[(107,99),(105,118),(87,125),(127,124),(65,95),(148,94),None,None,(107,181),(94,238),(115,237),(90,305),(113,305)],
880:[(99,109),None,None,None,None,None,None,None,(103,190),(85,237),(122,238),(71,303),(135,304)],
915:[(108,93),(108,113),(88,122),(132,122),(56,104),(156,111),(81,80),(137,82),(109,185),(98,232),(120,234),(94,304),(121,306)],
940:[(104,107),(104,126),(84,133),(125,135),(51,119),(146,127),(77,95),(126,97),None,(88,241),(111,241),(86,310),(110,310)],
1100:[(187,111),(185,132),(165,142),(209,141),(141,120),(232,117),(161,94),(208,93),(188,192),(178,244),(198,242),(169,314),(195,312)],
1125:[(193,96),(194,117),(174,125),(215,126),(137,110),(239,109),(159,91),(211,91),(194,181),(185,235),(205,235),(179,308),(204,309)]}
# Uncertain turns/crossed arms: do not propagate arm or shoulder identity from these anchors.
AMB={200,245,285,435,655,675,795,825,850,880,940,1100,1125}
ARM={2,3,4,5,6,7}; R=8

def digest(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def shot(f):return f>=CUT

def run(source,base):
    assert digest(source)==SOURCE and digest(base)==BASE
    b=json.loads(Path(base).read_text());orig=b['M3'];assert len(orig)==N and all(len(r)==13 for r in orig)
    anchors={f:[None if p is None else [round(p[0]*W/616,1),round(p[1]*H/344,1)] for p in row] for f,row in A.items()}
    needed={g for f in A for g in range(max(0,f-R),min(N,f+R+1)) if shot(g)==shot(f)}
    cap=cv2.VideoCapture(str(source));gray={};n=0
    while True:
        ok,im=cap.read()
        if not ok:break
        assert im.shape[:2]==(1372,W)
        if n in needed:gray[n]=cv2.resize(cv2.cvtColor(im[220:907],cv2.COLOR_BGR2GRAY),(616,344),interpolation=cv2.INTER_AREA)
        n+=1
    cap.release();assert n==N and set(gray)==needed
    out=[list(r) for r in orig]; errors=[]; blocked=[]; props={}
    cfg=dict(winSize=(21,21),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,25,.02))
    for f,row in anchors.items():
        for j,p in enumerate(row):
            if p is None:continue
            old=orig[f][j]
            if old is not None:errors.append([f,j,round(math.dist(old['xy'],p),2)])
            if j in ARM and f in AMB:continue
            if old is not None and math.dist(old['xy'],p)>25:blocked.append([f,j]);continue
            if old is None:out[f][j]={'xy':p,'kind':'1c3_manual_approximate','anchor_frames':[f]}
            for d in (-1,1):
                pt=np.array([p[0]*616/W,p[1]*344/H],np.float32).reshape(1,1,2);start=pt.copy()
                for k in range(1,R+1):
                    g=f+d*k
                    if g not in gray or shot(g)!=shot(f) or (g in anchors and anchors[g][j] is None):break
                    q,s,e=cv2.calcOpticalFlowPyrLK(gray[g-d],gray[g],pt,None,**cfg)
                    if q is None or not s.item() or e.item()>16:break
                    back,s2,_=cv2.calcOpticalFlowPyrLK(gray[g],gray[g-d],q,None,**cfg)
                    if back is None or not s2.item() or np.linalg.norm(back-pt)>1 or np.linalg.norm(q-pt)>16 or np.linalg.norm(q-start)>52:break
                    xy=q.ravel()*np.array([W/616,H/344]);
                    if not(0<=xy[0]<W and 0<=xy[1]<H):break
                    if orig[g][j] is not None and math.dist(orig[g][j]['xy'],xy)>25:break
                    props.setdefault((g,j),[]).append((f,xy));pt=q
    for (g,j),ps in props.items():
        if out[g][j] is not None or g in anchors:continue
        if len(ps)>1 and max(np.linalg.norm(x-y) for _,x in ps for _,y in ps)>14:continue
        xy=np.mean([p for _,p in ps],axis=0);out[g][j]={'xy':[round(float(x),1) for x in xy],'kind':'1c3_cycle_checked_feature','anchor_frames':[f for f,_ in ps]}
    removed=0
    for g in range(1,N):
        if g==CUT:continue
        for j in range(13):
            p,q=out[g-1][j],out[g][j]
            if p is None or q is None or math.dist(p['xy'],q['xy'])<=48:continue
            for k in (g-1,g):
                if orig[k][j] is None and out[k][j] is not None:out[k][j]=None;removed+=1
    for g,row in enumerate(out):
        for j,p in enumerate(row):
            if orig[g][j] is not None:assert p==orig[g][j]
            if p is not None:
                assert 0<=p['xy'][0]<W and 0<=p['xy'][1]<H
                assert all(shot(f)==shot(g) for f in p['anchor_frames'])
    def stats(t):
        return dict(points=sum(p is not None for r in t for p in r),frames_any=sum(any(p is not None for p in r) for r in t),frames_complete=sum(all(p is not None for p in r) for r in t),per_joint=[sum(r[j] is not None for r in t) for j in range(13)],adjacent_pairs=sum(t[g-1][j] is not None and t[g][j] is not None for g in range(1,N) if g!=CUT for j in range(13)),large_jumps=sum(t[g-1][j] is not None and t[g][j] is not None and math.dist(t[g-1][j]['xy'],t[g][j]['xy'])>48 for g in range(1,N) if g!=CUT for j in range(13)))
    # Reversal warning only: screen order is not anatomical identity.
    reversals=[]
    for g in range(1,N):
        if g==CUT:continue
        for l,r in [(2,3),(4,5),(6,7),(9,10),(11,12)]:
            a,c,d,e=out[g-1][l],out[g-1][r],out[g][l],out[g][r]
            if all(p is not None for p in (a,c,d,e)) and (a['xy'][0]-c['xy'][0])*(d['xy'][0]-e['xy'][0])<0:reversals.append([g,l,r])
    return dict(status='partial_1c3_screen_space_evidence',source_sha256=SOURCE,baseline_sha256=BASE,frame_count=N,fps=30,cut_frame=CUT,primary='M3',joint_order=b['joint_order'],manual_frames=sorted(A),ambiguous_arm_frames=sorted(AMB),baseline=stats(orig),after=stats(out),review_overlap_errors=errors,blocked_disagreements=blocked,removed=removed,screen_order_reversal_candidates=reversals,M3=out,limitations=['Approximate human screen-space observations; no ground truth or anatomical left/right','Overlap discrepancy is not a held-out accuracy measurement','Crossed/turning limbs withheld from new arm propagation','No donor substitution or other-member edits; no 3D or browser test'])
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--baseline',required=True);p.add_argument('--output',required=True);a=p.parse_args();cv2.setNumThreads(2);r=run(a.source,a.baseline);Path(a.output).write_text(json.dumps(r,separators=(',',':')),encoding='utf-8');print(json.dumps({k:v for k,v in r.items() if k!='M3'}))
