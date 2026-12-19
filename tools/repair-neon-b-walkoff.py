
"""Target the two measured NEON B foot jitter windows, preserving all contact heights."""
import argparse, hashlib, json, pathlib as P, struct
import numpy as np
from scipy.ndimage import gaussian_filter1d
LEG=np.arange(9,21)
DEB=[('left-foot',22.82,23.40,[13,15,16,17],11),('right-foot',23.30,23.57,[14,18,19,20],12)]
FROZEN=1344
def norm(x):return np.linalg.norm(x,axis=-1)
def qs(x):return [round(float(i),7) for i in np.percentile(x,[50,95,99,100])]
def ease(a,b,t):
 r=np.clip((t-a)/(b-a),0,1);return r**3*(10-15*r+6*r*r)
def run(d):
 b=d.read_bytes(); assert struct.unpack('<4sIHH',b[:12])==(b'WDC2',1486,60,70)
 z=np.frombuffer(b[12:],'<i2').reshape(-1,70,3)
 q=z.astype(float)/1e4;y=q.copy();t=np.arange(len(q))/60
 spans=[]
 for side,a,c,pts,knee in DEB:
  blend=ease(a,a+.05,t)*(1-ease(c-.05,c,t))
  for axis in (0,2):
   p=q[:,pts,axis]
   smooth=gaussian_filter1d(p,1.85,axis=0,mode='nearest')
   adjust=.016*np.tanh((smooth-p)/.016)*blend[:,None]
   y[:,pts,axis]+=adjust
   y[:,knee,axis]+=.25*adjust[:,0]
  spans.append({'side':side,'time_s':[a,c],'points':pts,'knee':knee})
 iy=np.rint(y*1e4).astype('<i2');q2=iy.astype(float)/1e4
 assert np.array_equal(iy[:FROZEN],z[:FROZEN]) and np.array_equal(iy[:,:,1],z[:,:,1])
 other=set(range(70)).difference(set(sum([p+[k] for _,_,_,p,k in DEB],[])))
 assert np.array_equal(iy[:,sorted(other)],z[:,sorted(other)])
 out=b[:12]+iy.tobytes()
 step3=lambda x:norm(np.diff(x,n=3,axis=0))
 t3=t[3:]
 w=(t3>=22.86)&(t3<=23.50)
 result={'before_sha256':hashlib.sha256(b).hexdigest(),'after_sha256':hashlib.sha256(out).hexdigest(),'frames':len(t),'prefix_preserved':FROZEN,'window_details':spans,'modified_frames':int(np.sum(np.any(iy!=z,axis=(1,2)))),'horizontal_marker_adjustment_units':qs(norm((q2-q)[np.any(iy!=z,axis=2)])),
 'leg_jerk_in_target_window_before':qs(np.max(step3(q)[w][:,LEG],axis=1)),'leg_jerk_in_target_window_after':qs(np.max(step3(q2)[w][:,LEG],axis=1)),
 'highest_jerk_events_before':[(round(float(t3[i]),4),round(float(step3(q)[i,LEG].max()),6)) for i in np.flatnonzero(w)[np.argsort(step3(q)[w][:,LEG].max(axis=1))[-4:]][::-1]],
 'highest_jerk_events_after':[(round(float(t3[i]),4),round(float(step3(q2)[i,LEG].max()),6)) for i in np.flatnonzero(w)[np.argsort(step3(q2)[w][:,LEG].max(axis=1))[-4:]][::-1]],
 'lower_leg_length_change':{str(k)+'-'+str(a):qs(np.abs(norm(q2[:,k]-q2[:,a])-norm(q[:,k]-q[:,a]))) for k,a in [(11,13),(12,14)]},
 'sole_y_exact':True,'root_exact':True,'all_non_leg_exact':True}
 return out,result
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('asset',type=P.Path);p.add_argument('--write',action='store_true');a=p.parse_args()
 payload,metrics=run(a.asset)
 if a.write:a.asset.write_bytes(payload)
 print(json.dumps(metrics,indent=2))
