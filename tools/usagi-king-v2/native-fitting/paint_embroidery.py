"""Author the gold thread artwork and corresponding grayscale relief maps."""
import math
import random
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

DEST = Path(sys.argv[1])
N = 1536
RNG = random.Random(471)
GOLD = "#f2b846"
HIGH = "#ffe294"
LOW = "#ba6e1c"

class Artwork:
    def __init__(self, base):
        self.color = Image.new("RGB", (N, N), base)
        self.bump = Image.new("L", (N,N), 42)
        self.draw = ImageDraw.Draw(self.color)
        self.height = ImageDraw.Draw(self.bump)
    def path(self, points, width=4, color=GOLD, relief=180):
        p = [(round(x*N/1024), round(y*N/1024)) for x,y in points]
        self.draw.line(p, fill=color, width=max(1,round(width*N/1024)), joint="curve")
        self.height.line(p, fill=relief, width=max(1,round(width*N/1024)), joint="curve")
    def disc(self,x,y,rx,ry,color=GOLD, relief=190):
        b=tuple(t*N/1024 for t in (x-rx,y-ry,x+rx,y+ry))
        self.draw.ellipse(b,fill=color)
        self.height.ellipse(b,fill=relief)
    def petal(self,x,y,a,length,width,color=GOLD):
        def point(i):
            t=i*math.tau/23
            x1=length*(1-math.cos(t))*.5
            y1=math.sin(t)*width*(.36+.64*math.sin(t/2))
            return x+x1*math.cos(a)-y1*math.sin(a),y+x1*math.sin(a)+y1*math.cos(a)
        points=[point(i) for i in range(24)]
        self.path(points,2,color)
        self.path([(x,y),(x+.82*length*math.cos(a),y+.82*length*math.sin(a))],1.5,LOW,152)
    def save(self,name):
        self.color.save(DEST/(name+".png"))
        height=self.bump.filter(ImageFilter.GaussianBlur(.9))
        height.save(DEST/(name+"-height.png"))
        dy,dx=np.gradient(np.asarray(height,dtype=np.float32)/255)
        normals=np.stack((-dx*2.5,dy*2.5,np.ones(dx.shape)),axis=-1)
        normals/=np.linalg.norm(normals,axis=-1,keepdims=True)
        Image.fromarray((normals*127.5+127.5).astype(np.uint8)).save(DEST/(name+"-normal.png"))

def poly(points, n=20):
    """Catmull–Rom interpolation of drawn guides."""
    result=[]
    for i,(p1,p2) in enumerate(zip(points,points[1:])):
        p0,p3=points[max(0,i-1)],points[min(len(points)-1,i+2)]
        for j in range(n):
            t=j/n
            result.append(tuple(.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+
                          (-a+3*b-3*c+d)*t*t*t) for a,b,c,d in zip(p0,p1,p2,p3)))
    return result+[points[-1]]

def arc(x,y,rx,ry,a,b,n=80):
    return [(x+rx*math.cos(a+(b-a)*i/n),y+ry*math.sin(a+(b-a)*i/n)) for i in range(n+1)]

def cloud(a,x,y,s):
    for k in range(3):
        pts=[(x+s*(-1+2*i/60),y+s*(.28*math.cos(i*.26+k*.5)+k*.11)) for i in range(61)]
        a.path(pts,2.6,LOW if k==2 else GOLD)

def dragon():
    a=Artwork("#a70d18")
    for radius,w,c in [(493,11,LOW),(487,8,GOLD),(474,4,HIGH),(452,5,GOLD),(438,2,LOW)]:
        a.path(arc(512,512,radius,radius,0,math.tau,260),w,c)
    for i in range(180):
        ang=i*math.tau/180
        a.path([(512+r*math.cos(ang+q),512+r*math.sin(ang+q))
             for r,q in [(455,-.007),(469,.005)]],3.7,HIGH,155)
    guides=[(493,382),(621,345),(727,372),(771,449),(744,536),(643,591),
            (522,580),(400,535),(318,567),(308,660),(387,739),(531,783),
            (681,731),(718,667),(704,631),(664,625)]
    spine=poly(guides,10)
    flanks=[]
    for sign in [-1,1]:
        flank=[]
        for i,(x,y) in enumerate(spine):
            j=max(0,i-1); k=min(len(spine)-1,i+1)
            dx,dy=spine[k][0]-spine[j][0],spine[k][1]-spine[j][1]
            length=math.hypot(dx,dy)
            w=sign*(42*(1-i/len(spine))**.77+3)
            flank.append((x-dy/length*w,y+dx/length*w))
        flanks.append(flank)
    a.draw.polygon([(x*N/1024,y*N/1024) for x,y in flanks[0]+flanks[1][::-1]],fill="#bc751f")
    for flank in flanks:
        a.path(flank,6,HIGH)
    for i in range(1,len(spine)-2,3):
        x,y=spine[i]; dx,dy=spine[i+1][0]-x,spine[i+1][1]-y
        ang=math.atan2(dy,dx)
        for band in [-.72,-.32,.08,.48,.82]:
            w=band*(42*(1-i/len(spine))**.77+3)
            cx=x-math.sin(ang)*w
            cy=y+math.cos(ang)*w
            pts=[(cx+math.cos(ang+t)*9,cy+math.sin(ang+t)*9) for t in [j*.29-1.45 for j in range(11)]]
            a.path(pts,2.7,HIGH if band>0 else GOLD)
    for x,y,ex,ey in [(720,407,849,335),(704,540,838,585),(358,578,211,545),(408,747,303,801)]:
        a.path(poly([(x,y),(.74*x+.26*ex,y+45),(ex-14,ey+34),(ex,ey)]),32,LOW)
        a.path(poly([(x,y),(.74*x+.26*ex,y+45),(ex-14,ey+34),(ex,ey)]),15,GOLD)
        for j in range(5):
            theta=(j-2)*.44 + (0 if ex>x else math.pi)
            a.path(poly([(ex,ey),(ex+27*math.cos(theta),ey+28*math.sin(theta)),
                         (ex+44*math.cos(theta+.20),ey+44*math.sin(theta+.20)),
                         (ex+54*math.cos(theta+.4),ey+54*math.sin(theta+.4))]),5,HIGH)
    # Frontal dragon head, branching horns, whiskers and flame mane.
    for s in [-1,1]:
        mx=lambda x: 451+s*x
        for j in range(8):
            a.petal(mx(62-j*3),325+j*10,s*-.37 if s>0 else math.pi+.37,
                    57-j*4,8, HIGH if j%3==0 else GOLD)
        a.path(poly([(mx(28),296),(mx(58),240),(mx(75),190),(mx(59),149)]),15,LOW)
        a.path(poly([(mx(28),294),(mx(58),240),(mx(75),190),(mx(59),149)]),9,HIGH)
        for x,y in [(57,245),(73,205)]:
            a.path(poly([(mx(x),y),(mx(x+41),y-24),(mx(x+52),y-49)]),5,HIGH)
        a.path(poly([(mx(27),349),(mx(53),327),(mx(72),339),(mx(58),363),(mx(28),352)]),9,GOLD)
        a.disc(mx(49),344,8,8,HIGH); a.disc(mx(50),345,3,5,"#67210c")
        for j in (0,1):
            a.path(poly([(mx(34),390+j*10),(mx(83),403+j*8),(mx(124),382+j*14),
                         (mx(163),400+j*21),(mx(184),380+j*17)]),4,HIGH)
        for j in range(5):
            a.petal(mx(22+j*7),430-j*2,math.pi/2+s*(j-2)*.15,39-j*3,5,GOLD)
    a.path(poly([(407,384),(424,368),(451,371),(478,368),(495,384),(478,404),(451,394),(424,404),(407,384)]),9,HIGH)
    a.path(poly([(414,413),(450,427),(489,412)]),8,GOLD)
    a.disc(450,117,23,23,LOW); a.path(arc(450,117,23,23,0,math.tau),5,HIGH)
    for j in range(7):
        a.petal(450,112,-2.5+j*.28,37,5)
    for x,y,s in [(278,295,36),(725,255,42),(243,428,31),(866,458,30),(204,646,38),(802,734,42),(473,883,65),(676,857,28),(335,212,24)]:
        cloud(a,x,y,s)
    for j in range(80):
        r=RNG.uniform(315,432);t=RNG.uniform(0,math.tau)
        x,y=512+r*math.cos(t),512+r*math.sin(t)
        if y<285 or y>815 or x<217 or x>818:
            a.disc(x,y,1.9,1.9,LOW,96)
    a.save("dragon-brocade")

def branch(a,guide,width=4):
    a.path(poly(guide),width,LOW)
    a.path(poly([(x-1,y-1) for x,y in guide]),max(1,width*.55),GOLD)

def fan():
    a=Artwork("#120b10")
    def blossom(x,y,r):
        for i in range(5):
            a.petal(x,y,i*math.tau/5,r,.25*r,HIGH if i%2 else GOLD)
        for i in range(5):
            t=i*math.tau/5
            a.disc(x+4*math.cos(t),y+4*math.sin(t),1.7,1.7,HIGH)
    branch(a,[(336,690),(250,658),(178,602),(135,546),(110,471)],6)
    for x,y,ex,ey in [(238,650,161,643),(211,625,212,548),(174,600,102,586),
                       (145,563,159,488),(120,506,88,493),(135,545,98,517)]:
        branch(a,[(x,y),((x+ex)*.5,y-20),(ex,ey)],4)
        blossom(ex,ey,17 if ey>500 else 13)
        blossom((x+ex)*.5,y-25,10)
    for end in [(279,399),(346,365),(384,417),(310,488),(412,495),(256,447),(359,451)]:
        x,y=end
        branch(a,[(371,666),(339,563),(x+21,y+44),(x,y)],2.7)
        a.petal(x,y,-1.9,36,4.5,GOLD)
    for x,y,t in [(305,479,-2.3),(347,416,-1.5),(366,536,-.7)]:
        for i in range(5):
            a.petal(x,y,t+.5*i,19,4.2,HIGH)
    branch(a,[(577,661),(588,560),(602,456),(592,374)],4)
    branch(a,[(582,622),(539,573),(500,557)],3)
    branch(a,[(589,577),(629,537),(651,503)],3)
    for x,y,r in [(591,369,67),(501,553,34),(651,501,39)]:
        for band in range(3):
            count=18-band*3
            start=r*(.35-band*.10)
            for j in range(count):
                t=(j+band*.39)*math.tau/count
                a.petal(x+start*math.cos(t),y+start*math.sin(t),t+.24,r*(.69-band*.16),
                        4.5-band*.55,HIGH if band==1 else GOLD)
        a.disc(x,y,5,5,HIGH)
    for x,y,t in [(553,598,2.8),(615,564,-.2),(569,514,3.8),(628,471,-.45)]:
        for i in range(3):
            a.petal(x,y,t+(i-1)*.3,26-i*4,4,GOLD)
    for x,y,ex,ey in [(738,695,794,472),(769,704,873,512),(717,678,730,473)]:
        branch(a,[(x,y),((x+ex)*.5-3,(y+ey)*.5),(ex,ey)],6)
        for j in range(1,5):
            q=j/5
            bx=x+(ex-x)*q;by=y+(ey-y)*q
            branch(a,[(bx,by),(bx+22,by-17),(bx+39,by-18)],2)
            for k in [-1,1]:
                a.petal(bx+20,by-14,-1.52+k*.73,35-j*3,4.5,HIGH if j%2 else GOLD)
                a.petal(bx,by,-1.7+k*.72,22,3.4,GOLD)
    a.save("four-gentlemen")

dragon()
fan()
