"""1C-4: sparse reviewed M3 wrist/pelvis candidates; not anatomical pose."""
import argparse, hashlib, json, math
from pathlib import Path
import cv2
import numpy as np
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
BASE='4afbcfc0aa60d1c6f9dc67f0d48e637917d261a8b856f22464c3bfe6fcbb05aa'
N,W,H,CUT,R=1236,1232,687,350,8
# Approximate visual locations on 616x344 crop review grid: screen-left arm wrist,
# screen-right arm wrist, pelvis proxy. None means withheld/occluded. No donor data.
A={55:((323,170),(364,169),(346,185)),210:(None,None,(346,182)),260:(None,None,(344,184)),275:(None,None,(334,185)),415:((126,158),(211,80),(155,178)),495:((148,130),None,(157,179)),555:((147,113),(165,164),(145,182)),585:((146,122),(174,117),None),670:((107,135),(174,120),(128,181)),705:((126,144),(145,125),(136,179)),735:((132,112),(157,162),(132,180)),765:((126,120),(187,134),(135,183)),805:(None,None,(92,190)),835:(None,None,(94,194)),865:(None,None,(105,183)),925:((77,103),(106,101),(96,190)),945:((88,100),(109,133),(97,190)),980:(None,None,(147,191)),1000:(None,None,None),1105:(None,None,(185,190)),1120:(None,None,(185,192)),1155:((170,168),(189,58),(194,188)),1185:((168,169),(209,63),(192,190)),1215:((157,157),(206,208),(170,198))}
# Scene regions with crossing, concealed wrists, neighboring performers, or strong light.
# New arm tracking is prohibited across these reviewed regions; old evidence is kept but flagged.
AMB=((202,218),(252,283),(797,873),(972,1008),(1097,1128))
JS=(6,7,8)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def shot(f):return f>=CUT
def arm_uncertain(f):return any(a<=f<=b for a,b in AMB)
def stats(t):
    return {'points':sum(p is not None for row in t for p in row),'frames_any':sum(any(p is not None for p in row) for row in t),'frames_complete':sum(all(p is not None for p in row) for row in t),'per_joint':[sum(row[j] is not None for row in t) for j in range(13)],'adjacent_pairs':sum(t[f-1][j] is not None and t[f][j] is not None for f in range(1,N) if f!=CUT for j in range(13)),'large_jumps':sum(t[f-1][j] is not None and t[f][j] is not None and math.dist(t[f-1][j]['xy'],t[f][j]['xy'])>48 for f in range(1,N) if f!=CUT for j in range(13))}
def longest(t,j):
    m=c=0
    for row in t:
        c=c+1 if row[j] is None else 0;m=max(m,c)
    return m

def run(source,base):
    if sha(source)!=SOURCE or sha(base)!=BASE:raise ValueError('source/baseline mismatch')
    b=json.loads(Path(base).read_text());orig=b['M3'];assert len(orig)==N and all(len(r)==13 for r in orig)
    needed={g for f in A for g in range(max(0,f-R),min(N,f+R+1)) if shot(g)==shot(f)}
    cap=cv2.VideoCapture(str(source));gray={};n=0
    while True:
        ok,im=cap.read()
        if not ok:break
        if im.shape[:2]!=(1372,W):raise ValueError('frame shape')
        if n in needed:gray[n]=cv2.resize(cv2.cvtColor(im[220:907],cv2.COLOR_BGR2GRAY),(616,344),interpolation=cv2.INTER_AREA)
        n+=1
    cap.release();assert n==N and set(gray)==needed
    out=[list(r) for r in orig];props={};overlap=[];blocked=[]
    cfg=dict(winSize=(21,21),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,25,.02))
    for f,row in A.items():
        for j,p in zip(JS,row):
            if p is None or (j!=8 and arm_uncertain(f)):continue
            xy=[round(p[0]*W/616,1),round(p[1]*H/344,1)];old=orig[f][j]
            if old is not None:
                err=round(math.dist(old['xy'],xy),2);overlap.append([f,j,err])
                if err>25:blocked.append([f,j]);continue
            else:out[f][j]={'xy':xy,'kind':'1c4_manual_approximate','anchor_frames':[f]}
            for d in (-1,1):
                pt=np.array(p,np.float32).reshape(1,1,2);start=pt.copy()
                for k in range(1,R+1):
                    g=f+d*k
                    if g not in gray or shot(g)!=shot(f) or (j!=8 and arm_uncertain(g)) or (g in A and A[g][JS.index(j)] is None):break
                    q,s,e=cv2.calcOpticalFlowPyrLK(gray[g-d],gray[g],pt,None,**cfg)
                    if q is None or not s.item() or e.item()>14:break
                    back,s2,_=cv2.calcOpticalFlowPyrLK(gray[g],gray[g-d],q,None,**cfg)
                    if back is None or not s2.item() or np.linalg.norm(back-pt)>1 or np.linalg.norm(q-pt)>15 or np.linalg.norm(q-start)>48:break
                    z=q.ravel()*np.array([W/616,H/344]);
                    if not(0<=z[0]<W and 0<=z[1]<H):break
                    if orig[g][j] is not None and math.dist(orig[g][j]['xy'],z)>25:break
                    props.setdefault((g,j),[]).append((f,z));pt=q
    conflicts=0
    for (g,j),ps in props.items():
        if out[g][j] is not None or g in A:continue
        if len(ps)>1 and max(np.linalg.norm(x-y) for _,x in ps for _,y in ps)>14:conflicts+=1;continue
        z=np.mean([p for _,p in ps],axis=0);out[g][j]={'xy':[round(float(x),1) for x in z],'kind':'1c4_cycle_checked_feature','anchor_frames':[f for f,_ in ps]}
    removed=0
    for g in range(1,N):
        if g==CUT:continue
        for j in JS:
            p,q=out[g-1][j],out[g][j]
            if p is None or q is None or math.dist(p['xy'],q['xy'])<=48:continue
            for k in (g-1,g):
                if orig[k][j] is None and out[k][j] is not None:out[k][j]=None;removed+=1
    flags=[]
    for g,row in enumerate(out):
        for j,p in enumerate(row):
            if orig[g][j] is not None:assert p==orig[g][j]
            if p is None:continue
            assert 0<=p['xy'][0]<W and 0<=p['xy'][1]<H and all(shot(f)==shot(g) for f in p['anchor_frames'])
            if p['kind'].startswith('1c4'):
                assert j in JS and all(abs(f-g)<=R for f in p['anchor_frames'])
                assert j==8 or not arm_uncertain(g)
            if j in (6,7) and arm_uncertain(g):flags.append([g,j])
    for g,row in A.items():
        for j,p in zip(JS,row):
            if p is None and orig[g][j] is None:assert out[g][j] is None
    return {'status':'partial_1c4_screen_space_evidence','source_sha256':SOURCE,'baseline_sha256':BASE,'frame_count':N,'fps':30,'cut_frame':CUT,'primary':'M3','joint_order':b['joint_order'],'baseline':stats(orig),'after':stats(out),'manual_review_frames':sorted(A),'overlap_errors':overlap,'blocked_disagreements':blocked,'conflicts':conflicts,'removed':removed,'longest_missing_before':{str(j):longest(orig,j) for j in JS},'longest_missing_after':{str(j):longest(out,j) for j in JS},'added_manual':sum(p is not None and p['kind']=='1c4_manual_approximate' for row in out for p in row),'added_flow':sum(p is not None and p['kind']=='1c4_cycle_checked_feature' for row in out for p in row),'ambiguous_arm_regions':AMB,'existing_wrist_candidates_flagged':flags,'M3':out,'limitations':[' Visual estimates, pelvis proxy, not independently calibrated anatomical landmarks','Screen-side wrist chain only; no automatic anatomical relabeling','Original flags are not deletions; no donor substitution','No dense pose model, 3D motion or browser verification']}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--baseline',required=True);p.add_argument('--output',required=True);a=p.parse_args();cv2.setNumThreads(2);r=run(a.source,a.baseline);Path(a.output).write_text(json.dumps(r,separators=(',',':')),encoding='utf-8');print(json.dumps({k:v for k,v in r.items() if k not in ('M3','existing_wrist_candidates_flagged')}));print('flagged old wrist candidates:',len(r['existing_wrist_candidates_flagged']))
