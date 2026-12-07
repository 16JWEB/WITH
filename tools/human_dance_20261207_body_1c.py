"""Stage 1C: sparse M3 body evidence, not dense anatomical pose or playable motion."""
import argparse, hashlib, json, math
from pathlib import Path
import cv2
import numpy as np
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
N,W,H,CUT,R=1236,1232,687,350,12
JOINTS=('head','neck','screenLeftShoulder','screenRightShoulder','screenLeftElbow','screenRightElbow','screenLeftWrist','screenRightWrist','pelvis','screenLeftKnee','screenRightKnee','screenLeftAnkle','screenRightAnkle')
# Manual approximate positions on 220x344 review tiles: (crop x0, points).
# Only screen coordinates; skirt conceals pelvis, smoke may conceal ankles.
TILES={
180:(489,[(105,90),(104,117),(79,127),(129,128),(53,151),(152,151),(77,161),(131,158),(105,183),(72,237),(134,239),(59,295),(146,300)]),
270:(495,[(108,95),(107,120),(83,125),(129,128),None,None,None,None,(104,188),(75,238),(126,239),(57,307),(141,301)]),
349:(456,[(109,82),(108,112),(80,116),(134,119),(57,145),(165,149),(82,158),(133,157),(111,180),(79,235),(147,235),(65,296),(157,298)]),
350:(94,[(109,80),(108,107),(81,115),(132,114),(57,138),(154,137),(82,155),(128,155),(108,178),(80,222),(135,222),(64,292),(159,296)]),
420:(87,[(110,68),(109,94),(82,100),(133,99),(54,128),None,(85,150),None,(109,177),(96,224),(122,221),(89,301),(135,275)]),
540:(99,[(99,75),(99,100),(76,109),(125,110),(91,137),(144,139),(97,95),(124,155),(99,177),(81,226),(126,224),(66,298),(141,302)]),
660:(43,[(108,84),(114,109),(91,116),(138,118),None,(124,135),None,(106,107),(116,182),(79,209),(138,230),(57,265),(153,303)]),
780:(37,[(110,88),(110,114),(86,120),(134,122),(80,147),(157,147),(100,114),None,(110,186),(89,232),(144,239),(74,300),(163,303)]),
900:(0,[(107,88),(107,112),(82,119),(129,119),(58,108),(154,115),(77,83),(140,88),(108,181),(87,231),(111,228),(83,307),(109,306)]),
1020:(147,[(113,117),(114,140),(90,148),(139,148),(100,174),(151,177),(110,140),(140,173),(115,207),(105,235),(132,235),(99,309),(128,310)]),
1140:(175,[(109,92),(108,117),(84,122),(132,122),(53,155),(137,62),(84,168),(139,30),(107,194),(89,236),(119,236),(87,309),(119,309)]),
1200:(190,[(89,94),(89,120),(65,127),(116,128),(54,171),(123,169),(47,194),(126,199),(90,195),(66,244),(102,243),(53,319),(103,320)])}
SEEDS={0:[[696,139],[695,192],[642,206],[747,206],[602,264],[787,261],[646,284],[747,283],[694,340],[640,432],[748,431],[607,566],[785,565]],90:[[713,182],[690,220],[635,242],[747,244],[590,299],[785,297],[642,322],[745,319],[690,380],[642,470],[750,470],[606,602],[785,603]]}
def anchors():
    return {**SEEDS,**{f:[None if p is None else [x0+2*p[0],round(p[1]*H/344,1)] for p in pts] for f,(x0,pts) in TILES.items()}}
def shot(f):return int(f>=CUT)
def walk(gray,f,p,d):
    out={}; pt=np.asarray(p,np.float32).reshape(1,1,2)*.5
    cfg=dict(winSize=(21,21),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,25,.02))
    origin=pt.copy()
    for n in range(1,R+1):
        g=f+d*n; prev=g-d
        if g not in gray or shot(g)!=shot(f):break
        q,s,e=cv2.calcOpticalFlowPyrLK(gray[prev],gray[g],pt,None,**cfg)
        if q is None or not s.item() or e.item()>20:break
        back,s2,_=cv2.calcOpticalFlowPyrLK(gray[g],gray[prev],q,None,**cfg)
        if back is None or not s2.item() or np.linalg.norm(back-pt)>1.5 or np.linalg.norm(q-pt)>24:break
        if np.linalg.norm(q-origin)>90:break
        xy=q.ravel()*2
        if not (0<=xy[0]<W and 0<=xy[1]<H):break
        out[g]=xy.copy();pt=q
    return out

def run(source):
    with open(source,'rb') as fp:
        if hashlib.file_digest(fp,'sha256').hexdigest()!=SOURCE:raise ValueError('wrong video')
    a=anchors(); need={g for f in a for g in range(max(0,f-R),min(N,f+R+1)) if shot(g)==shot(f)}
    cap=cv2.VideoCapture(str(source)); gray={}; n=0
    while True:
        ok,im=cap.read()
        if not ok:break
        if im.shape[:2]!=(1372,W):raise ValueError('shape mismatch')
        if n in need:gray[n]=cv2.resize(cv2.cvtColor(im[220:907],cv2.COLOR_BGR2GRAY),(616,344),interpolation=cv2.INTER_AREA)
        n+=1
    cap.release()
    assert n==N and set(gray)==need
    track=[[None]*len(JOINTS) for _ in range(N)]; proposals={}
    for f,pts in a.items():
        assert len(pts)==len(JOINTS)
        for j,p in enumerate(pts):
            if p is None:continue
            track[f][j]={'xy':p,'kind':'manual_approximate','anchor_frames':[f]}
            for d in (-1,1):
                for g,xy in walk(gray,f,p,d).items():
                    proposals.setdefault((g,j),[]).append((f,xy))
    conflicts=0
    for (g,j),ps in proposals.items():
        if g in a:continue # do not overwrite known or occluded manual slots
        if len(ps)>1 and max(np.linalg.norm(x-y) for _,x in ps for _,y in ps)>18:
            conflicts+=1;continue
        weights=[1/(1+abs(g-f)) for f,_ in ps]; xy=np.average([p for _,p in ps],axis=0,weights=weights)
        track[g][j]={'xy':[round(float(v),1) for v in xy],'kind':'multi_anchor_flow_candidate' if len(ps)>1 else 'single_anchor_cycle_checked_candidate','anchor_frames':[f for f,_ in ps]}
    # Isolate discontinuities rather than fill or bridge uncertain data.
    removed=0; flagged=[]
    for g in range(1,N):
        if shot(g)!=shot(g-1):continue
        for j in range(len(JOINTS)):
            p,q=track[g-1][j],track[g][j]
            if p is None or q is None or math.dist(p['xy'],q['xy'])<=48:continue
            flagged.append([g,j])
            for k,v in ((g-1,p),(g,q)):
                if v['kind']!='manual_approximate' and track[k][j] is not None:track[k][j]=None;removed+=1
    counts={k:sum(p is not None and p['kind']==k for row in track for p in row) for k in ('manual_approximate','single_anchor_cycle_checked_candidate','multi_anchor_flow_candidate')}
    for g,row in enumerate(track):
        for p in row:
            if p is None:continue
            assert 0<=p['xy'][0]<W and 0<=p['xy'][1]<H
            assert all(shot(f)==shot(g) and abs(f-g)<=R for f in p['anchor_frames'])
    for f,pts in a.items():
        assert all((track[f][j] is None if p is None else track[f][j]['xy']==p) for j,p in enumerate(pts))
    counts.update(missing=N*len(JOINTS)-sum(counts.values()),frames_with_any=sum(any(p is not None for p in row) for row in track),complete_frames=sum(all(p is not None for p in row) for row in track),conflicts=conflicts,discontinuous_candidates_removed=removed,flagged_adjacent_pairs=len(flagged))
    return {'status':'partial_m3_2d_evidence_not_dense_pose','source_sha256':SOURCE,'fps':30,'frame_count':N,'cut_frame':CUT,'primary':'M3','joint_order':JOINTS,'coordinate_convention':'crop local pixels mirrored; approximate manual and feature flow, not anatomical truth','manual_frames':sorted(a),'counts':counts,'flagged_pairs':flagged,'M3':track,'other_members':'M1 M2 M4 original independent files unchanged; no cloned motion or donor substitution','limitations':['no pose model','occluded joints not reconstructed','no 3D, fingers, root motion across cut, audio synchronization or game playback']}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--output',required=True);args=p.parse_args();cv2.setNumThreads(2);r=run(args.source);Path(args.output).write_text(json.dumps(r,separators=(',',':')),encoding='utf-8');print(json.dumps(r['counts']))
