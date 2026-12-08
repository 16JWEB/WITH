"""Independent YOLOX-Nano person boxes and conservative shot-local tracking; no identity claims."""
import argparse, json, math, hashlib
from pathlib import Path
import cv2,numpy as np,onnxruntime as ort
from scipy.optimize import linear_sum_assignment
from extract_video import digest,probe

class Detector:
    def __init__(self,path):
        opt=ort.SessionOptions();opt.intra_op_num_threads=2;opt.inter_op_num_threads=1
        self.s=ort.InferenceSession(str(path),sess_options=opt,providers=['CPUExecutionProvider'])
        g=[];st=[]
        for n in (8,16,32):
            x,y=np.meshgrid(np.arange(416//n),np.arange(416//n));g.append(np.stack((x,y),-1).reshape(-1,2));st.append(np.full((x.size,1),n))
        self.grid=np.concatenate(g);self.strides=np.concatenate(st)
    def infer(self,im,region):
        h,w=im.shape[:2];x,y,X,Y=region;crop=im[y:Y,x:X];ch,cw=crop.shape[:2];r=min(416/ch,416/cw)
        inp=np.full((416,416,3),114,np.uint8);a=cv2.resize(crop,(int(cw*r),int(ch*r)));inp[:a.shape[0],:a.shape[1]]=a
        z=self.s.run(None,{self.s.get_inputs()[0].name:inp.transpose(2,0,1)[None].astype(np.float32)})[0][0]
        if z.shape!=(3549,85) or not np.isfinite(z).all():raise ValueError('YOLOX output')
        # Official raw-grid decode and COCO class 0 person score.
        xy=(z[:,:2]+self.grid)*self.strides;wh=np.exp(np.clip(z[:,2:4],-15,15))*self.strides
        scores=z[:,4]*z[:,5];mask=scores>=.20;xy=xy[mask];wh=wh[mask];scores=scores[mask]
        boxes=np.column_stack((xy-wh/2,xy+wh/2))/r+[x,y,x,y];boxes[:,[0,2]]=np.clip(boxes[:,[0,2]],x,X);boxes[:,[1,3]]=np.clip(boxes[:,[1,3]],y,Y)
        dims=boxes[:,2:]-boxes[:,:2];keep=(dims[:,0]>=12)&(dims[:,1]>=40);boxes=boxes[keep];scores=scores[keep];dims=dims[keep]
        idx=cv2.dnn.NMSBoxes(np.column_stack((boxes[:,:2],dims)).tolist(),scores.tolist(),.20,.45)
        return [(boxes[i],float(scores[i])) for i in np.asarray(idx).reshape(-1)]

def iou(a,b):
    s=np.maximum(0,np.minimum(a[2:],b[2:])-np.maximum(a[:2],b[:2]));n=float(np.prod(s));return n/max(1,float(np.prod(a[2:]-a[:2])+np.prod(b[2:]-b[:2])-n))
def center(b):return (b[:2]+b[2:])/2
def size(b):return max(1,float(b[3]-b[1]))

def descriptor(frame,b):
    # Torso clothing only; no biometric identity matching.
    x,y,X,Y=b;w=X-x;h=Y-y;patch=frame[int(y+.26*h):int(y+.53*h),int(x+.25*w):int(X-.25*w)]
    if patch.size<100:return None
    hsv=cv2.cvtColor(patch,cv2.COLOR_BGR2HSV);v=cv2.calcHist([hsv],[0,1,2],None,[8,4,4],[0,180,0,256,0,256]);return cv2.normalize(v,None,alpha=1,norm_type=cv2.NORM_L1)

def match(cost,limit,margin):
    if not cost.size:return []
    viable=np.isfinite(cost)&(cost<=limit);out=[]
    for i,j in zip(*linear_sum_assignment(np.where(viable,cost,1e6))):
        if not viable[i,j]:continue
        row=cost[i,np.arange(cost.shape[1])!=j];col=cost[np.arange(cost.shape[0])!=i,j]
        if (len(row) and np.min(row)-cost[i,j]<margin) or (len(col) and np.min(col)-cost[i,j]<margin):continue
        out.append((i,j))
    return out

class Tracker:
    def __init__(self):self.active={};self.shot=None;self.serial=0
    def step(self,frame,shot,t,boxes):
        if shot!=self.shot:self.active={};self.shot=shot
        self.active={k:v for k,v in self.active.items() if t-v['t']<=.20};keys=list(self.active);hist=[descriptor(frame,b) for b,s in boxes];cost=np.full((len(keys),len(boxes)),np.inf)
        for i,k in enumerate(keys):
            v=self.active[k];dt=t-v['t'];pred=v['box']+np.tile(v['vel']*dt,2)
            for j,(b,s) in enumerate(boxes):
                ratio=size(b)/size(v['box']);d=np.linalg.norm(center(b)-center(pred))/max(size(b),size(pred));ov=iou(b,pred)
                if not .60<=ratio<=1.65 or d>.25 or (ov<.12 and d>.12):continue
                appearance=cv2.compareHist(v['hist'],hist[j],cv2.HISTCMP_BHATTACHARYYA) if v['hist'] is not None and hist[j] is not None else .4
                if appearance>.65:continue
                cost[i,j]=.55*(1-ov)+d+.35*appearance
        assigned={j:keys[i] for i,j in match(cost,.80,.07)};out=[]
        for j,(b,s) in enumerate(boxes):
            k=assigned.get(j);status='continued'
            if k is None:
                if cost.size and np.any(cost[:,j]<=.80):out.append({'box':b.tolist(),'score':s,'detector_track_id':None,'status':'ambiguous'});continue
                if s<.35:out.append({'box':b.tolist(),'score':s,'detector_track_id':None,'status':'low_score'});continue
                self.serial+=1;k=f'Y{shot:03d}-{self.serial:04d}';status='new'
            old=self.active.get(k);vel=np.zeros(2) if old is None or t<=old['t'] else .6*old['vel']+.4*(center(b)-center(old['box']))/(t-old['t'])
            self.active[k]={'box':b,'t':t,'vel':vel,'hist':hist[j]};out.append({'box':b.tolist(),'score':s,'detector_track_id':k,'status':status})
        return out

def lane_matches(poses,boxes,w,h):
    # Match independently detected boxes to original torso anchors, not lane order.
    cost=np.full((len(poses),len(boxes)),np.inf)
    for i,p in enumerate(poses):
        q=p['normalized'];inds=(11,12,23,24)
        if any(q[k] is None or min(q[k].get('visibility') or 0,q[k].get('presence') or 0)<.5 for k in inds):continue
        a=np.array([q[k]['xyz'][:2] for k in inds])*[w,h];c=a.mean(0)
        for j,z in enumerate(boxes):
            if not z['detector_track_id']:continue
            b=np.array(z['box']);bw,bh=b[2:]-b[:2];inner=(a>=b[:2]-[.1*bw,.05*bh])&(a<=b[2:]+[.1*bw,.05*bh])
            if inner.all(1).sum()<3:continue
            dist=abs(c[0]-center(b)[0])/max(bw,1)
            if dist>.45 or not b[1]+.15*bh<=c[1]<=b[1]+.80*bh:continue
            cost[i,j]=dist+.2*abs((c[1]-b[1])/bh-.40)
    return [{'track_id':poses[i]['track_id'],'detector_track_id':boxes[j]['detector_track_id'],'cost':float(cost[i,j])} for i,j in match(cost,.50,.09)]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','v3','v5','model','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--model-sha256',required=True);a=p.parse_args()
    if a.output.exists():raise FileExistsError(a.output)
    m=json.loads((a.v5/'pipeline-report.json').read_text());m3=json.loads((a.v3/'pipeline-report.json').read_text())
    if digest(a.source)!=m['source_sha256'] or digest(a.source)!=m3['source_sha256'] or digest(a.model)!=a.model_sha256:raise ValueError('source/model hash')
    if digest(a.v3/'roi-observations.jsonl')!=m3['files_sha256']['roi-observations.jsonl'] or digest(a.v5/'preview.jsonl')!=m['files_sha256']['preview.jsonl']:raise ValueError('baseline hash')
    meta,ts=probe(a.source);w,h=int(meta['width']),int(meta['height']);base=[json.loads(s) for s in (a.v5/'preview.jsonl').open()];raw={r['frame']:r for r in map(json.loads,(a.v3/'roi-observations.jsonl').open())}
    if len(base)!=len(ts) or any(r['frame']!=i or abs(r['source_pts_seconds']-ts[i])>1e-5 for i,r in enumerate(base)):raise ValueError('source time')
    if any(any(r[k]!=base[i][k] for k in ('shot_id','relative_seconds','source_pts_seconds')) for i,r in raw.items()):raise ValueError('raw time')
    cv2.setNumThreads(1);det=Detector(a.model);tracker=Tracker();cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0);rows=[]
    try:
        for i in range(len(ts)):
            ok,f=cap.read()
            if not ok or f.shape[:2]!=(h,w):raise ValueError('decode')
            if i not in raw:continue
            r=raw[i];boxes=tracker.step(f,r['shot_id'],r['relative_seconds'],det.infer(f,(0,round(.22*h),w,round(.85*h))))
            links=lane_matches(r['poses'],boxes,w,h)
            rows.append({'frame':i,'source_pts_seconds':r['source_pts_seconds'],'shot_id':r['shot_id'],'detections':boxes,'lane_links':links})
        if cap.read()[0]:raise ValueError('extra decoded frame')
    finally:cap.release()
    if digest(a.source)!=m['source_sha256']:raise ValueError('source changed')
    a.output.parent.mkdir(parents=True,exist_ok=True);temp=a.output.with_suffix('.tmp')
    with temp.open('x') as f:
        for r in rows:f.write(json.dumps(r,separators=(',',':'),allow_nan=False)+'\n')
    temp.rename(a.output);print('PASS frames',len(rows),'detections',sum(len(r['detections']) for r in rows),'links',sum(len(r['lane_links']) for r in rows))
if __name__=='__main__':main()
