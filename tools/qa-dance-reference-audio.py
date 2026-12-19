
import argparse,json,pathlib,subprocess,numpy as np
from scipy.signal import fftconvolve
S=8000
def wav(p):
 x=np.frombuffer(subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-i',str(p),'-vn','-ac','1','-ar',str(S),'-f','f32le','pipe:1']),dtype='<f4').astype('float64')
 if len(x)<2*S:raise ValueError('missing or short audio: '+str(p))
 # High-pass pre-emphasis reduces slow compressor/level effects.
 return np.diff(x,prepend=x[0])+.09*x
def window(src,y,t,seconds=1.10):
 i=round(t*S);p=y[i:i+round(S*seconds)]; p=p-p.mean(); centered=np.linalg.norm(p)
 if centered<1e-4:return None
 raw=fftconvolve(src,p[::-1],mode='valid');sq=np.r_[0,np.cumsum(src**2)];cs=np.r_[0,np.cumsum(src)]
 energy=np.maximum(0,sq[len(p):]-sq[:-len(p)]-(cs[len(p):]-cs[:-len(p)])**2/len(p))
 c=raw/(np.sqrt(energy)*centered+1e-12)
 j=int(np.argmax(c)); f=c.copy();f[max(0,j-int(.055*S)):j+int(.055*S)]=-2
 return {'game_window_s':round(t,6),'source_s':round(j/S,6),'source_minus_game_ms':round((j/S-t)*1000,2),'match':round(float(c[j]),4),'other_match':round(float(f.max()),4),'uniquely_matched':bool(c[j]>.42 and c[j]-f.max()>.035)}
def run(reference,game):
 try:
  a,b=wav(reference),wav(game); ws=[x for t in np.linspace(.2,len(b)/S-1.35,9) if (x:=window(a,b,float(t))) is not None]
  z=[x for x in ws if x['uniquely_matched']]
  times=[x['game_window_s'] for x in z]; shift=[x['source_minus_game_ms'] for x in z]
  return {'status':'constant_offset_observed' if len(z)>=6 and np.ptp(shift)<=30 else 'unverified_or_edited_audio','game_file':str(game),'reference_file':str(reference),'matched':len(z),'scanned':len(ws),'median_offset_ms':round(float(np.median(shift)),2) if len(z) else None,'observed_drift_ms_per_sec':round(float(np.polyfit(times,shift,1)[0]),3) if len(z)>=2 else None,'windows':ws,'note':'Waveform match checks audio edit and drift. It does not prove gestures on beats.'}
 except (ValueError,subprocess.CalledProcessError) as e:return {'status':'missing_or_undecodable_audio','error':str(e)}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('output',type=pathlib.Path);p.add_argument('--pair',action='append',nargs=3,required=True,metavar=('DANCE','REFERENCE','INGAME'));a=p.parse_args()
 a.output.write_text(json.dumps({name:run(ref,game) for name,ref,game in a.pair},ensure_ascii=False,indent=2),encoding='utf8')
 print(a.output)
