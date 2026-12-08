"""Private source clock preflight. No pose inference, uploads or release approval."""
import argparse, hashlib, json, subprocess
from fractions import Fraction
from pathlib import Path

EXPECTED = '7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'

def digest(p):
    with p.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

def probe(p, *args):
    return json.loads(subprocess.check_output(['ffprobe','-v','error',*args,'-of','json',str(p)]))

def packets(p):
    rows = probe(p,'-select_streams','a:0','-show_packets','-show_data_hash','sha256','-show_entries','packet=pts,dts,duration,data_hash,side_data_list')['packets']
    return [(r['pts'],r['dts'],r['duration'],r['data_hash'],r.get('side_data_list',[])) for r in rows]

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source',type=Path); ap.add_argument('output',type=Path)
    a=ap.parse_args(); src=a.source.resolve(); out=a.output.resolve()
    if digest(src)!=EXPECTED: raise ValueError('source SHA256 mismatch')
    streams=probe(src,'-show_streams')['streams']; v=next(s for s in streams if s['codec_type']=='video'); au=next(s for s in streams if s['codec_type']=='audio')
    assert (v['width'],v['height'],v['r_frame_rate'],v['nb_frames'])==(1232,1372,'30/1','1236')
    assert (au['codec_name'],au['sample_rate'],au['channels'])==('aac','48000',2)
    assert Fraction(v['duration'])==Fraction(206,5) and Fraction(au['duration'])==Fraction(5152,125)
    assert Fraction(v['start_time'])==Fraction(au['start_time'])==0
    frames=probe(src,'-select_streams','v:0','-show_frames','-show_entries','frame=best_effort_timestamp')['frames']
    pts=[int(f['best_effort_timestamp'])*Fraction(v['time_base']) for f in frames]
    assert len(pts)==1236 and all(t==Fraction(i,30) for i,t in enumerate(pts))
    before=packets(src)
    out.mkdir(parents=True,exist_ok=False); audio=out/'audio.m4a'
    subprocess.run(['ffmpeg','-v','error','-nostdin','-n','-i',str(src),'-map','0:a:0','-vn','-c:a','copy',str(audio)],check=True)
    after=packets(audio); copied=probe(audio,'-show_streams')['streams'][0]
    assert before==after, 'audio packet payload or timing changed'
    assert copied['time_base']==au['time_base'] and Fraction(copied['start_time'])==0 and Fraction(copied['duration'])==Fraction(au['duration'])
    with (out/'timeline.jsonl').open('x') as f:
        for i in range(4944):
            left=i//4; right=min(left+1,1235)
            f.write(json.dumps({'sample':i,'time_ticks':i,'clock_hz':120,'left_frame':left,'right_frame':right,'alpha_quarters':i%4 if left!=right else 0,'source_tail_hold':left==right and i%4!=0,'pose_status':'unavailable'},separators=(',',':'))+'\n')
    assert digest(src)==EXPECTED
    report={'status':'source_clock_verified_pose_not_ready','frames':len(pts),'samples':4944,'clock_hz':120,'video_seconds':v['duration'],'audio_seconds':au['duration'],'stream_start_offset_seconds':0,'aac_packets_identical':len(before),'aac_priming_samples':before[0][4][0]['skip_samples'],'audio_sha256':digest(audio),'tail_hold_samples':3,'pose_samples_verified':0,'limitations':['Stream timestamps verified; musical beat and movement sync not evaluated.','Timeline contains no reconstructed pose; final three subframes have no following source frame.']}
    (out/'report.json').write_text(json.dumps(report,indent=2)+'\n'); print(json.dumps(report,indent=2))

if __name__=='__main__': main()
