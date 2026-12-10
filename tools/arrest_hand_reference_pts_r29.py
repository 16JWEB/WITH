"""R29 local VFR reference audit. Never uploads video or decoded images.

Run: python tools/arrest_hand_reference_pts_r29.py /local/1000083214.mp4
Requires ffprobe and OpenCV. Legacy seek indexes refer to backend seek requests,
NOT sequential frame ordinals. Reference PTS is NOT original M3 motion time.
"""
import cv2
import hashlib
import json
import subprocess
import sys
from pathlib import Path

SHA = "950e297035091491badb669f0fc08777411583ce2639f8c933e1d596e0af1ea9"
# Verified on the original local recording by matching decoded image bytes.
EXPECTED = {
    316: (377, 9.989911), 317: (378, 10.023011), 318: (379, 10.055200),
    319: (380, 10.090478), 320: (381, 10.124600), 321: (382, 10.156689),
    322: (383, 10.192767), 323: (384, 10.224544), 324: (385, 10.256844),
    325: (386, 10.290011), 326: (387, 10.322967),
    699: (738, 22.024956), 794: (830, 25.090311),
    1080: (1098, 34.019289), 1081: (1099, 34.052100),
}
# Visual audit: 738 = four visible open-hand ROIs, fingers largely together;
# 830 = raised hands, significant motion blur, no reliable 21-point annotation.
# These are shape observations only. Do not retime M3 or infer anatomical side.

def audit(path):
    with open(path, "rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != SHA:
            raise ValueError("reference hash mismatch")
    probe = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_frames", "-show_entries", "frame=best_effort_timestamp_time",
        "-of", "json", str(path)
    ]))
    pts = [float(f["best_effort_timestamp_time"]) for f in probe["frames"]]
    assert len(pts) == 1364 and all(a < b for a,b in zip(pts, pts[1:]))
    # Sequential decoding is authoritative; random seek is used ONLY to
    # identify the exact historical image and confirm its mapping.
    cap = cv2.VideoCapture(str(path))
    pending = {}
    try:
        for legacy, (ordinal, expected_pts) in EXPECTED.items():
            cap.set(cv2.CAP_PROP_POS_FRAMES, legacy)
            ok, image = cap.read()
            assert ok
            time = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
            nearest = min(range(len(pts)), key=lambda n: abs(pts[n]-time))
            assert nearest == ordinal and abs(time-expected_pts) < 0.000002
            pending[ordinal] = (legacy, hashlib.sha256(image.tobytes()).digest())
    finally:
        cap.release()
    cap = cv2.VideoCapture(str(path))
    rows = []
    try:
        for n in range(max(pending)+1):
            ok, image = cap.read()
            assert ok
            if n not in pending:
                continue
            legacy, digest = pending[n]
            assert hashlib.sha256(image.tobytes()).digest() == digest
            assert abs(cap.get(cv2.CAP_PROP_POS_MSEC)/1000-pts[n]) < 0.000002
            rows.append({"legacy_seek_index": legacy, "decoded_ordinal": n,
                         "reference_pts_s": pts[n], "image_equal": True,
                         "wrong_ordinal_pts_s": pts[legacy]})
    finally:
        cap.release()
    return {"reference_sha256": SHA, "frame_count": len(pts),
            "alignment_to_M3": "unresolved", "anatomical_side": "unresolved",
            "verified": rows, "source_video_uploaded": False}

if __name__ == "__main__":
    print(json.dumps(audit(Path(sys.argv[1])), indent=2))
