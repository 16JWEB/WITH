"""AI MOTION LAB stage 1: CPU inference gate, not validated game motion."""
import argparse
import hashlib
import json
import math
import platform
from pathlib import Path
from importlib.metadata import version
import time

def sha(path):
    with Path(path).open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def check(condition, message):
    if not condition:
        raise RuntimeError(message)

def validate(points, count):
    check(len(points) == count, f"Expected {count} points, got {len(points)}")
    check(all(math.isfinite(v) for p in points for v in (p.x,p.y,p.z)), "Non-finite landmark")

def run(args):
    import cv2
    import numpy as np
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions
    from mediapipe.tasks.python import vision
    report = {"status":"failed","scope":"public fixture CPU smoke test only; not dance motion",
              "python":platform.python_version(),"packages":{p:version(p) for p in ("mediapipe","numpy","opencv-contrib-python")},
              "sha256":{k:sha(getattr(args,k)) for k in ("pose_model","hand_model","pose_image","hand_image")}, "checks":{}}
    def img(path):
        bgr=cv2.imread(str(path))
        check(bgr is not None, "Cannot decode fixture")
        return mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB))
    def timed(name, fn):
        start=time.perf_counter()
        result=fn()
        report["checks"][name]={"elapsed_ms":round((time.perf_counter()-start)*1000,2)}
        return result
    blank=mp.Image(image_format=mp.ImageFormat.SRGB,data=np.zeros((256,256,3),np.uint8))
    try:
        with vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(args.pose_model),delegate=BaseOptions.Delegate.CPU),
            running_mode=vision.RunningMode.IMAGE,num_poses=5)) as pose, vision.HandLandmarker.create_from_options(
            vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(args.hand_model),delegate=BaseOptions.Delegate.CPU),
            running_mode=vision.RunningMode.IMAGE,num_hands=2)) as hands:
            check(not timed("blank_pose",lambda:pose.detect(blank)).pose_landmarks,"Blank pose false positive")
            check(not timed("blank_hand",lambda:hands.detect(blank)).hand_landmarks,"Blank hand false positive")
            p=timed("person",lambda:pose.detect(img(args.pose_image)))
            check(bool(p.pose_landmarks),"No real person detected")
            check(len(p.pose_world_landmarks)==len(p.pose_landmarks),"Missing world estimates")
            for n,w in zip(p.pose_landmarks,p.pose_world_landmarks):
                validate(n,33);validate(w,33)
                check(sum(float(x.visibility)>=0.5 for x in n)>=15,"Insufficient visible body points")
            report["checks"]["person"]["detections"]=len(p.pose_landmarks)
            h=timed("hand",lambda:hands.detect(img(args.hand_image)))
            check(bool(h.hand_landmarks),"No real hand detected")
            check(len(h.hand_world_landmarks)==len(h.hand_landmarks)==len(h.handedness),"Incomplete hand outputs")
            for n,w,side in zip(h.hand_landmarks,h.hand_world_landmarks,h.handedness):
                validate(n,21);validate(w,21)
                check(bool(side) and side[0].category_name in ("Left","Right"),"Missing handedness")
            report["checks"]["hand"]["detections"]=len(h.hand_landmarks)
        report["status"]="passed"
    except Exception as e:
        report["error"]=repr(e)
        raise
    finally:
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps(report,indent=2))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("pose-model","hand-model","pose-image","hand-image","output"):
        p.add_argument("--"+name,type=Path,required=True)
    run(p.parse_args())

if __name__=="__main__":
    main()
