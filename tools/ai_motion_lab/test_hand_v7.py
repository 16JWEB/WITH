"""V7 regression and optional real public-image three-model CPU smoke test."""
import argparse,json
import numpy as np
from scipy.spatial.transform import Rotation
from v6_hand import joint_review,local_shape_review,evidence,PeCLR
from independent_v5 import Model,hand_evidence,hand_box

def old_record(p,u,w=200,h=200):
    return {'model_world':[{'xyz':x.tolist()} for x in p],'normalized':[{'xyz':[float(x/w),float(y/h),0.]} for x,y in u]}

def regression():
    rng=np.random.default_rng(7)
    p=rng.normal(size=(21,3));p[0]=0;p[9]=[0,2,0];p[5]=[1,1,0];p[17]=[-1,1,0]
    u=p[:,:2]*10+100
    m=old_record(p,u)
    r={'points_xy':u.tolist(),'second_scale_xy':u.tolist(),'simcc_scores':[.9]*21,'second_scale_scores':[.9]*21}
    def review():return joint_review(u,u,p,p,m,r,200,200,20)
    assert all(x['status']=='three_model_2d_agreement' for x in review())
    r['points_xy'][8][0]+=20
    assert review()[8]['status']=='disagreement'
    r['simcc_scores'][8]=0
    assert review()[8]['status']=='two_model_2d_agreement'
    m['normalized'][8]=None
    assert review()[8]['status']=='uncorroborated'
    rotated=p@Rotation.from_euler('xyz',[30,45,60],degrees=True).as_matrix()*3+5
    m=old_record(rotated,u)
    a=local_shape_review(p,m)
    assert max(a['joint_relative_palm_depth_error'])<1e-10
    m['model_world'][8]=None
    assert local_shape_review(p,m)['joint_relative_palm_depth_error'][8] is None
    m=old_record(p,u);m['model_world'][8]['xyz'][2]+=2
    assert local_shape_review(p,m)['joint_relative_palm_depth_error'][8]>.5
    print('PASS: joint disagreement, missing observations, rigid transform and depth perturbation')

def real(args):
    import cv2,mediapipe as mp
    from mediapipe.tasks.python import BaseOptions,vision
    frame=cv2.imread(args.image);assert frame is not None
    h,w=frame.shape[:2]
    opts=vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=args.mp,delegate=BaseOptions.Delegate.CPU),running_mode=vision.RunningMode.IMAGE)
    with vision.HandLandmarker.create_from_options(opts) as det:
        obs=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(frame,cv2.COLOR_BGR2RGB)))
    assert obs.hand_landmarks and obs.hand_world_landmarks
    u=np.array([[x.x*w,x.y*h] for x in obs.hand_landmarks[0]])
    p=np.array([[x.x,x.y,x.z] for x in obs.hand_world_landmarks[0]])
    old=old_record(p,u,w,h)
    slot={'track_id':'public_fixture','side':'pose_left','wrist':u[0],'elbow':u[0]-(u[9]-u[0]),'radius':max(32.,float(np.linalg.norm(u[9]-u[0]))*2)}
    r=hand_evidence(Model(args.rtm,256,256,21),frame,slot,[slot],old,w,h)
    e=evidence(PeCLR(args.peclr),frame,hand_box(slot,old,w,h),slot,[slot],old,r,w,h)
    assert len(e['joint_review_v7'])==21 and e['intrinsic_shape_review_v7']['valid_joints']==21
    assert not e['physical_rotation_verified']
    print(json.dumps(e,allow_nan=False))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for k in ('image','mp','rtm','peclr'):parser.add_argument('--'+k)
    args=parser.parse_args();regression()
    if args.image:real(args)
