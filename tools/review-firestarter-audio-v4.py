# Coarse band-energy comparison only; no reference recording is committed.
import base64, subprocess, json
import imageio_ffmpeg
import numpy as np
from scipy.signal import stft
ref=np.frombuffer(base64.b64decode("8u7Izsbp9TYQBOn39dPfzvD49+n2BvX7CSQYExLdMPwB+hUf/hQMJwT33AgsAwDlHRUC/Pwz8/jz0fsiGC0MHBslFeyIz+gY9u729ebE9/PU5NLi2uXV1tHs0d/a5eDW2dvb0eHl8Oba6f/3OAz//OnU1/PsKwr/7M3QvefwLhYJ7Pb32NzP5vv38O8D/fUFFiUREO4gAv76Bi3+Ew0gC/vf+DIHA+oIIAP8ASz4+PQCIfYB9yEJDRDdLvoHGRkX/g0DLvwLERIbCA7xMgT6+esuCBD0DAQNJh8wEioiKhMdJCsyDi0mMx4cKCE1EB8iGCgRGxotDtEa8dcH6PMUGQccDO8IAxT38vYH4A4R/B4DAPYQC80F6fD4IcLB9+0E2+jRH+bHHhAfwd4V6gXyCRTc3xQkCBkmEhD74Iirtfne7gcFBvsZDvMJBgcTHgIQEAQeIRHu/xAZEwQODggNDSAZCughCAYE5wb6CQUb+hQAyBTj9wocAh0I+v8FGvbqAwLkAhX7Gg/59QsW0gPl8O4d3bjx9APW6M4O/skQDyzLxBzrCu4DGhzg+hEBANv6+Mrx4PcBFqvYIO0F3/8TLNvkGBMk4OwS+hIYLSEaJjgzBRT9EyQZ6gMJDCATHiYj8Q4oJBwEIhUnAxsoDQ3/vO/fxxEH0/8J9AH3+R/yKCIY/yMvIjINA+/w1+jywAMQFfD+ssr80f0JKBAV0dcRGAzE5hXzBRsyHezV/CET7A81HhXgiMPlCP318wwLG/QR7/ft5f4B9/v53Q8cHO304/UE+A31BQsqLRoN5g/9+ujcEf3Y7hPm7uu+CRPY9gvwAu79GvoeKhQJFDQhMhUB/ura4frAAQYc8vXGvfze9P0oCxbk1AUZF8zQHfAFFy4iJgoNF/3wvuzo1foUFuT7qtD2zAUTF+kIFPASAA4iHA4EGS84MyUmKiUFB/ULDCkRGhH/FA0QFxPp7yABCuz//CoI7xQyHRXI4vznGvDp+/rkHPLmF/QQBRkCFvAzOh8Y+fbrCxzb9doTCxqu2Sjh9OENB/TI2yv/78v1IAH8AR4VBPccIxn1KRsTFN+ItdTp+PME7eDj2vXZ2tDg4Q7v4QLl9/D/4Pb4Evfo9wsBCz80EgX9CfD07/UK7ezZDdLk9eQi++7v/d8Z+uMY7hMEGAEU+SE7KBcC9PD8KNoB0wkKIMDEKPPr3wAN793MJAn3yuEq/gIDFRM6FBss+/fmFwLe3PAbEwSg4ybg7u8e/hIF3CDnGREGEgAaDCghKSgjLB8l/SsnGw8kNxAI/x4TCxDwJgIHACQaJRTyMhQVEsk="),dtype=np.int8).reshape(4,248).astype(float)/30
raw=subprocess.check_output([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-i','world/assets/firestarter/FIRESTARTER_16s.m4a','-vn','-ac','1','-ar','8000','-f','s16le','-'])
x=np.frombuffer(raw,dtype='<i2').astype(float)
f,t,z=stft(x,8000,nperseg=512,noverlap=432)
a=np.log1p(abs(z))
bands=np.array([a[(f>=lo)&(f<hi)].mean(axis=0) for lo,hi in zip([70,250,750,2000],[250,750,2000,4000])])
b=bands[:,:bands.shape[1]//10*10].reshape(4,-1,10).mean(axis=2)
def score(x,y):
 x=x-x.mean(axis=1,keepdims=True);y=y-y.mean(axis=1,keepdims=True)
 x=x/(x.std(axis=1,keepdims=True)+1e-8);y=y/(y.std(axis=1,keepdims=True)+1e-8)
 return float(np.sum(x*y)/(np.linalg.norm(x)*np.linalg.norm(y)+1e-8))
matches=[]
for lag in range(-30,180):
 lo=max(0,-lag);hi=min(b.shape[1],ref.shape[1]-lag)
 if hi-lo<100:continue
 matches.append((score(b[:,lo:hi],ref[:,lo+lag:hi+lag]),lag,hi-lo))
matches.sort(reverse=True)
best=matches[0];second=next((m for m in matches if abs(m[1]-best[1])>3),None)
windows=[]
for i in range(0,b.shape[1]-39,40):
 local=[]
 for lag in range(-30,220):
  if i+lag<0 or i+lag+40>ref.shape[1]:continue
  local.append((score(b[:,i:i+40],ref[:,i+lag:i+lag+40]),lag))
 local.sort(reverse=True);windows.append({'audioStart':i/10,'score':local[0][0],'offset':local[0][1]/10})
report={'resolutionSeconds':.1,'bestScore':best[0],'normalRecordingOffset':best[1]/10,'overlapSeconds':best[2]/10,'alternative':second,'windows':windows,'note':'candidate only; repeated phrase and playback seeks may confound. Do not automatically retime.'}
print(json.dumps(report,indent=2))
with open('audio-alignment-review.json','w') as out: json.dump(report,out,indent=2)

# Fine transient evidence around authored five accents. Never auto-shift poses.
flux=np.maximum(0,np.diff(a,axis=1)).mean(axis=0)
beats=[]
for cue in [6.87,7.18,7.53,7.79,8.01]:
 ids=np.where((t[1:]>=cue-.10)&(t[1:]<=cue+.10))[0]
 idx=ids[np.argmax(flux[ids])]
 beats.append({'authored':cue,'localTransient':round(float(t[idx+1]),3),'delta':round(float(t[idx+1]-cue),3),'strength':float(flux[idx])})
report['localTransientCandidates']=beats
print('LOCAL TRANSIENTS '+json.dumps(beats))
with open('audio-alignment-review.json','w') as out: json.dump(report,out,indent=2)
