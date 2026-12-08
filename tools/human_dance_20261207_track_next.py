"""Continue source window 120–179; candidate tracking only, no identity ground truth."""
import argparse, hashlib, json, itertools
from pathlib import Path
import cv2,numpy as np
from rtmlib import RTMPose
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
MODEL='94ca58fa2d6c4530b6957ac9548084ebc2fa27ed71e4e01f0b73844306ed01a6'
OPENING='c751a630936c6a42889a5572c0041bad33d0ca68295644193fb8a59fe9f5abaf'
IDS=('M1','M2','M3','M4')
def sha(p):
    with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def center(points):
    face=[p['xy'] for p in points[:5] if p is not None]
    return np.mean(face,axis=0) if len(face)>=2 else None
def run(source,model,opening,output,end):
    if (sha(source),sha(model),sha(opening))!=(SOURCE,MODEL,OPENING):raise ValueError('hash mismatch')
    seed=[json.loads(s) for s in Path(opening).read_text().splitlines()]
    if [r['frame'] for r in seed]!=list(range(30,120)) or not 120<end<=240:raise ValueError('opening window only')
    states={}
    for k in IDS:
        a,b=[center(r['members'][k]['points']) for r in seed[-2:]]
        if a is None or b is None:raise ValueError('missing initial head')
        states[k]=[b,np.clip(b-a,-12,12),0]
    cv2.setNumThreads(1);pose=RTMPose(onnx_model=str(model),model_input_size=(192,256),backend='onnxruntime',device='cpu')
    cap=cv2.VideoCapture(str(source));cap.set(cv2.CAP_PROP_POS_FRAMES,120)
    stats={k:dict(accepted=0,withheld=0,body=0,hands=0,feet=0,max_head_step_px=0.) for k in IDS};calls=0
    with Path(output).open('x',encoding='utf8') as out:
        for f in range(120,end):
            ok,im=cap.read()
            if not ok or im.shape[:2]!=(1372,1232):raise ValueError('decode failed')
            preds={k:h+v*(miss+1) for k,(h,v,miss) in states.items() if miss<4};proposals={};stage=im[220:907]
            for k,(x,y) in preds.items():
                boxes=[[max(0,x-w),max(0,y-330),min(1232,x+w),670] for w in (120,165)]
                p,s=pose(stage,bboxes=boxes);calls+=2
                if p.shape!=(2,133,2):raise ValueError('pose shape')
                valid=np.isfinite(p).all(axis=2)&np.isfinite(s)&(s>=.5)&(p[:,:,0]>=0)&(p[:,:,0]<1232)&(p[:,:,1]>=0)&(p[:,:,1]<687)
                delta=np.linalg.norm(p[0]-p[1],axis=1);agree=valid.all(axis=0)&(delta<=np.array([25]*17+[15]*116))
                pts=[{'xy':[float(v[0]),float(v[1]+220)],'confidence_min':float(min(s[:,j])),'crop_delta_px':float(delta[j])} if agree[j] else None for j,v in enumerate(p.mean(axis=0))]
                h=center(pts)
                if h is None or sum(v is not None for v in pts[5:13])<4:continue
                d=float(np.linalg.norm(h-preds[k]));other=min((float(np.linalg.norm(h-v)) for j,v in preds.items() if j!=k),default=float('inf'))
                if d<=48 and other-d>=25:proposals[k]=(h,pts)
            conflict={j for a,b in itertools.combinations(proposals,2) if np.linalg.norm(proposals[a][0]-proposals[b][0])<65 for j in (a,b)}
            row={'frame':f,'source_seconds':f/30,'members':{}}
            for k,(h0,v,miss) in states.items():
                c=stats[k]
                if k in proposals and k not in conflict:
                    h,pts=proposals[k];step=(h-h0)/(miss+1);states[k]=[h,np.clip(.5*v+.5*step,-12,12),0]
                    c['accepted']+=1;c['body']+=sum(x is not None for x in pts[:17]);c['feet']+=sum(x is not None for x in pts[17:23]);c['hands']+=sum(x is not None for x in pts[91:]);c['max_head_step_px']=max(c['max_head_step_px'],float(np.linalg.norm(step)))
                    row['members'][k]={'identity_status':'temporal_candidate_unverified','points':pts}
                else:
                    states[k]=[h0,v,miss+1];c['withheld']+=1
                    row['members'][k]={'identity_status':'manual_reanchor_required' if miss+1>=4 else 'ambiguous_or_missing','points':[None]*133}
            out.write(json.dumps(row,allow_nan=False,separators=(',',':'))+'\n')
            if f%15==0:print('frame',f,flush=True)
    cap.release()
    if sha(source)!=SOURCE:raise ValueError('source changed')
    print(json.dumps({'status':'diagnostic_only','frame_range':[120,end-1],'inferences':calls,'counts':stats,'output_sha256':sha(output)},indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','model','opening','output'):p.add_argument('--'+k,required=True)
    p.add_argument('--end',type=int,default=180);a=p.parse_args();run(a.source,a.model,a.opening,a.output,a.end)
