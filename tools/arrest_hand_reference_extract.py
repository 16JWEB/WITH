#!/usr/bin/env python3
"""Offline reference-hand ROI extraction. No video/model upload or automatic source-time mapping."""
import argparse, hashlib, json
from pathlib import Path
import cv2

def main():
    p=argparse.ArgumentParser()
    p.add_argument("video",type=Path)
    p.add_argument("model",type=Path)
    p.add_argument("--rois",type=Path,default=Path("docs/arrest-hand-reference-roi-20261210.json"))
    p.add_argument("--out",type=Path,required=True)
    args=p.parse_args()
    evidence=json.loads(args.rois.read_text())
    with args.video.open("rb") as f:
        digest=hashlib.file_digest(f,"sha256").hexdigest()
    if digest!=evidence["reference_sha256"]:
        raise ValueError("Unexpected reference video")
    if not args.model.is_file():
        raise FileNotFoundError("Local hand_landmarker.task required")
    import mediapipe as mp
    from mediapipe.tasks import python
    from mediapipe.tasks.python import vision
    options=vision.HandLandmarkerOptions(base_options=python.BaseOptions(model_asset_path=str(args.model)),running_mode=vision.RunningMode.IMAGE,num_hands=1,min_hand_detection_confidence=.55,min_hand_presence_confidence=.55)
    cap=cv2.VideoCapture(str(args.video))
    records=[]
    try:
        with vision.HandLandmarker.create_from_options(options) as model:
            for row in evidence["rows"]:
                cap.set(cv2.CAP_PROP_POS_MSEC,row["seek_ms"])
                ok,frame=cap.read()
                if not ok or abs(cap.get(cv2.CAP_PROP_POS_MSEC)-row["decoded_ms"])>5:
                    raise ValueError("Reference frame mismatch")
                H,W=frame.shape[:2]
                if [W,H]!=evidence["size"]:
                    raise ValueError("Reference dimensions mismatch")
                for region in row["regions"]:
                    x,y,X,Y=region["box"]
                    pad=max(X-x,Y-y)//3
                    x,y,X,Y=max(0,x-pad),max(0,y-pad),min(W,X+pad),min(H,Y+pad)
                    crop=cv2.cvtColor(frame[y:Y,x:X],cv2.COLOR_BGR2RGB)
                    # Upscaling is not increased measurement resolution.
                    crop=cv2.resize(crop,(384,384),interpolation=cv2.INTER_CUBIC)
                    result=model.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=crop))
                    record=dict(reference_frame=row["frame"],reference_ms=row["decoded_ms"],view=region["view"],screen_side=region["screen_side"],gesture=region["gesture"],status="missing")
                    if result.hand_landmarks and len(result.hand_landmarks[0])==21:
                        record.update(status="candidate_requires_review",points=[[x+k.x*(X-x),y+k.y*(Y-y),k.z*(X-x)] for k in result.hand_landmarks[0]],model_handedness=[{"label":c.category_name,"score":c.score} for c in result.handedness[0]])
                    records.append(record)
    finally:
        cap.release()
    args.out.write_text(json.dumps(dict(schema="WITH_REFERENCE_HAND_CANDIDATES_V1",reference_sha256=digest,alignment="unresolved",coordinate_space="reference pixels; z is model-relative, not measured depth",rows=records),indent=2))
    print(json.dumps({"regions":len(records),"candidates":sum(r["status"]!="missing" for r in records),"missing":sum(r["status"]=="missing" for r in records)}))
if __name__=="__main__":
    main()
