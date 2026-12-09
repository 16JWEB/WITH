"""Track visible reference landmarks. Requires local video; never uploads it.
Seek indexes are not source-motion frames. Save actual decoder timestamps.
Optical flow is a candidate, not independent anatomical verification."""
import cv2, numpy as np, json, hashlib, sys
from pathlib import Path
ANCHORS={318:{'wrist':[930,823],'index_mcp':[962,779],'index_pip':[974,767],'index_dip':[983,759],'index_tip':[988,752]},1080:{'wrist':[420,1141],'index_mcp':[377,1112],'index_pip':[368,1090],'index_dip':[363,1075],'index_tip':[362,1063],'thumb_mcp':[365,1127],'thumb_ip':[350,1123],'thumb_tip':[337,1118]}}
SHA='950e297035091491badb669f0fc08777411583ce2639f8c933e1d596e0af1ea9'
def run(video):
 with open(video,'rb') as f:
  assert hashlib.file_digest(f,'sha256').hexdigest()==SHA
 c=cv2.VideoCapture(str(video));out=[]
 for anchor,points in ANCHORS.items():
  names=list(points); p=np.array(list(points.values()),np.float32).reshape(-1,1,2)
  frames={}; times={}
  for i in range(anchor-8,anchor+9):
   c.set(cv2.CAP_PROP_POS_FRAMES,i); ok,im=c.read(); assert ok
   times[i]=c.get(cv2.CAP_PROP_POS_MSEC)
   frames[i]=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
  rows={anchor:{'seek_frame':anchor,'reference_ms':times[anchor],'points':points,'status':'manual_2d_approximation'}}
  for direction in [-1,1]:
   prev=p.copy(); alive=np.ones(len(p),bool)
   for n in range(1,9):
    a=anchor+(n-1)*direction;b=anchor+n*direction
    if (times[b]-times[a])*direction<=0 or abs(times[b]-times[a])>80:break
    opts=dict(winSize=(21,21),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,30,.01))
    q,st,e=cv2.calcOpticalFlowPyrLK(frames[a],frames[b],prev,None,**opts)
    if q is None:break
    back,st2,_=cv2.calcOpticalFlowPyrLK(frames[b],frames[a],q,None,**opts)
    if back is None:break
    delta=np.linalg.norm(q[:,0]-prev[:,0],axis=1);fb=np.linalg.norm(back[:,0]-prev[:,0],axis=1)
    alive &= (st.ravel()==1)&(st2.ravel()==1)&(fb<=1.0)&(e.ravel()<25)&(delta<25)
    if alive[0]:
     rel=np.linalg.norm((q[:,0]-q[0,0])-(prev[:,0]-prev[0,0]),axis=1);alive &= rel<12
    else:
     good=alive.copy()
     if good.sum()>=2:
      drift=np.median((q[:,0]-prev[:,0])[good],axis=0);alive &= np.linalg.norm((q[:,0]-prev[:,0])-drift,axis=1)<12
     else:alive[:]=False
    if alive.sum()<2:break
    rows[b]={'seek_frame':b,'reference_ms':times[b],'status':'optical_flow_candidate','points':{k:[round(float(v),2) for v in q[j,0]] for j,k in enumerate(names) if alive[j]},'fb_max':round(float(fb[alive].max()),3)}
    prev=q
  out.append({'anchor':anchor,'view':'near_back','rows':sorted(rows.values(),key=lambda x:x['reference_ms'])})
 c.release();return {'schema':'WITH_REFERENCE_HAND_FLOW_V1','reference_sha256':SHA,'alignment':'unresolved','coordinate_space':'reference pixels, not anatomical side or 3D','tracks':out}
if __name__=='__main__':
 result=run(sys.argv[1]);Path(sys.argv[2]).write_text(json.dumps(result,indent=2)); print(json.dumps({'tracks':[{'anchor':t['anchor'],'frames':len(t['rows']),'points':sum(len(r['points']) for r in t['rows']),'complete_index':sum(all(k in r['points'] for k in ['index_mcp','index_pip','index_dip','index_tip']) for r in t['rows'])} for t in result['tracks']]}))
