"""Public synthetic regression for conservative wrist ROI selection."""
import copy
from extract_video import merge_wrist_roi, wrist_support, pose_regions

def pose(cx, wrists):
    p=[None]*33
    def pt(x,y,v=1):
        return {'xyz':[x,y,0.0],'visibility':v,'presence':v}
    for i,x,y in ((11,cx-.06,.3),(12,cx+.06,.3),(23,cx-.06,.55),(24,cx+.06,.55)):
        p[i]=pt(x,y)
    for j,(e,k) in enumerate(((13,15),(14,16))):
        if j<wrists:
            p[e]=pt(cx,.42);p[k]=pt(cx,.48)
    return {'normalized':p,'model_world':copy.deepcopy(p),'source_roi_xyxy':[0,0,100,100]}

def main():
    full=pose(.3,0); better=pose(.3,2); other=pose(.75,1)
    a=merge_wrist_roi([full],[better,other],100,100,4)
    assert len(a)==2 and [wrist_support(q) for q in a]==[2,1]
    assert a[0]['normalized']==better['normalized']
    assert full['normalized'][15] is None
    assert len(merge_wrist_roi([full],[pose(.3,0)],100,100,4))==1
    ambiguous=merge_wrist_roi([pose(.29,0),pose(.31,0)],[better],100,100,4)
    assert [wrist_support(q) for q in ambiguous]==[0,0]
    assert len(merge_wrist_roi([full],[other],100,100,1))==1
    boxes=pose_regions(1080,1522,True)
    assert boxes==[(0,0,1080,1522),(0,0,1080,1080),(0,442,1080,1522)]
    print('PASS: torso matched wrist recovery, ambiguity rejection, unchanged baseline landmarks, bounds')
if __name__=='__main__': main()
