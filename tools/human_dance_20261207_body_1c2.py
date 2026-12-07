"""1C-2: add sparse M3 screen-space feature evidence; preserve all 1C coordinates."""
import argparse, hashlib, json, math
from pathlib import Path
import cv2
import numpy as np
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
N,W,H,CUT,R=1236,1232,687,350,12
# Approximate positions in 587x328 review tiles, same joint order as 1C.
# Null denotes occlusion/ambiguity; these are not anatomical left/right labels.
A={
45:[(332,87),(332,107),(310,114),(354,114),(282,144),(376,145),(306,156),(352,157),(331,182),(307,229),(349,228),(290,291),(371,287)],
135:[(338,87),(336,110),(311,119),(356,116),(284,145),(378,146),(306,158),(352,157),(332,183),(313,228),(351,228),(289,288),(372,288)],
225:[(321,95),(322,111),(307,116),(341,119),None,(335,148),(365,115),(321,121),(326,174),(313,228),(347,231),(288,285),(373,285)],
310:[(322,83),(322,104),(298,114),(343,113),(270,146),(368,146),(298,154),(343,156),(323,177),(301,228),(346,229),(281,286),(369,286)],
385:[(143,85),(137,107),(121,116),(150,119),(113,148),None,(117,176),None,(137,175),(118,224),(171,218),(94,286),(165,278)],
450:[(145,82),(143,104),(119,110),(165,111),(92,134),(176,110),(118,156),(145,109),(143,174),(134,220),(154,230),(131,289),None],
480:[(146,68),(146,89),(122,96),(169,98),(96,121),(194,67),(96,151),(224,40),(144,159),(136,210),(158,211),(132,263),(154,266)],
510:[(155,75),(155,96),(130,104),(176,102),(117,144),(205,80),(153,128),(228,48),(155,174),(142,229),(164,217),None,(160,279)],
570:[(145,84),(145,104),(124,112),(166,110),(127,142),(179,146),(145,104),(196,128),(145,174),(125,225),(157,224),(100,285),(181,289)],
600:[(145,82),(145,101),(133,108),(163,111),None,(167,149),(119,177),(164,178),(147,174),(138,220),(159,218),(145,285),(184,253)],
630:[(139,86),(138,105),(117,115),(159,114),(121,149),(155,150),(132,117),(156,116),(139,175),(115,223),(140,232),(97,290),(164,288)],
690:[(130,83),(132,105),(111,115),(150,116),(109,145),(152,145),(134,136),(130,121),(130,174),(107,224),(146,226),(87,289),(166,288)],
720:[(131,86),(132,108),(111,116),(154,117),(112,145),(175,146),(128,110),(151,162),(130,181),(106,233),(147,232),(89,291),(170,290)],
750:[(128,75),(128,97),(106,108),(149,107),(108,140),(172,143),(126,94),(150,153),(130,178),(111,220),(150,221),(93,288),(170,288)],
810:[None,None,None,None,None,None,None,None,(88,176),(75,228),(96,230),(72,286),(93,287)],
840:[None,None,None,None,None,None,None,None,(91,184),(84,228),(104,232),(84,284),(111,287)],
870:[(96,99),(94,118),(78,123),(115,123),(66,93),(124,95),None,None,(95,180),(80,221),(106,224),None,(116,286)],
930:[(100,109),(99,127),None,None,None,None,None,None,None,(86,231),(103,231),(76,291),(99,290)],
960:[(104,87),(105,105),(89,116),(121,115),(88,151),(145,99),(103,117),(126,69),(105,174),(115,214),(94,225),(75,246),(86,286)],
990:[(162,86),(163,106),(141,116),(180,114),(145,145),(211,112),(162,125),(197,78),(163,174),(148,226),(174,229),(149,291),(180,284)],
1050:[(181,80),(182,101),(165,109),(200,108),(172,143),(208,142),(164,108),(180,134),(182,179),(175,220),(196,222),(168,286),(193,286)],
1080:[(180,86),(180,105),(162,115),(196,116),(164,145),(207,145),(160,111),(180,141),(182,181),(177,224),(194,226),(173,286),(192,287)],
1110:[None,None,None,None,None,None,None,None,(179,186),(169,230),(187,231),(158,289),(183,291)],
1170:[(190,82),(190,103),(168,111),(208,111),(139,140),(214,68),(169,156),(211,35),(190,177),(183,224),(200,225),(180,285),(198,285)],
1230:[(139,94),(135,109),(111,115),(153,119),(72,116),(158,155),(85,81),(166,196),(130,177),(127,223),(149,218),(128,286),(145,271)]}
def shot(f):return int(f>=CUT)
def run(source,baseline):
    with open(source,'rb') as fp:
        if hashlib.file_digest(fp,'sha256').hexdigest()!=SOURCE:raise ValueError('source mismatch')
    b=json.loads(Path(baseline).read_text());assert b['source_sha256']==SOURCE and b['frame_count']==N and b['cut_frame']==CUT and b['primary']=='M3'
    orig=b['M3'];assert len(orig)==N and all(len(row)==13 for row in orig)
    a={f:[None if p is None else [round(p[0]*W/587,1),round(p[1]*H/328,1)] for p in row] for f,row in A.items()}
    need={g for f in a for g in range(max(0,f-R),min(N,f+R+1)) if shot(g)==shot(f)}
    cap=cv2.VideoCapture(str(source));gray={};n=0
    while True:
        ok,im=cap.read()
        if not ok:break
        assert im.shape[:2]==(1372,W)
        if n in need:gray[n]=cv2.resize(cv2.cvtColor(im[220:907],cv2.COLOR_BGR2GRAY),(616,344),interpolation=cv2.INTER_AREA)
        n+=1
    cap.release();assert n==N and set(gray)==need
    track=[list(row) for row in orig];props={};reject=0
    cfg=dict(winSize=(21,21),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,25,.02))
    for f,row in a.items():
        for j,p in enumerate(row):
            if p is None:continue
            if track[f][j] is None:track[f][j]={'xy':p,'kind':'1c2_manual_approximate','anchor_frames':[f]}
            elif math.dist(track[f][j]['xy'],p)>30:reject+=1;continue
            for d in (-1,1):
                pt=np.asarray(p,np.float32).reshape(1,1,2)*.5;start=pt.copy()
                for k in range(1,R+1):
                    g=f+d*k
                    if g not in gray or shot(g)!=shot(f) or (g in a and a[g][j] is None):break
                    q,s,e=cv2.calcOpticalFlowPyrLK(gray[g-d],gray[g],pt,None,**cfg)
                    if q is None or not s.item() or e.item()>18:break
                    back,s2,_=cv2.calcOpticalFlowPyrLK(gray[g],gray[g-d],q,None,**cfg)
                    if back is None or not s2.item() or np.linalg.norm(back-pt)>1.2 or np.linalg.norm(q-pt)>20 or np.linalg.norm(q-start)>80:break
                    xy=q.ravel()*2
                    if not (0<=xy[0]<W and 0<=xy[1]<H):break
                    if orig[g][j] is not None and math.dist(orig[g][j]['xy'],xy)>25:break
                    props.setdefault((g,j),[]).append((f,xy.copy()));pt=q
    conflicts=0
    for (g,j),ps in props.items():
        if track[g][j] is not None or g in a:continue
        if len(ps)>1 and max(np.linalg.norm(x-y) for _,x in ps for _,y in ps)>16:conflicts+=1;continue
        xy=np.average([p for _,p in ps],axis=0,weights=[1/(1+abs(g-f)) for f,_ in ps])
        track[g][j]={'xy':[round(float(v),1) for v in xy],'kind':'1c2_cycle_checked_feature','anchor_frames':[f for f,_ in ps]}
    removed=0;flags=[]
    for g in range(1,N):
        if g==CUT:continue
        for j in range(13):
            p,q=track[g-1][j],track[g][j]
            if p is None or q is None or math.dist(p['xy'],q['xy'])<=48:continue
            flags.append([g,j])
            for k,v in ((g-1,p),(g,q)):
                if orig[k][j] is None and v['kind']=='1c2_cycle_checked_feature' and track[k][j] is not None:track[k][j]=None;removed+=1
    def metrics(rows):
        return {'points':sum(p is not None for row in rows for p in row),'frames_any':sum(any(p is not None for p in row) for row in rows),'frames_complete':sum(all(p is not None for p in row) for row in rows),'per_joint':[sum(row[j] is not None for row in rows) for j in range(13)],'adjacent_pairs':sum(rows[g-1][j] is not None and rows[g][j] is not None for g in range(1,N) if g!=CUT for j in range(13)),'large_jumps':sum(rows[g-1][j] is not None and rows[g][j] is not None and math.dist(rows[g-1][j]['xy'],rows[g][j]['xy'])>48 for g in range(1,N) if g!=CUT for j in range(13))}
    for g,row in enumerate(track):
        for j,p in enumerate(row):
            if orig[g][j] is not None:assert p==orig[g][j]
            if p is not None:
                assert 0<=p['xy'][0]<W and 0<=p['xy'][1]<H
                assert all(shot(f)==shot(g) for f in p['anchor_frames'])
                if p['kind'].startswith('1c2'):assert all(abs(f-g)<=R for f in p['anchor_frames'])
    for f,row in a.items():
        for j,p in enumerate(row):
            if p is None and orig[f][j] is None:assert track[f][j] is None
    return {'status':'partial_1c2_feature_candidates_not_anatomical_pose','source_sha256':SOURCE,'fps':30,'frame_count':N,'cut_frame':CUT,'primary':'M3','joint_order':b['joint_order'],'manual_frames_added':sorted(a),'baseline':metrics(orig),'after':metrics(track),'added_manual':sum(p is not None and p['kind']=='1c2_manual_approximate' for row in track for p in row),'added_flow':sum(p is not None and p['kind']=='1c2_cycle_checked_feature' for row in track for p in row),'conflicts':conflicts,'anchor_disagreements':reject,'removed':removed,'flagged_before_prune':len(flags),'M3':track,'other_members':'Prior M1/M2/M4 files unchanged, not re-extracted','limitations':['manual approximate screen-space labels; identity provisional','single-anchor cycle check is not independent validation','pelvis proxy, no true depth or finger angles','no gap filling, no cross-shot motion, no gameplay or audio sync']}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--baseline',required=True);p.add_argument('--output',required=True);a=p.parse_args();cv2.setNumThreads(2);r=run(a.source,a.baseline);Path(a.output).write_text(json.dumps(r,separators=(',',':')),encoding='utf-8');print(json.dumps({k:v for k,v in r.items() if k!='M3'},ensure_ascii=False))
