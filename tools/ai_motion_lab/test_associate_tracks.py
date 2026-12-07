"""Deterministic association regressions and checks against actual CPU candidates."""
import json
import sys
from pathlib import Path
from associate_tracks import Tracker

def point(x,y):
    return {"xyz":[x,y,0.0],"visibility":.99,"presence":.99}
def body(x,y=.45):
    p=[None]*33
    for i,dx,dy in [(11,-.05,-.08),(12,.05,-.08),(23,-.04,.08),(24,.04,.08),(15,-.11,-.04),(16,.11,-.04)]:
        p[i]=point(x+dx,y+dy)
    return {"normalized":p}
def hand(x,y=.41):
    return {"normalized":[point(x,y)]*21}
def frame(i,poses,hands=(),t=None):
    return {"frame":i,"relative_seconds":i/30 if t is None else t,"poses":poses,"hands":list(hands)}
def ids(r):return [p["track_id"] for p in r["poses"]]

def test():
    tr=Tracker()
    r=tr.step(frame(0,[body(.25),body(.75)],[hand(.14),hand(.86),hand(.5,.9)]))
    a,b=ids(r);assert a and b and a!=b
    assert [h["owner_track_id"] for h in r["hands"]]==[a,b,None]
    assert r["hands"][0]["owner_pose_side"]=="pose_left"
    assert r["hands"][1]["owner_pose_side"]=="pose_right"
    r=tr.step(frame(1,[body(.74),body(.26)]))
    assert ids(r)==[b,a], "Detector order reversal changed IDs"
    tr.step(frame(2,[]))
    r=tr.step(frame(3,[body(.28),body(.72)]))
    assert ids(r)==[a,b],"Short gap lost IDs"
    r=tr.step(frame(4,[body(.28),body(.72)]),cut=True)
    assert not set(ids(r))&{a,b} and r["shot_id"]==1
    c,d=ids(r)
    r=tr.step(frame(20,[body(.28)],t=1.0))
    assert ids(r)[0] not in (c,d), "Expired track reused"
    tr=Tracker()
    r=tr.step(frame(0,[body(.4),body(.6)],[hand(.5)]))
    assert r["hands"][0]["owner_track_id"] is None,"Ambiguous hand was assigned"
    r=tr.step(frame(1,[body(.5)]))
    assert ids(r)==[None] and r["poses"][0]["track_status"]=="ambiguous_unassigned"
    tr=Tracker()
    r=tr.step(frame(0,[{"normalized":[None]*33}],[hand(.5)]))
    assert ids(r)==[None] and r["hands"][0]["owner_track_id"] is None
    tr=Tracker()
    r=tr.step(frame(0,[body(.3)],[hand(.19),hand(.19)]))
    assert all(h["owner_track_id"] is None for h in r["hands"]),"Duplicate hand association"
    print("PASS: synthetic identity order, short gap, explicit cut, expiry, ambiguity, missing torso and duplicate hand checks")

def actual(path):
    rows=[json.loads(l) for l in Path(path).read_text().splitlines()]
    assert len(rows)==18
    assert all(len(r["poses"])==1 for r in rows[:6])
    assert all(r["poses"][0]["track_id"] for r in rows[:6])
    assert len({r["poses"][0]["track_id"] for r in rows[:6]})==1
    assert all(not r["poses"] and all(h["owner_track_id"] is None for h in r["hands"]) for r in rows[6:12])
    assert all(not r["poses"] and not r["hands"] for r in rows[12:])
    assert all(r["shot_id"]==int(i>=6) for i,r in enumerate(rows))
    print("PASS: actual CPU image-derived candidates retain single body ID; isolated hand remains unassigned; explicit cut honored. Not real multi-person dance validation.")
if __name__=="__main__":
    test()
    if len(sys.argv)>1:actual(sys.argv[1])
