"""Local-only V8 hand re-inference; atomic 30-frame chunks; no ground truth claims."""
import argparse
import hashlib
import json
import os
import tempfile
from pathlib import Path


def sha(p):
    with Path(p).open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def save_chunk(root, identity, start, end, rows):
    if [r['frame'] for r in rows] != list(range(start, end)):
        raise ValueError('incomplete chunk')
    payload = json.dumps(rows, allow_nan=False, separators=(',', ':'))
    body = dict(identity=identity, start=start, end=end, rows=rows,
                rows_sha256=hashlib.sha256(payload.encode()).hexdigest())
    with tempfile.NamedTemporaryFile(mode='w', dir=root, delete=False) as f:
        tmp = Path(f.name)
        try:
            json.dump(body, f, allow_nan=False, separators=(',', ':'))
            f.flush(); os.fsync(f.fileno())
            os.replace(tmp, root / f'{start:06d}.json')
        finally:
            tmp.unlink(missing_ok=True)


def read_chunk(root, identity, start, end):
    p = root / f'{start:06d}.json'
    if not p.exists():
        return None
    body = json.loads(p.read_text())
    rows = body['rows']
    payload = json.dumps(rows, allow_nan=False, separators=(',', ':'))
    if (body['identity'] != identity or body['start'] != start or body['end'] != end
            or [r['frame'] for r in rows] != list(range(start, end))
            or body['rows_sha256'] != hashlib.sha256(payload.encode()).hexdigest()):
        raise ValueError('checkpoint mismatch: ' + p.name)
    return rows


def self_test():
    with tempfile.TemporaryDirectory() as d:
        root = Path(d); identity = {'synthetic': True}
        assert read_chunk(root, identity, 0, 30) is None
        rows = [{'frame': i, 'hands': []} for i in range(30)]
        save_chunk(root, identity, 0, 30, rows)
        assert read_chunk(root, identity, 0, 30) == rows
        assert read_chunk(root, identity, 30, 60) is None
        for args in [(root, {}, 0, 30), (root, identity, 0, 29)]:
            try: read_chunk(*args)
            except ValueError: pass
            else: raise AssertionError('accepted wrong checkpoint')
        try: save_chunk(root, identity, 30, 60, rows)
        except ValueError: pass
        else: raise AssertionError('accepted wrong frame range')
        save_chunk(root, identity, 600, 603, [{'frame': i} for i in range(600, 603)])
        assert len(read_chunk(root, identity, 600, 603)) == 3
        p = root / '000000.json'; data = json.loads(p.read_text()); data['rows'][0]['hands'] = [1]; p.write_text(json.dumps(data))
        try: read_chunk(root, identity, 0, 30)
        except ValueError: pass
        else: raise AssertionError('accepted corrupt checkpoint')
    print('PASS: resume, identity, coverage, final partial chunk, corruption (synthetic only)')


def run(a):
    import fcntl
    import cv2
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    from independent_v5 import load, Model, hand_evidence, hand_evidence_v8_rgb, hand_box
    from refine_hands import make_slots, roi_image, merge, assign
    from extract_video import points, remap_pose
    from v6_hand import PeCLR, evidence, mirror_candidates, select_v8_candidate
    m, base, raw, old_hands, _, _, _, w, h = load(a.source, a.v3, a.v4)
    if a.frames < 1 or a.stop_after_chunks < 0:
        raise ValueError('invalid frame/chunk limit')
    if len(base) != a.frames or set(raw) != set(range(a.frames)):
        raise ValueError('source frame coverage mismatch')
    root = a.output.resolve()
    if root.is_relative_to(Path(__file__).resolve().parents[2]):
        raise ValueError('private output must be outside checkout')
    models = {'mp': a.mp, 'rtm': a.rtm, 'peclr': a.peclr}
    hashes = {k: sha(v) for k,v in models.items()}
    if hashes != {'mp': a.mp_sha256, 'rtm': a.rtm_sha256, 'peclr': a.peclr_sha256}:
        raise ValueError('model hash mismatch')
    identity = dict(source=m['source_sha256'], baseline=sha(a.v4/'pipeline-report.json'), models=hashes,
                    code={p.name: sha(p) for p in sorted(Path(__file__).parent.glob('*.py'))}, frames=a.frames, rtm_rgb_roi=a.rtm_rgb_roi)
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (root/'run.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        cv2.setNumThreads(1)
        hm = Model(a.rtm, 256, 256, 21); pm = PeCLR(a.peclr)
        opts = vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(a.mp),delegate=BaseOptions.Delegate.CPU),running_mode=vision.RunningMode.IMAGE,num_hands=2)
        cap = cv2.VideoCapture(str(a.source)); cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0)
        summary = dict(frames=0, slots=0, old_mp=0, fresh_mp=0, mp_recovered=0, mp_lost=0, rtm_confirmed=0, rtm_rgb_confirmed=0, peclr_corroborated=0, three_model_joints=0, selected_diagnostics=0, reused_chunks=0, new_chunks=0)
        try:
            with vision.HandLandmarker.create_from_options(opts) as det:
                for start in range(0, a.frames, 30):
                    end = min(start+30, a.frames); rows = read_chunk(root, identity, start, end); new = rows is None
                    if new: rows = []
                    for i in range(start,end):
                        ok, frame = cap.read()
                        if not ok or frame.shape[:2] != (h,w): raise ValueError('decode mismatch')
                        if not new: continue
                        slots = make_slots(raw[i],w,h)
                        pool = []
                        for s in slots:
                            for factor in (1., 1.5, 2.):
                                roi = roi_image(frame,s,factor)
                                if roi is None: continue
                                tile, box = roi
                                result = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(tile,cv2.COLOR_BGR2RGB)))
                                if not len(result.hand_landmarks)==len(result.hand_world_landmarks)==len(result.handedness): raise ValueError('incomplete MP output')
                                for n, m3, side in zip(result.hand_landmarks,result.hand_world_landmarks,result.handedness):
                                    pool.append(dict(normalized=remap_pose(points(n,21),box,w,h),model_world=points(m3,21),handedness=[dict(label=c.category_name,score=float(c.score)) for c in side],source_roi_xyxy=list(box),roi_factor=factor,inference_source='fresh_wrist_roi'))
                        fresh = {(x['owner_track_id'],x['owner_pose_side']):x for x in assign(slots,merge(pool,w,h),w,h)}
                        hands = []
                        for s in slots:
                            k=(s['track_id'],s['side']); old=old_hands.get((i,*k)); obs=fresh.get(k)
                            r=hand_evidence(hm,frame,s,slots,obs,w,h)
                            rgb_review=hand_evidence_v8_rgb(hm,frame,s,slots,obs,w,h) if a.rtm_rgb_roi else None
                            box=hand_box(s,obs,w,h)
                            chosen=rgb_review if rgb_review is not None and rgb_review['status']=='independent_2d_candidate' else r
                            p=evidence(pm,frame,box,s,slots,obs,chosen,w,h)
                            candidates=mirror_candidates(pm,frame,box,s,slots,obs,w,h)
                            hands.append(dict(track_id=k[0],side=k[1],old_mp=old is not None,fresh_mp=obs is not None,mp_observation=obs,rtm=r,rtm_rgb_review=rgb_review,peclr_rtm_source='rgb_roi' if chosen is rgb_review else 'legacy',peclr=p,v8_candidates=candidates,selected_diagnostic=select_v8_candidate(candidates)))
                        rows.append(dict(frame=i,source_pts_seconds=base[i]['source_pts_seconds'],hands=hands))
                    if new:
                        save_chunk(root,identity,start,end,rows)
                        summary['new_chunks']+=1
                    else: summary['reused_chunks']+=1
                    for row in rows:
                        summary['frames']+=1
                        for x in row['hands']:
                            summary['slots']+=1; summary['old_mp']+=x['old_mp']; summary['fresh_mp']+=x['fresh_mp']
                            summary['mp_recovered']+=bool(x['fresh_mp'] and not x['old_mp'])
                            summary['mp_lost']+=bool(x['old_mp'] and not x['fresh_mp'])
                            summary['rtm_confirmed']+=x['rtm']['status']=='independent_2d_candidate'
                            summary['rtm_rgb_confirmed']+=bool(x.get('rtm_rgb_review') and x['rtm_rgb_review']['status']=='independent_2d_candidate')
                            summary['peclr_corroborated']+=x['peclr']['status']=='corroborated_model_local_candidate'
                            if (x['rtm_rgb_review'] if x.get('peclr_rtm_source')=='rgb_roi' else x['rtm'])['status']=='independent_2d_candidate' and x['peclr']['status']=='corroborated_model_local_candidate':
                                summary['three_model_joints']+=sum(j['status']=='three_model_2d_agreement' for j in x['peclr']['joint_review_v7'])
                            summary['selected_diagnostics']+=x['selected_diagnostic'] is not None
                    print(json.dumps(dict(summary, complete=end==a.frames, physical_depth_verified=False)),flush=True)
                    if a.stop_after_chunks and summary['new_chunks']>=a.stop_after_chunks and end<a.frames:
                        if sha(a.source)!=identity['source']: raise ValueError('source changed')
                        return
                if cap.read()[0]: raise ValueError('unexpected additional frame')
            if sha(a.source)!=identity['source'] or any(sha(v)!=hashes[k] for k,v in models.items()): raise ValueError('inputs changed')
        finally: cap.release()


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test',action='store_true')
    for k in ('source','v3','v4','mp','rtm','peclr','output'): p.add_argument('--'+k,type=Path)
    for k in ('mp','rtm','peclr'): p.add_argument('--'+k+'-sha256')
    p.add_argument('--frames',type=int,default=603)
    p.add_argument('--stop-after-chunks',type=int,default=0,help='Stop cleanly after N newly saved chunks; 0 runs all')
    p.add_argument('--rtm-rgb-roi',action='store_true',help='Store independent paired RGB evidence alongside legacy RTMPose; new checkpoint identity')
    a=p.parse_args()
    if a.self_test: self_test(); return
    if any(getattr(a,k) is None for k in ('source','v3','v4','mp','rtm','peclr','output','mp_sha256','rtm_sha256','peclr_sha256')): p.error('local source, V3/V4, three model files and SHA256s, output required')
    run(a)


if __name__=='__main__': main()
