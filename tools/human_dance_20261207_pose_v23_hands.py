"""Sampled M3 body/hand diagnostics, not verified choreography."""
import argparse,json,math
from pathlib import Path
import cv2,numpy as np
try: import human_dance_20261207_pose_v2 as v
except ImportError: import m3_pose_v2 as v
FRAMES=[0,90,267,270,273,349,350,480,657,660,663,870,900,1043,1200]
EDGES=[(0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(7,8),(5,9),(9,10),(10,11),(11,12),(9,13),(13,14),(14,15),(15,16),(13,17),(0,17),(17,18),(18,19),(19,20)]
def associate(hands,wrists):
    scores=[]
    for i,h in enumerate(hands):
        ranks=sorted((math.dist(h['xy'][0],p),owner,side) for owner,side,p in wrists)
        if not ranks or ranks[0][0]>40 or (len(ranks)>1 and ranks[1][0]-ranks[0][0]<15):continue
        d,owner,side=ranks[0]
        if owner=='M3':scores.append((d,i,side))
    out={}
    for d,i,side in sorted(scores):
        if side not in out:out[side]=dict(hands[i],wrist_error_px=round(d,2))
    return out

def run(source,baseline,pose_model,hand_model,output,overlay):
    assert v.digest(source)==v.SOURCE
    b=json.loads(Path(baseline).read_text());assert b['source_sha256']==v.SOURCE and len(b['M3'])==v.N
    import mediapipe as mp
    po=mp.tasks.vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=str(pose_model)),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_poses=8)
    ho=mp.tasks.vision.HandLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=str(hand_model)),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_hands=8,min_hand_detection_confidence=.35,min_hand_presence_confidence=.35)
    cap=cv2.VideoCapture(str(source));rows=[];tiles=[];cv2.setNumThreads(1)
    def image(im):return mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(im,cv2.COLOR_BGR2RGB))
    with mp.tasks.vision.PoseLandmarker.create_from_options(po) as pd,mp.tasks.vision.HandLandmarker.create_from_options(ho) as hd:
      for f in FRAMES:
        cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,im=cap.read();assert ok and im.shape[:2]==(1372,v.W)
        stage=im[220:907].copy();g=b['M3'][f][0]
        if not g:rows.append(dict(frame=f,status='missing_guide'));continue
        x,y,X,Y=v.roi(g['xy']);crop=stage[y:Y,x:X];res=pd.detect(image(crop));cs=[]
        for i,p in enumerate(res.pose_landmarks):
            c=v.candidate(p,res.pose_world_landmarks[i],crop,x,y)
            if c is not None:cs.append(c)
        ix,reason=v.select({'M3':g['xy']},cs)
        if ix is None:rows.append(dict(frame=f,status=reason));continue
        body=cs[ix]['points'];wrists=[]
        for i,c in enumerate(cs):
            for side,j in [('L',15),('R',16)]:
                if c['points'][j] is not None:wrists.append(('M3' if i==ix else str(i),side,c['points'][j]['xy']))
        hands=[]
        for cx,cy,cX,cY in [(x,y,X,Y)]+[(max(0,int(p[0]-90)),max(0,int(p[1]-90)),min(v.W,int(p[0]+90)),min(v.H,int(p[1]+90))) for owner,side,p in wrists if owner=='M3']:
            region=stage[cy:cY,cx:cX];h,w=region.shape[:2]
            if min(h,w)<16:continue
            hr=hd.detect(image(region))
            for j,pts in enumerate(hr.hand_landmarks):
                if len(pts)!=21:continue
                xy=[[round(float(p.x*w+cx),2),round(float(p.y*h+cy),2)] for p in pts]
                if not all(0<=p[0]<v.W and 0<=p[1]<v.H for p in xy):continue
                if any(math.dist(xy[0],h['xy'][0])<12 for h in hands):continue
                world=[[float(p.x),float(p.y),float(p.z)] for p in hr.hand_world_landmarks[j]]
                hands.append(dict(xy=xy,world=world,model_side=hr.handedness[j][0].category_name))
        chosen=associate(hands,wrists);rows.append(dict(frame=f,status='candidate_unverified',body=body,hands=chosen,detected_hand_candidates=len(hands),competing_wrists=len(wrists)))
        for i,j in v.EDGES:
            if body[i] and body[j]:cv2.line(stage,tuple(map(round,body[i]['xy'])),tuple(map(round,body[j]['xy'])),(60,220,90),3)
        for side,h in chosen.items():
            color=(0,210,255) if side=='L' else (255,110,20)
            for i,j in EDGES:cv2.line(stage,tuple(map(round,h['xy'][i])),tuple(map(round,h['xy'][j])),color,2)
        if f in [0,270,350,480,660,1043]:
            tile=cv2.resize(stage,(616,344));cv2.putText(tile,f'Frame {f}: body {sum(p is not None for p in body)}/33 | hands {len(chosen)}/2',(8,22),0,.56,(255,255,255),2);tiles.append(tile)
    cap.release();assert len(rows)==len(FRAMES)
    summary=dict(frames=len(rows),body_frames=sum('body' in r for r in rows),body_points=sum(sum(p is not None for p in r.get('body',[])) for r in rows),hands=sum(len(r.get('hands',{})) for r in rows),both_hands_frames=sum(len(r.get('hands',{}))==2 for r in rows),detected_hand_candidates=sum(r.get('detected_hand_candidates',0) for r in rows))
    Path(output).write_text(json.dumps(dict(status='sample_candidates_unverified',source_sha256=v.SOURCE,baseline_sha256=v.digest(baseline),pose_model_sha256=v.digest(pose_model),hand_model_sha256=v.digest(hand_model),summary=summary,rows=rows),indent=2));assert tiles
    if len(tiles)%2:tiles.append(np.zeros_like(tiles[0]))
    assert cv2.imwrite(str(overlay),np.vstack([np.hstack(tiles[i:i+2]) for i in range(0,len(tiles),2)]));print(summary)
if __name__=='__main__':
    p=argparse.ArgumentParser();[p.add_argument('--'+x,required=True) for x in ['source','baseline','pose-model','hand-model','output','overlay']];a=p.parse_args();run(a.source,a.baseline,a.pose_model,a.hand_model,a.output,a.overlay)
