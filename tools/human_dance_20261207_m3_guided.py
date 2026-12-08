"""Manual-guided whole-pose re-inference; no automatic promotion."""
import argparse, hashlib, json
from pathlib import Path
import cv2, numpy as np
from rtmlib import RTMPose
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
MODEL='94ca58fa2d6c4530b6957ac9548084ebc2fa27ed71e4e01f0b73844306ed01a6'
REFS='f9781646a7e95897a6c1473c7279cbf14ba373e375929235f90b1aa7ea939862'
CHAINS=((5,7,9,13),(6,8,10,14))
def sha(p):
    with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(source,model,manual,output):
    if (sha(source),sha(model),sha(manual))!=(SOURCE,MODEL,REFS):raise ValueError('input hash mismatch')
    refs=json.loads(Path(manual).read_text())['frames'];cv2.setNumThreads(1)
    pose=RTMPose(onnx_model=str(model),model_input_size=(192,256),backend='onnxruntime',device='cpu')
    cap=cv2.VideoCapture(str(source));rows=[];calls=0
    for r in refs:
        f=r['frame'];cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,im=cap.read()
        if not ok or im.shape[:2]!=(1372,1232):raise ValueError('decode mismatch')
        q=[r[s][n] for s in ('screen_left','screen_right') for n in ('shoulder','elbow','wrist','knee')]
        xy=np.array([v['xy'] for v in q]);tol=np.array([v['tolerance_px'] for v in q]);cx=float(xy[[0,4],0].mean());width=float(np.max(abs(xy[:,0]-cx)))
        boxes=[[int(cx-width-pad),350,int(cx+width+pad),bottom] for pad,bottom in ((12,870),(28,890),(48,907),(12,795),(28,815),(48,845))]
        lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB);lab[:,:,0]=cv2.createCLAHE(clipLimit=2.,tileGridSize=(8,8)).apply(lab[:,:,0]);enh=cv2.cvtColor(lab,cv2.COLOR_LAB2BGR)
        candidates=[]
        for variant,img in enumerate((im,enh)):
            p,s=pose(img,bboxes=boxes);calls+=len(boxes)
            if p.shape!=(6,133,2):raise ValueError('model shape')
            for i,(pp,ss) in enumerate(zip(p,s)):
                good=np.isfinite(pp).all(axis=1)&np.isfinite(ss)&(ss>=.5)&(pp[:,0]>=0)&(pp[:,0]<1232)&(pp[:,1]>=0)&(pp[:,1]<1372)
                face=pp[:5][good[:5]]
                if len(face)<2 or np.linalg.norm(face.mean(axis=0)-[720,402])>65:continue
                for flip in (False,True):
                    ids=sum(CHAINS[::-1] if flip else CHAINS,());dist=np.linalg.norm(pp[list(ids)]-xy,axis=1);valid=good[list(ids)]
                    hits=valid&(dist<=tol);loss=float(np.sum(np.where(valid,np.minimum(dist/tol,5),5)))
                    candidates.append({'variant':variant,'crop':i,'flip':flip,'hits':int(hits.sum()),'loss':loss,'points':[{'xy':pp[j].tolist(),'score':float(ss[j]),'delta_px':float(dist[k]),'within':bool(hits[k])} if valid[k] else None for k,j in enumerate(ids)]})
        candidates.sort(key=lambda c:(-c['hits'],c['loss']));best=candidates[0] if candidates else None
        supported=[]
        if best:
            for j,v in enumerate(best['points']):
                supported.append(bool(v and v['within'] and any(c['crop']!=best['crop'] and c['flip']==best['flip'] and c['points'][j] and c['points'][j]['within'] and np.linalg.norm(np.array(c['points'][j]['xy'])-v['xy'])<=12 for c in candidates)))
        rows.append({'frame':f,'best':best,'supported':supported,'candidate_count':len(candidates),'approved':False})
        print(f,best['hits'] if best else 0,sum(supported),flush=True)
    cap.release()
    if sha(source)!=SOURCE:raise ValueError('source changed')
    result={'status':'diagnostic_only','source_sha256':SOURCE,'model_sha256':MODEL,'manual_sha256':REFS,'inferences':calls,'rows':rows,'within_tolerance':sum(r['best']['hits'] if r['best'] else 0 for r in rows),'crop_supported':sum(sum(r['supported']) for r in rows),'approved_frames':0}
    with Path(output).open('x') as f:json.dump(result,f,allow_nan=False,indent=2)
    print({k:v for k,v in result.items() if k!='rows'},flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();[p.add_argument('--'+k,required=True) for k in ('source','model','manual','output')];a=p.parse_args();run(a.source,a.model,a.manual,a.output)
