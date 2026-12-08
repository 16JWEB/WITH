"""Verify hard-cut evidence, clothing ambiguity, and multi-person image-derived fixture."""
import json
import sys
from pathlib import Path
import cv2
import numpy as np
from associate_tracks import Tracker
from test_associate_tracks import body,frame,ids
from shot_links import ClothingLinks,scene_features,cut_score,is_cut

def colored(bodies):
    im=np.zeros((480,640,3),np.uint8)
    for x,color in bodies:
        cv2.rectangle(im,(round((x-.07)*639),170),(round((x+.07)*639),260),color,-1)
    return im

def regression():
    red=(0,0,255);blue=(255,0,0)
    a=colored([(.25,red),(.75,blue)])
    b=colored([(.25,blue),(.75,red)])
    blank=np.zeros_like(a);white=np.full_like(a,255)
    assert not is_cut(*cut_score(scene_features(a),scene_features(a)))
    assert is_cut(*cut_score(scene_features(blank),scene_features(white)))
    tr=Tracker();links=ClothingLinks()
    for i in range(3):
        r=links.step(tr.step(frame(i,[body(.25),body(.75)])),a)
    x,y=[p["member_candidate_id"] for p in r["poses"]]
    assert x and y and x!=y
    r=links.step(tr.step(frame(3,[body(.25),body(.75)]),cut=True),b)
    assert [p["member_candidate_id"] for p in r["poses"]]==[y,x]
    assert all(p["member_link_status"]=="clothing_similarity_candidate" for p in r["poses"])
    tr=Tracker();links=ClothingLinks();same=colored([(.25,red),(.75,red)])
    for i in range(3):links.step(tr.step(frame(i,[body(.25),body(.75)])),same)
    r=links.step(tr.step(frame(3,[body(.25),body(.75)]),cut=True),same)
    assert all(p["member_candidate_id"] is None for p in r["poses"])
    print("PASS: hard cut vs static, clothing order swap, same-color ambiguity rejected; synthetic controls")

def actual(path):
    rows=[json.loads(x) for x in Path(path).read_text().splitlines()]
    assert len(rows)==8
    assert all(len(r["poses"])==2 for r in rows),"Two-person positive control missed"
    first=set(ids(rows[0]))
    assert len(first)==2 and None not in first
    assert all(set(ids(r))==first for r in rows),"Multi-person track ID continuity failed"
    assert all(not r["cut_before"] for r in rows)
    print("PASS: two actual image-derived pose detections per frame, stable distinct IDs across 8 frames; NOT real dance footage")
if __name__=="__main__":
    regression()
    if len(sys.argv)>1:actual(sys.argv[1])
