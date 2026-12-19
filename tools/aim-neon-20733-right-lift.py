"""Aim the observed NEON right knee more screenward in its first 20.7s lift."""
import hashlib,json,pathlib as P,struct
import numpy as np
def ease(t,a,b):
    u=np.clip((t-a)/(b-a),0,1)
    return u*u*u*(10+u*(6*u-15))
marks=[12,14,18,19,20]  # own right knee, ankle and foot only
report=[]
for role,amount in [('a',24.),('b',14.)]:
    p=P.Path(f'world/assets/motion/duet-{role}-walkoff-023.motion')
    raw=p.read_bytes()
    assert struct.unpack('<4sIHH',raw[:12])==(b'WDC2',1486,60,70)
    old=np.frombuffer(raw[12:],'<i2').reshape(-1,70,3)
    q=old.astype(float); t=np.arange(len(q))/60
    theta=np.deg2rad(amount)*ease(t,20.41,20.645)*(1-ease(t,20.735,20.875))
    angular=np.column_stack((np.cos(theta),np.sin(theta)))
    h=q[:,marks]-q[:,10:11];cx,sx=angular[:,0:1],angular[:,1:2]
    q[:,marks,0]=q[:,10:11,0]+cx*h[:,:,0]+sx*h[:,:,2]
    q[:,marks,2]=q[:,10:11,2]-sx*h[:,:,0]+cx*h[:,:,2]
    z=np.rint(q).astype('<i2')
    assert np.array_equal(z[:,:,1],old[:,:,1]) and np.array_equal(z[:,[i for i in range(70) if i not in marks]],old[:,[i for i in range(70) if i not in marks]])
    rows=np.flatnonzero(np.any(z!=old,axis=(1,2)))
    assert rows[0]>=1225 and rows[-1]<=1253
    k=1244
    def r(x):return np.round(x/1e4,4).tolist()
    data=raw[:12]+z.tobytes()
    p.write_bytes(data)
    def lengths(data):
        a=data[:,[10,12,14,19]].astype(float)/1e4
        return np.linalg.norm(np.diff(a,axis=1),axis=2)
    report.append(dict(role=role,sha=hashlib.sha256(data).hexdigest(),
         binaryDiffFrames=[int(rows[0]),int(rows[-1])],nFrame=len(rows),peakYawDeg=amount,
         thigh20733Before=r(old[k,12]-old[k,10]),thigh20733After=r(z[k,12]-z[k,10]),boneLengthQuantizationMax=float(np.max(np.abs(lengths(z)-lengths(old)))), supportAndLandingsUntouched=True))
print(json.dumps(report,indent=2))
