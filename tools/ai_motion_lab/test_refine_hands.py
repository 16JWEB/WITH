"""Stage 4 geometry and actual CPU hand-image ROI checks; artificial wrist guides."""
import argparse
import json
from pathlib import Path
import cv2
import numpy as np
from refine_hands import geometry,make_slots,roi_image,assign,merge,refine
from test_associate_tracks import point

def pose_guide(wrist,middle,track="fixture"):
    p=[None]*33
    elbow=wrist-2.5*(middle-wrist)
    p[13]=point(*elbow);p[15]=point(*wrist)
    return {"track_id":track,"normalized":p}

def checks():
    coords=np.zeros((21,3))
    for start,x in zip((1,5,9,13,17),(-.6,-.3,0,.3,.6)):
        for j in range(4):coords[start+j]=[x,1+j,0]
    world=[{"xyz":p.tolist()} for p in coords]
    g=geometry(world)
    assert len(g["finger_interior_angles_deg"])==5
    assert all(len(v)==3 and abs(v[1]-180)<1e-6 for v in g["finger_interior_angles_deg"].values())
    basis=np.array(list(g["model_palm_basis"].values()))
    assert np.allclose(basis@basis.T,np.eye(3),atol=1e-6)
    world[9]=None
    assert geometry(world)["model_palm_basis"] is None
    p=pose_guide(np.array([.05,.05]),np.array([.05,.15]))
    row={"poses":[p],"hands":[]};slots=make_slots(row,640,640)
    assert len(slots)==1
    tile,box=roi_image(np.zeros((640,640,3),np.uint8),slots[0],1.5)
    assert tile.shape==(384,384,3) and min(box[:2])<0
    candidate={"normalized":[point(.05,.05)]*21,"model_world":world,"handedness":[]}
    assert len(merge([candidate,candidate],640,640))==1
    assert assign(slots+slots,[candidate],640,640)==[]
    print("PASS: 15 interior angles, orthonormal palm basis, missing point, padded crop, duplicate suppression and ambiguous owner rejection")

def actual(a):
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions,vision
    rows=[json.loads(l) for l in a.frames.read_text().splitlines()]
    cap=cv2.VideoCapture(str(a.source))
    images=[]
    try:
        while True:
            ok,im=cap.read()
            if not ok:break
            images.append(im)
    finally:cap.release()
    assert len(images)==len(rows)==18
    results=[]
    with vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(a.model),delegate=BaseOptions.Delegate.CPU),running_mode=vision.RunningMode.IMAGE,num_hands=2)) as det:
        for i in range(6,12):
            raw=rows[i]["hands"][0]["normalized"]
            wrist=np.array(raw[0]["xyz"][:2]);middle=np.array(raw[9]["xyz"][:2])
            guide={"poses":[pose_guide(wrist,middle)],"hands":[]}
            hands,missing=refine(images[i],guide,det,mp)
            assert len(hands)==1 and not missing,f"ROI detection failed frame {i}"
            hand=hands[0]
            assert hand["inference_source"]=="wrist_roi"
            assert len(hand["normalized"])==len(hand["model_world"])==21
            assert hand["model_palm_basis"] is not None
            assert all(v is not None and 0<=v<=180 for angles in hand["finger_interior_angles_deg"].values() for v in angles)
            results.append({"frame":i,"hand":hand})
        hands,missing=refine(images[12],guide,det,mp)
        assert not hands and len(missing)==1
    a.output.write_text(json.dumps(results,indent=2,allow_nan=False))
    print("PASS: 6/6 actual hand-image ROI frames, 21 points each, geometry, blank rejection; artificial guides derived from full-frame hand detection, not dance accuracy")

if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("source","frames","model","output"):p.add_argument("--"+k,type=Path)
    a=p.parse_args();checks()
    if a.source:actual(a)
