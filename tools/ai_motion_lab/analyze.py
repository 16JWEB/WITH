"""One-command CPU pipeline. Private inputs stay local; no network or upload."""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from extract_video import digest, probe

HERE=Path(__file__).resolve().parent
def run_script(name,*args):
    subprocess.run([sys.executable,str(HERE/name),*map(str,args)],check=True)

def validate_and_compact(raw,linked,refined,motion,manifest,output):
    import itertools
    counts={"frames":0,"frames_with_motion":0,"motion_candidates":0,"refined_hands":0,"missing_hand_slots":0}
    tracks={}
    with output.open("x",encoding="utf-8") as out, raw.open() as a, linked.open() as b, refined.open() as c, motion.open() as d:
        for i,group in enumerate(itertools.zip_longest(a,b,c,d)):
            if any(x is None for x in group):raise ValueError("Stage frame count mismatch")
            x,y,z,m=map(json.loads,group)
            if any(row["frame"]!=i or row["relative_seconds"]!=x["relative_seconds"] or row["source_pts_seconds"]!=x["source_pts_seconds"] for row in (y,z,m)):
                raise ValueError("Source frame/time altered")
            for k in ("normalized","model_world"):
                for original,tracked in zip(x["poses"],y["poses"],strict=True):
                    if original[k]!=tracked[k]:raise ValueError("Raw pose changed")
                for original,tracked in zip(x["hands"],y["hands"],strict=True):
                    if original[k]!=tracked[k]:raise ValueError("Raw hand changed")
            if any(z[k]!=v for k,v in y.items()) or any(m[k]!=v for k,v in z.items()):raise ValueError("Earlier observations changed")
            ids={p["track_id"] for p in y["poses"] if p.get("track_id")}
            candidates=m["motion_candidates"]
            candidate_ids=[p["track_id"] for p in candidates]
            if len(set(candidate_ids))!=len(candidate_ids) or set(candidate_ids)!=ids:raise ValueError("Motion ID mismatch")
            slots=[(h["owner_track_id"],h["owner_pose_side"]) for h in z["refined_hands"]]
            if len(set(slots))!=len(slots) or any(t not in ids for t,s in slots):raise ValueError("Hand ownership mismatch")
            counts["frames"]+=1;counts["frames_with_motion"]+=bool(candidates)
            counts["motion_candidates"]+=len(candidates);counts["refined_hands"]+=len(slots)
            counts["missing_hand_slots"]+=len(z["missing_hand_slots"])
            for p in candidates:
                tid=p["track_id"]
                t=tracks.setdefault(tid,{"shot":m["shot_id"],"frames":0,"first_frame":i,"last_frame":i,"usable_torso_frames":0})
                if t["shot"]!=m["shot_id"]:raise ValueError("Track crosses shot")
                t["frames"]+=1;t["last_frame"]=i;t["usable_torso_frames"]+=p["torso_quaternion_xyzw"] is not None
            compact={k:m[k] for k in ("frame","relative_seconds","source_pts_seconds","shot_id","cut_before")}
            compact["motion_candidates"]=candidates
            out.write(json.dumps(compact,separators=(",",":"),allow_nan=False)+"\n")
    if counts["frames"]!=manifest["counts"]["frames"]:raise ValueError("Manifest count mismatch")
    return counts,tracks

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("source","pose-model","hand-model","output"):p.add_argument("--"+k,type=Path,required=True)
    p.add_argument("--source-sha256",required=True)
    p.add_argument("--max-people",type=int,choices=range(1,9),default=5)
    p.add_argument("--cut-frame",type=int,action="append",default=[])
    p.add_argument("--floor-y",type=float)
    p.add_argument("--overlay",action="store_true")
    a=p.parse_args()
    if a.floor_y is not None and not 0<=a.floor_y<=1:p.error("floor-y must be 0..1")
    if a.output.exists():raise FileExistsError(a.output)
    source=a.source.resolve();pose=a.pose_model.resolve();hand=a.hand_model.resolve()
    source_hash=digest(source);model_hashes=(digest(pose),digest(hand))
    if source_hash!=a.source_sha256.lower():raise ValueError("Source SHA256 mismatch")
    _,ts=probe(source)
    if any(i<=0 or i>=len(ts) for i in a.cut_frame):raise ValueError("Invalid cut frame")
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".ai-lab-",dir=a.output.parent) as tmp:
        root=Path(tmp)/"analysis";root.mkdir()
        raw=root/"raw";linked=root/"linked.jsonl";refined=root/"refined.jsonl";motion=root/"motion.jsonl"
        run_script("extract_video.py","--source",source,"--source-sha256",source_hash,"--pose-model",pose,"--hand-model",hand,"--output",raw,"--max-people",a.max_people,"--pose-tiles",*(["--overlay"] if a.overlay else []))
        manifest_path=raw/"manifest.json"
        cuts=[x for i in a.cut_frame for x in ("--cut-frame",i)]
        run_script("shot_links.py","--source",source,"--manifest",manifest_path,"--input",raw/"frames.jsonl","--output",linked,*cuts)
        run_script("refine_hands.py","--source",source,"--manifest",manifest_path,"--input",linked,"--hand-model",hand,"--output",refined)
        run_script("motion_candidates.py","--manifest",manifest_path,"--input",refined,"--output",motion,*(["--floor-y",a.floor_y] if a.floor_y is not None else []))
        manifest=json.loads(manifest_path.read_text())
        compact=root/"preview.jsonl"
        counts,tracks=validate_and_compact(raw/"frames.jsonl",linked,refined,motion,manifest,compact)
        if digest(source)!=source_hash or (digest(pose),digest(hand))!=model_hashes:raise ValueError("Input changed during pipeline")
        hashes={str(f.relative_to(root)):digest(f) for f in sorted(root.rglob("*")) if f.is_file()}
        report={"schema":"with-ai-motion-lab-v1","status":"pipeline_complete","source_sha256":source_hash,"pose_model_sha256":model_hashes[0],"hand_model_sha256":model_hashes[1],"counts":counts,"tracks":tracks,"files_sha256":hashes,
            "preview_file":"preview.jsonl","preview_compatible":counts["frames"]>=2 and counts["frames"]<=12000 and compact.stat().st_size<=80*1024*1024 and any(t["usable_torso_frames"] for t in tracks.values()),
            "options":{"max_people":a.max_people,"manual_cuts":a.cut_frame,"image_floor_y":a.floor_y,"overlay":a.overlay},
            "limitations":["model estimates only; no calibrated absolute depth or root movement","shot-local tracks and provisional clothing groups","no measured dance accuracy or full Usagi body collision validation","missing channels are not reconstructed"]}
        (root/"pipeline-report.json").write_text(json.dumps(report,indent=2,allow_nan=False),encoding="utf-8")
        if a.output.exists():raise FileExistsError(a.output)
        os.rename(root,a.output)
    print(json.dumps(report,indent=2))
if __name__=="__main__":main()
