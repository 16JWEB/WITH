"""Compare independent model candidates on the exact same source frames."""
import argparse, json, math, hashlib
from pathlib import Path
SOURCE="7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb"
REF={270:[[663,232],[651,235],[598,224],[748,233],[682,298],[642,239]],660:[[244,360],[193,437],[100,538],[313,357],[316,460],[350,616]]}
def digest(p):
    with open(p,"rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def compare(a,b):
    assert a["source_sha256"]==b["source_sha256"]==SOURCE
    ma={r["frame"]:r for r in b["rows"]}
    assert len(ma)==len(b["rows"])==len(a["rows"]) and set(ma)=={r["frame"] for r in a["rows"]}
    rows=[]
    for r in a["rows"]:
        f=r["frame"];m=ma[f];p=r["agreed_chain"];q=[v for c in m["agreed"] for v in c[:3]]
        assert len(p)==len(q)==12
        cross=[];distances=[]
        for start in range(0,12,3):
            good=True
            for u,v in zip(p[start:start+3],q[start:start+3]):
                dist=math.dist(u,v) if u is not None and v is not None else None
                distances.append(round(dist,2) if dist is not None else None)
                good=good and dist is not None and dist<=25
                cross.append([round((x+y)/2,2) for x,y in zip(u,v)] if good else None)
        c1,c2=r["candidates"];pa,pb=c1["points"],c2["points"];distal=[None]*133
        if c1["head_ok"] and c2["head_ok"]:
            for k in list(range(17,23))+list(range(91,133)):
                u,v=pa[k],pb[k]
                if u is not None and v is not None and math.dist(u,v)<=15:
                    distal[k]=[round((x+y)/2,2) for x,y in zip(u,v)]
        row=dict(frame=f,keyframe=r["keyframe"],dwpose=p,mediapipe=q,distances_px=distances,cross_model=cross,dwpose_distal_two_crop=dict(feet=distal[17:23],hands=distal[91:133]),distal_status="same_model_crop_agreement_only_ownership_unverified")
        if f in REF:
            sl=slice(0,6) if f==270 else slice(6,12)
            row["errors"]={k:[round(math.dist(u,v),2) if u is not None else None for u,v in zip(row[k][sl],REF[f])] for k in ("dwpose","mediapipe","cross_model")}
        rows.append(row)
    stats={k+"_body_points":sum(p is not None for r in rows for p in r[k]) for k in ("dwpose","mediapipe","cross_model")}
    stats.update(overlap=sum(x is not None for r in rows for x in r["distances_px"]),overlap_within25=sum(x is not None and x<=25 for r in rows for x in r["distances_px"]),dwpose_two_crop_feet=sum(p is not None for r in rows for p in r["dwpose_distal_two_crop"]["feet"]),dwpose_two_crop_hands=sum(p is not None for r in rows for p in r["dwpose_distal_two_crop"]["hands"]))
    return rows,stats
def run(dw,mp,out):
    a=json.loads(Path(dw).read_text());b=json.loads(Path(mp).read_text())
    rows,stats=compare(a,b)
    data=dict(status="diagnostic_only_no_promotion",source_sha256=SOURCE,dwpose_model_sha256=a["model_sha256"],dwpose_result_sha256=digest(dw),mediapipe_result_sha256=digest(mp),stats=stats,rows=rows,limitations=["Screen-chain agreement only, not independent ground truth or identity proof.","Distal samples are DWPose two-crop agreement only; not cross-model hand or foot verification.","Manual reference approximate; incomplete chain gate fails."])
    Path(out).write_text(json.dumps(data,separators=(",",":")))
    print(json.dumps(stats))
if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("dw","mp","out"):p.add_argument("--"+k,required=True)
    a=p.parse_args();run(a.dw,a.mp,a.out)
