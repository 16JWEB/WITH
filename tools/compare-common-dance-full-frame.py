
"""Compare WITH actual live-rig sampled trajectories. No network; use existing OpenCV/FFmpeg."""
import argparse, json, math, pathlib, subprocess
import cv2
import numpy as np

E=[('pelvis','chest'),('chest','neck'),('neck','head')]
for s in 'LR':
 E += [('chest','upperArm'+s),('upperArm'+s,'lowerArm'+s),('lowerArm'+s,'hand'+s),
 ('pelvis','thigh'+s),('thigh'+s,'shin'+s),('shin'+s,'foot'+s),('foot'+s,'toe'+s)]
DANCE={'arrest2':'ARREST','firestarter':'FIRESTARTER','duet-a':'NEON A','duet-b':'NEON B'}
def load(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def enc(path,w,h,gpu):
 return subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{h}','-r','30','-i','pipe:0','-vf','format=yuv420p','-c:v','h264_nvenc' if gpu else 'libx264','-preset','p4' if gpu else 'fast','-movflags','+faststart',str(path)],stdin=subprocess.PIPE)
def paint(T,a,b,t,tag,s,h):
 C=np.full((600,1080,3),19,dtype=np.uint8)
 scale=208/max(s,.3)
 cv2.putText(C,f'{T}   {t:05.2f}s   {tag}',(14,30),0,.61,(231,236,249),1,cv2.LINE_AA)
 for i,(title,xsign,axis) in enumerate([('Front',1,0),('Side',1,2),('Rear',-1,0)]):
  for j,F in enumerate([a,b]):
   x0=i*360+180;y0=j*266+264
   cv2.putText(C,('BEFORE' if j==0 else 'AFTER')+' / '+title,(i*360+12,j*266+58),0,.57,(255,197,113) if j==0 else (99,219,171),1,cv2.LINE_AA)
   cv2.line(C,(i*360+12,y0),((i+1)*360-12,y0),(70,70,74),1)
   cv2.line(C,((i+1)*360-1,j*266+43),((i+1)*360-1,j*266+266),(32,36,45),1)
   p=F['p']; root=p.get('pelvis',[0,0,0]); org=h if i==1 else 0
   def pos(k):return round(x0+xsign*(p[k][axis]-org)*scale),round(y0-p[k][1]*scale)
   for k,n in E:
    if k in p and n in p:
     cv2.line(C,pos(k),pos(n),(186,185,252) if n.endswith('R') else (150,215,237),3,cv2.LINE_AA)
   for k in p:
    contact=k.startswith('foot') and F['contact'][0 if k.endswith('L') else 1]
    cv2.circle(C,pos(k),5 if contact else 3,(63,233,136) if contact else (246,232,206),-1,cv2.LINE_AA)
   sole=F.get('soles',[None,None]);sm=' / '.join('--' if x is None else f'{x*1000:+.0f}' for x in sole)
   cv2.putText(C,f'Sole: {sm} mm',(i*360+12,y0+19),0,.43,(179,185,199),1,cv2.LINE_AA)
 cv2.putText(C,'Actual game-rig joints | fixed orthographic views | proxy flags are review cues, not final quality scores',(14,586),0,.53,(178,186,200),1,cv2.LINE_AA)
 return C
def data(r,d):
 p=d/r['poseFile']; return load(p)['frames']
def spans(c,duration):
 peaks=[]
 for n,v in c.get('issues',{}).items():
  if v['peak']:peaks.append((v['peak']['time'],n))
 out=[(0,'opening')]
 for t,n in peaks:
  if all(abs(t-q)>1.45 for q,k in out):out.append((t,n))
 return out[:5]
def render(src,dst,cmp,name,out,gpu):
 frames0=data(src,cmp[0]);frames1=data(dst,cmp[1]); ff0=src['scan']['fps'];ff1=dst['scan']['fps']
 T=DANCE[dst['id']]+' / '+dst['avatar'];scale=max(src['height'],dst['height'],.3)
 duration=min(src['scan']['duration'],dst['scan']['duration'])
 f=enc(out,1080,600,gpu)
 try:
  for t,tag in spans(dst,duration):
   left=max(0,t-.7); n=max(1,round((min(duration,t+1.1)-left)*30))
   for i in range(n):
    u=left+i/30
    a=frames0[min(len(frames0)-1,round(u*ff0))];b=frames1[min(len(frames1)-1,round(u*ff1))]
    f.stdin.write(paint(T,a,b,u,tag,scale,0).tobytes())
 finally:
  f.stdin.close()
 if f.wait()!=0:raise RuntimeError('ffmpeg comparison render failed: '+name)

def compare_samples(before,after):
 if len(before)!=len(after):return {'status':'frame_count_changed'}
 mm=[]; sole=[]
 for i,(b,a) in enumerate(zip(before,after)):
  if abs(b['t']-a['t'])>1e-6 or b['p'].keys()!=a['p'].keys():return {'status':'time_or_mapping_changed','first_frame':i}
  mm.extend(1000*float(np.linalg.norm(np.array(b['p'][k])-np.array(a['p'][k]))) for k in b['p'])
  sole.extend(1000*abs(x-y) for x,y in zip(b['soles'],a['soles']) if x is not None and y is not None)
 return {'status':'measured','joint_samples':len(mm),'joint_p95_mm':round(float(np.quantile(mm,.95)),4) if mm else None,'joint_max_mm':round(max(mm),4) if mm else None,'sole_p95_mm':round(float(np.quantile(sole,.95)),4) if sole else None,'sole_max_mm':round(max(sole),4) if sole else None}

def main():
 p=argparse.ArgumentParser();p.add_argument('before',type=pathlib.Path);p.add_argument('after',type=pathlib.Path);p.add_argument('out',type=pathlib.Path);p.add_argument('--gpu',action='store_true');p.add_argument('--reuse-video',action='store_true');a=p.parse_args()
 a.out.mkdir(parents=True,exist_ok=True);before=load(a.before/'audit.json');after=load(a.after/'audit.json')
 x={(c.get('id'),c.get('avatar')):c for c in before['runs']};rows=[]
 for d in after['runs']:
  k=(d.get('id'),d.get('avatar'));b=x.get(k)
  if not b or b.get('error') or d.get('error'): rows.append({'id':k,'status':'unverified','error':d.get('error') or (b or {}).get('error')});continue
  n=d['id']+'__'+d['avatar']; video=a.out/(n+'.mp4')
  changed={k: [b['issues'].get(k,{}).get('count',0),d['issues'].get(k,{}).get('count',0)] for k in sorted(set(b['issues'])|set(d['issues']))}
  stable=(a.before/b['poseFile']).read_bytes()==(a.after/d['poseFile']).read_bytes()
  row={'id':k,'frames':[b['scan']['frames'],d['scan']['frames']],'diagnostic_frame_counts':changed,'byte_equal_pose_and_sole_file':stable,'sample_delta':compare_samples(data(b,a.before),data(d,a.after)),'video':video.name}
  if not (a.reuse_video and video.is_file() and video.stat().st_size>0):render(b,d,(a.before,a.after),n,video,a.gpu)
  rows.append(row); print(n,row['frames'],stable,flush=True)
 (a.out/'compare.json').write_text(json.dumps({'before':before['rev'],'after':after['rev'],'combos':rows,'quality':'diagnostic only; sampled skeletons and clearance proxies, verify surface and musical beats separately'},indent=2),encoding='utf-8')
 if len([x for x in rows if x.get('video')])!=16:raise SystemExit('Comparison is incomplete')
if __name__=='__main__':main()
