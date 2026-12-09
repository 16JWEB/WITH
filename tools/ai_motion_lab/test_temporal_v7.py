"""Controlled image-motion regression, not real hand accuracy ground truth."""
import cv2
import numpy as np
from temporal_v7 import hand_gap,body_pair

cv2.setNumThreads(1)
rng=np.random.default_rng(42)
a=cv2.GaussianBlur(rng.integers(0,256,(192,192),dtype=np.uint8),(3,3),.6)
p=np.array([(65+8*(i%5),65+8*(i//5)) for i in range(21)],np.float32)
d=np.array([3.,-2.],np.float32)
frames=[cv2.warpAffine(a,np.array([[1,0,d[0]*i],[0,1,d[1]*i]],np.float32),(192,192)) for i in range(3)]
r=hand_gap(frames,p,p+2*d,[p[0]+d],[50.])
assert r is not None and len(r)==1 and r[0]['valid_points']==21
assert np.max(np.linalg.norm(np.array(r[0]['xy_source'])-(p+d),axis=1))<.3
assert hand_gap(frames,p,p+2*d+30,[p[0]+d],[50.]) is None
assert hand_gap(frames,p,p+2*d,[p[0]+60],[50.]) is None
assert hand_gap([np.zeros_like(a)]*3,p,p,[p[0]],[50.]) is None
q=p[[0,4,15,19]]
assert body_pair(frames[0],frames[1],q,q+d)['status']=='2d_pose_motion_supported'
assert body_pair(frames[0],frames[1],q,q+d+40)['status']=='2d_pose_disagreement_review'
print('PASS: translated image points, wrong endpoints, wrong wrist, blank negative, body-motion disagreement; controlled image fixture only')
