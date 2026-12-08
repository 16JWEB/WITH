"""Stage 5 controlled numerical checks and real CPU fixture integration."""
import argparse
import copy
import json
from pathlib import Path
import numpy as np
from motion_candidates import process,smooth_point,torso_basis,quat,constrain,EDGES

def point(v):
    return {"xyz":list(v),"visibility":.99,"presence":.99}

def fixture(n=7):
    xyz={11:(-.2,.5,0),12:(.2,.5,0),23:(-.15,0,0),24:(.15,0,0),
         13:(-.4,.25,0),15:(-.6,.0,0),14:(.4,.25,0),16:(.6,0,0),
         25:(-.15,-.4,0),27:(-.15,-.8,0),29:(-.15,-.85,0),31:(-.15,-.85,.15),
         26:(.15,-.4,0),28:(.15,-.8,0),30:(.15,-.85,0),32:(.15,-.85,.15)}
    rows=[]
    for i in range(n):
        world=[None]*33;norm=[None]*33
        for k,v in xyz.items():
            q=np.array(v,dtype=float)
            if k==15:q[2]=.02*(-1)**i
            world[k]=point(q.tolist())
            x,y,z=q
            norm[k]=point((.5+x*.5+i*.0005,.4-y*.5,z))
        rows.append({"frame":i,"relative_seconds":i/30,"shot_id":0,
                     "poses":[{"track_id":"T1","normalized":norm,"model_world":world}],"refined_hands":[]})
    return rows

def checks():
    a=np.array([0.,0.,0.]);b=np.array([.02,0.,0.])
    v,changed=smooth_point(a,b,a,1/30,1/30)
    assert changed and 0<v[0]<b[0]
    v,changed=smooth_point(a,np.array([1.,0.,0.]),a,1/30,1/30)
    assert not changed and v[0]==1
    assert smooth_point(a,b,None,1/30,1/30)[1] is False
    assert smooth_point(a,b,a,.2,1/30)[1] is False
    rows=fixture();snapshot=copy.deepcopy(rows)
    out=process(rows,640,640,.825)
    assert rows==snapshot
    assert all(len(r["motion_candidates"])==1 for r in out)
    for i,r in enumerate(out):
        c=r["motion_candidates"][0]
        assert all(r[k]==v for k,v in snapshot[i].items())
        assert np.isclose(np.linalg.norm(c["torso_quaternion_xyzw"]),1)
        assert all(v is None or np.isclose(np.linalg.norm(v),1) for v in c["bone_direction_vectors"].values())
        assert c["global_root_xyz"] is None and not c["global_floor_calibrated"]
        for k,p in enumerate(c["model_local_xyz"]):
            if p is not None:assert np.linalg.norm(np.array(p)-np.array(rows[i]["poses"][0]["model_world"][k]["xyz"]))<=.060001
    raw=[r["poses"][0]["model_world"][15]["xyz"][2] for r in rows]
    new=[r["motion_candidates"][0]["model_local_xyz"][15][2] for r in out]
    assert np.mean(np.abs(np.diff(new,n=2)))<np.mean(np.abs(np.diff(raw,n=2)))
    assert any(r["motion_candidates"][0]["feet"]["left"]["status"]=="image_contact_candidate" for r in out)
    assert all(f["status"]=="floor_reference_missing" for r in process(rows,640,640) for f in r["motion_candidates"][0]["feet"].values())
    rows[3]["shot_id"]=1
    for r in rows[4:]:r["shot_id"]=1
    rows[4]["poses"][0]["normalized"][15]=None
    out=process(rows,640,640)
    assert out[2]["motion_candidates"][0]["smoothed_landmarks"]==0
    assert out[3]["motion_candidates"][0]["smoothed_landmarks"]==0
    assert out[4]["motion_candidates"][0]["model_local_xyz"][15] is None
    assert out[4]["motion_candidates"][0]["bone_direction_vectors"]["13-15"] is None
    raw=[None]*33;raw[11]=np.array([0.,0.,0.]);raw[13]=np.array([.21,0.,0.])
    adjusted,count=constrain(raw,raw,{(11,13):.2})
    assert count==1 and np.isclose(np.linalg.norm(adjusted[13]-adjusted[11]),.2)
    print("PASS: bounded jitter reduction, large motion preservation, bone projection, valid rotation, missing points, cut separation, optional image foot contact")

def actual(before,after):
    rows=[json.loads(l) for l in before.read_text().splitlines()]
    results=[json.loads(l) for l in after.read_text().splitlines()]
    assert len(rows)==len(results)==8
    count=0
    for r,o in zip(rows,results):
        assert all(o[k]==v for k,v in r.items())
        assert {c["track_id"] for c in o["motion_candidates"]}=={p["track_id"] for p in r["poses"] if p["track_id"]}
        for c in o["motion_candidates"]:
            count+=1
            assert len(c["model_local_xyz"])==33
            assert c["global_root_xyz"] is None
            assert all(f["status"]=="floor_reference_missing" for f in c["feet"].values())
            q=c["torso_quaternion_xyzw"]
            assert q is not None and np.isclose(np.linalg.norm(q),1)
    assert count==16
    print("PASS: 16 real CPU image-derived motion candidates; raw pose/hand observations and IDs preserved; no fabricated world floor")
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--before",type=Path);p.add_argument("--after",type=Path)
    a=p.parse_args();checks()
    if a.before:actual(a.before,a.after)
