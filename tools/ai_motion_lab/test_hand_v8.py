"""Diagnostic only: do not promote a coordinate hypothesis to measured truth."""
import argparse,json
import cv2,numpy as np
from v6_hand import PeCLR,mirror_candidates,select_v8_candidate
from mediapipe.tasks.python import BaseOptions,vision
import mediapipe as mp

def main():
    baseline=dict(mirror=False,rgb=True,pad=1.3,owner_gate=True,median_reference_error=.3,wrist_ratio=.1)
    better=dict(baseline,mirror=True,median_reference_error=.15)
    assert select_v8_candidate([baseline,better])['mirror']
    assert select_v8_candidate([baseline,dict(better,owner_gate=False)]) is None
    assert select_v8_candidate([baseline,dict(better,median_reference_error=.28)]) is None
    ap=argparse.ArgumentParser()
    for k in ('image','mp','peclr'):ap.add_argument('--'+k,required=True)
    a=ap.parse_args()
    f=cv2.imread(a.image);assert f is not None
    h,w=f.shape[:2]
    opts=vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=a.mp,delegate=BaseOptions.Delegate.CPU),running_mode=vision.RunningMode.IMAGE)
    model=PeCLR(a.peclr)
    rows=[]
    with vision.HandLandmarker.create_from_options(opts) as det:
        for flip in (False,True):
            frame=cv2.flip(f,1) if flip else f
            obs=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(frame,cv2.COLOR_BGR2RGB)))
            assert obs.hand_landmarks
            xy=np.array([[p.x*w,p.y*h] for p in obs.hand_landmarks[0]])
            lo,hi=xy.min(0),xy.max(0);c=(lo+hi)/2
            scale=max(1.,np.linalg.norm(xy[9]-xy[0]))
            slot={'track_id':'fixture','side':'observed','wrist':xy[0],'radius':scale*2}
            old={'normalized':[{'xyz':[float(x/w),float(y/h),0.]} for x,y in xy]}
            candidates=mirror_candidates(model,frame,[*lo,*hi],slot,[slot],old,w,h)
            assert len(candidates)==8
            rival=dict(slot,track_id='rival')
            blocked=mirror_candidates(model,frame,[*lo,*hi],slot,[slot,rival],old,w,h)
            assert not any(x['owner_gate'] for x in blocked)
            for pad in (1.3,1.55):
                edge=max(10.,*(hi-lo))*pad
                A=np.column_stack((np.eye(2)*224/edge,112-c*224/edge)).astype(np.float32)
                inv=cv2.invertAffineTransform(A)
                uv=cv2.transform(xy[None],A)[0]
                assert np.max(abs(cv2.transform(uv[None],inv)[0]-xy))<.001
                crop=cv2.warpAffine(frame,A,(224,224))
                for rgb in (True,False):
                    im=crop[:,:,::-1] if rgb else crop
                    z=((im.astype(np.float32)/255-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32)
                    p,q=model.s.run(None,{model.s.get_inputs()[0].name:z})
                    assert p.shape==(1,21,3) and q.shape==(1,21,2) and np.isfinite(q).all()
                    q=q[0]
                    for units,v in [('pixels',q),('zero_one',q*224),('minus_one_one',(q+1)*112)]:
                        for mirror in (False,True):
                            v2=v.copy()
                            if mirror:v2[:,0]=223-v2[:,0]
                            pred=cv2.transform(v2[None],inv)[0]
                            err=np.linalg.norm(pred-xy,axis=1)/scale
                            rows.append(dict(flip=flip,pad=pad,rgb=rgb,units=units,output_mirror=mirror,median_error=float(np.median(err)),wrist_error=float(err[0]),raw_min=float(q.min()),raw_max=float(q.max())))
    assert len(rows)==48
    print(json.dumps({'diagnostic_only':True,'rows':rows},allow_nan=False))
if __name__=='__main__':main()
