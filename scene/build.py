"""Builds the cabin and writes site/assets/cabin.glb.  Run: .venv-blender/bin/python scene/build.py [--no-ao]"""
import sys, os, time, json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from geo import *
from props import *
from robot import robot
import lamplight, walls
HERE=os.path.dirname(os.path.abspath(__file__)); t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
W,Y0,Y1,H,RIDGE=3.6,-5.6,3.2,2.7,4.5          # half width, front, back wall, wall height, ridge
WC=(.35,2.0); WR=1.5                           # window centre (x,z), radius
U=R.uniform
FY=-1.63                                       # the front truss stands in line with the nook's corner post
# ---------------------------------------------------------------- shell
y=Y0; row=0
for i in range(27):                            # floor planks run toward the window
    x=-W+(i+.5)*2*W/27; yy=Y0-U(0,1.5)
    while yy<Y1:
        l=U(1.4,3.2); e=min(yy+l,Y1); n=max(1,round((e-yy)/.35)); z=U(-.006,.006); g=.004; t=R.random(); p=R.random(); hw=W/27-g
        sheet('floor',lambda u,v:(x-hw+2*hw*u,yy+g+(e-yy-2*g)*v,z),1,n,uv=lambda u,v:(v*(e-yy)+p*9,u*2*hw+i),smooth=False,pid=p,tint=t); yy=e
box('dark',(0,-1.2,-.06),(2*W,9,.08))
def bump(p,a=.03): return a*noise.noise(V(p)*1.3)+a*.4*noise.noise(V(p)*4)
def gable(a):                                  # distance from window centre to the gable outline along angle a
    dx,dz=cos(a),sin(a); best=99
    for (x1,z1),(x2,z2) in zip(O,O[1:]+O[:1]):
        ex,ez=x2-x1,z2-z1; det=dx*-ez+dz*ex
        if abs(det)<1e-9: continue
        rx,rz=x1-WC[0],z1-WC[1]; t=(rx*-ez+rz*ex)/det; s=(dx*rz-dz*rx)/det
        if t>0 and -1e-6<=s<=1+1e-6: best=min(best,t)
    return best
O=[(-W,0),(W,0),(W,H),(0,RIDGE),(-W,H)]
angs=sorted([i*tau/240 for i in range(240)]+[math.atan2(z-WC[1],x-WC[0])%tau for x,z in O])
def back(u,v):
    a=angs[round((1-u)*len(angs))%len(angs)]; r=WR+(gable(a)-WR)*v; p=(WC[0]+cos(a)*r,Y1,WC[1]+sin(a)*r); return (p[0],Y1-bump(p)*min(1,v*4),p[2])
sheet('plaster',back,len(angs),30,pid=.11,tint=.5)        # a fine grid to bake the light on: walls.py thins it afterwards
band('stone',WR,WR+.02,.5,(WC[0],Y1+.25,WC[1]),(H90,0,0),pid=.13)
for s in(-1,1):                                # side walls; the left one opens into the bed nook
    NY,NZ=(-1.55,1.15),(.0,1.56)
    ys=sorted(set([Y0+(Y1-Y0)*i/90 for i in range(91)]+(list(NY) if s<0 else []))); zs=sorted(set([H*i/28 for i in range(29)]+([NZ[1]] if s<0 else []))); at_={}; vs=[]; fs=[]; us=[]
    for j in range(len(zs)-1):                 # neighbouring squares share their corners, so that the light and the baked shade run on from one to the next
        for i in range(len(ys)-1):
            if s<0 and ys[i]>=NY[0]-1e-6 and ys[i+1]<=NY[1]+1e-6 and zs[j+1]<=NZ[1]+1e-6: continue
            q=[(ys[i],zs[j]),(ys[i+1],zs[j]),(ys[i+1],zs[j+1]),(ys[i],zs[j+1])]; q=q if s<0 else q[::-1]
            for a,b in q:
                if (a,b) not in at_: at_[a,b]=len(vs); vs.append((s*(W-bump((s*W,a,b))*(0 if (s<0 and NY[0]-.1<a<NY[1]+.1 and b<NZ[1]+.18) else 1)),a,b))
            fs.append(tuple(at_[p] for p in q)); us.append(q)
    emit('plaster',vs,fs,us,True,pid=.12+s*.01,tint=.5)
    # wainscot of fitted stones
    x=Y0
    while x<Y1-.05:
        w=U(.28,.6); e=min(x+w,Y1)
        if not(s<0 and x+w/2>NY[0]-.2 and x+w/2<NY[1]+.2):
            z=0
            for hh in (U(.2,.3),U(.16,.26)): 
                box('stone',(s*(W-.02),(x+e)/2,z+hh/2),(.2+U(0,.06),e-x-.015,hh-.015),j=.012); z+=hh
        x=e
    box('trim',(s*(W-.06),(Y0+Y1)/2,.585),(.2,Y1-Y0,.07)) if s>0 else [box('trim',(-W+.06,(a+b)/2,.585),(.2,b-a,.07)) for a,b in((Y0,NY[0]-.12),(NY[1]+.12,Y1))]
    sheet('frieze',lambda u,v:(s*(W-.045),(Y0+(Y1-Y0)*u),H-.5+.32*v),24,1,uv=lambda u,v:(u*9,v),smooth=False,tint=.5)
    for z in(H-.52,H-.16): box('trim',(s*(W-.04),(Y0+Y1)/2,z),(.12,Y1-Y0,.05))
for s in(-1,1):                                # back wall: stones at the foot
    x=-W if s<0 else 1.35
    while x<(-.65 if s<0 else W):
        e=min(x+U(.3,.55),-.65 if s<0 else W); z=0
        for hh in(U(.2,.3),U(.16,.26)): box('stone',((x+e)/2,Y1-.02,z+hh/2),(e-x-.015,.2+U(0,.05),hh-.015),j=.012); z+=hh
        x=e
box('stone',(WC[0],Y1-.05,.16),(2.1,.36,.3),j=.01)
# roof
slope=math.atan2(RIDGE-H,W); SL=math.hypot(W+.3,(W+.3)*math.tan(slope))
for s in(-1,1):
    N=15
    for i in range(N):
        d=(i+.5)/N*SL; p=R.random(); hw=SL/N/2-.004; k=0; yy=Y0-U(0,1)
        while yy<Y1:
            e=min(yy+U(1.5,3.5),Y1); pid=R.random(); tt=R.random()
            def f(u,v): dd=d+(2*u-1)*hw*-s; return (s*cos(slope)*dd,yy+.003+(e-yy-.006)*v,RIDGE-sin(slope)*dd+.0)
            sheet('roof',f,1,max(1,round((e-yy)/.5)),uv=lambda u,v:(v*(e-yy)+p*9,u*2*hw+i),smooth=False,pid=pid,tint=tt); yy=e
    for yy in(-4.4,-2.9,.1,2.95):               # rafters; at FY and 1.6 the iron arches do the work
        box('beam',(s*cos(slope)*SL/2,yy,RIDGE-sin(slope)*SL/2-.09),(SL,.16,.17),(0,s*slope,0),j=.008)
    box('beam',(s*1.75,(Y0+Y1)/2,RIDGE-1.75*math.tan(slope)-.27),(.17,Y1-Y0,.19),(0,s*slope,0),j=.01)
box('beam',(0,(Y0+Y1)/2,RIDGE-.14),(.24,Y1-Y0,.28),j=.01)
for yy in(FY,1.6): 
    box('beam',(0,yy,3.14),(3.96,.2,.24),j=.008); box('beam',(0,yy,3.83),(.17,.17,1.2),j=.008)
    for x in(-1.9,1.9,0): 
        box('arch',(x,yy,3.13),(.34,.24,.3)); [ball('brass',(x+dx,yy-.125,3.13+dz),.022,8) for dx in(-.12,.12) for dz in(-.08,.08)]
def weep(face,x,y,z,l,q):                      # rust run down from under a rivet: a thin painted tongue, a hair proud of the iron
    w=q.uniform(.013,.019); k=q.uniform(-.006,.006); g=q.random()
    f=lambda u,v: (u-.5)*2*w*(1-.72*v**.8)*(1+.25*sin(v*9+g*6))+k*v*v
    with aside(): sheet('rust2',(lambda u,v:(x+f(u,v),y,z+.012-(l+.012)*v)) if face=='y' else (lambda u,v:(x,y-f(u,v),z+.012-(l+.012)*v)),2,6,uv=lambda u,v:(u*.03,v*l),smooth=False,pid=.2+.6*g,tint=.5)
def arch(yy,s,zf,xw):
    """an iron arch. A flat leg lies against the wall (at x=xw) from zf to the roof and a second follows the roof to the tie beam;
    a twin rail grows out of the foot and curves across the corner to the beam's end, braced back to both legs"""
    cx,cz=1.95,zf+.2; a,b=xw-.15-cx,3.03-cz; RC=4.42; N=28                      # RC: the roof leg's underside is .5x+z=RC
    Q=[(V((cx+a,yy,zf+.1)),V((1,0,0)))]+[(V((cx+a*cos(t),yy,cz+b*sin(t))),V((b*cos(t),0,a*sin(t))).normalized()) for t in(H90*i/N for i in range(N+1))]
    def strip(m,d0,d1,w):                      # a curved bar between d0 and d1 outside the curve, w wide
        C=[[p+n*d+V((0,y,0)) for d,y in((d1,-w/2),(d1,w/2),(d0,w/2),(d0,-w/2))] for p,n in Q]; pid,tint=R.random(),R.random(); L=len(C)
        for e in range(4):
            emit(m,[c[q] for c in C for q in(e,(e+1)%4)],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(L-1)],[[(i*.08,0),(i*.08,.1),(i*.08+.08,.1),(i*.08+.08,0)] for i in range(L-1)],e%2==0,pid=pid,tint=tint)
        emit(m,C[0]+C[-1],[(3,2,1,0),(4,5,6,7)],[[(0,0),(.1,0),(.1,.1),(0,.1)]]*2,pid=pid,tint=tint)
    def brace(A,E,w=.06,t=.034): d=E-A; box('arch2',(A+E)/2,(d.length,w,t),(0,-math.atan2(d.z,d.x),0))
    with at((0,0,0),(0,0,0),(s,1,1)):
        strip('arch',-.05,0,.2); strip('arch',.1,.13,.13)
        with aside(): strip('rust',.0,.1,.014)                                                    # the web behind the rungs, gone to rust
        for i in range(2,N,2): p,n=Q[i]; tube('arch2',[p-n*.01,p+n*.11],.017,8,k=1)             # rungs
        box('arch',(xw+.07,yy,(zf+2.7)/2),(.26,.2,2.7-zf)); th=math.atan(.5); x0,x1=1.99,xw-.02  # the two legs
        box('arch',((x0+x1)/2,yy,RC+.034-.25*(x0+x1)),((x1-x0)/cos(th),.18,.06),(0,th,0)); box('arch',(x0+.03,yy,3.34),(.07,.16,.24))
        E=[]
        for i in(5,8,11,15,19,23):
            p,n=Q[i]; d=min((xw-.05-p.x)/max(n.x,1e-6),(RC-.5*p.x-p.z)/(.5*n.x+n.z)); E.append((p+n*.12,p+n*(d+.02),d))
        for (u,v,d),(u2,v2,d2) in zip(E,E[1:]):
            if d>.17: brace(u,v)
            if d2>.17: brace(u,v2,.045,.028)
        p,n=Q[12]; d=min((xw-.05-p.x)/n.x,(RC-.5*p.x-p.z)/(.5*n.x+n.z)); c=p+n*(d+.13)/2; cyl('arch',c,.088,.1,(H90,0,0),24); ball('glowcyan',c+V((0,-.04,0)),.045,14); band('brass',.048,.07,.05,c+V((0,-.045,0)),(H90,0,0),n=22)
        # the foot: no deeper than the rail, cut away underneath
        prism('arch',[(xw+.2,zf-.1),(xw+.2,zf+.2),(xw-.215,zf+.2),(xw-.215,zf+.04),(xw-.08,zf-.1)],.24,(0,yy,0),(H90,0,0))
        for dy in(-.075,.075): ball('brass',(xw-.213,yy+dy,zf+.12),.02,8); [ball('brass',(xw-.058,yy+dy,z),.015,8) for z in(2.35,2.6)]
        for dx,dz in((-.16,.14),(-.16,.07),(-.04,.14),(-.04,-.03)): ball('brass',(xw+dx,yy-.12,zf+dz),.018,8)
        q=random.Random(int(yy*10)+s*7)
        for x,y,z,l in[(xw+dx,-.1212,zf+dz,q.uniform(.05,.09)) for dx,dz in((-.16,.07),(-.04,-.03),(-.04,.14))]: weep('y',x,yy+y,z,l,q)
        for dy in(-.075,.075): weep('x',xw-.2162,yy+dy,zf+.12,q.uniform(.045,.07),q)
arch(1.6,1,1.5,3.47); arch(1.6,-1,1.5,3.47); arch(FY,1,1.5,3.47); arch(FY,-1,1.84,3.47)        # front left bolts to the wall above the nook's lintel
for s in(-1,1):
    box('beam',(s*(W-.06),Y1-.06,H/2+.1),(.2,.2,H+.1),j=.006)
    sheet('dark',lambda u,v:(s*(1-u if s>0 else u)*(W+.3),Y0-1+(Y1-Y0+1.2)*v,RIDGE-(1-u if s>0 else u)*(W+.3)*math.tan(slope)+.04),1,1,smooth=False)
# ---------------------------------------------------------------- window
R.seed(21)
with at((WC[0],Y1-.08,WC[1]),(H90,0,0)):       # local: x right, y up, z toward the room
    band('metal',WR-.02,WR+.3,.16,n=96); sheet('glyph',lambda u,v:(cos((1-u)*tau)*(WR+.05+.18*v),sin((1-u)*tau)*(WR+.05+.18*v),.086),96,1,uv=lambda u,v:((1-u)*10,v)); band('brass',WR+.285,WR+.335,.2,n=96); band('metal2',WR-.07,WR,.26,n=96)
    band('metal',.93,1.02,.12,n=72); band('brass',.96,.99,.16,n=72)
    for i in range(8):
        a=i*tau/8+tau/16
        with at((0,0,0),(0,0,a)):
            box('metal',(1.24,0,0),(.5,.06,.1)); 
            ball('brass',(.975,0,.07),.05,12); ball('brass',(WR-.02,0,.1),.045,12)
            tube('metal2',[(1.04,.02,0),(1.15,.13,0),(1.32,.16,0),(1.36,.08,0),(1.28,.06,0)],.014,6); tube('metal2',[(1.04,-.02,0),(1.15,-.13,0),(1.32,-.16,0),(1.36,-.08,0),(1.28,-.06,0)],.014,6)
    for i in range(16):
        if i==12: continue                     # bottom of the window frame seats into the stone plinth
        a=i*tau/16
        if i%4==0: 
            with at((cos(a)*(WR+.33),sin(a)*(WR+.33),0),(0,0,a)): prism('metal',[(-.06,-.2),(.06,-.13),(.16,0),(.06,.13),(-.06,.2)],.22); lathe('glowcyan',[(.06,0),(.05,.03),(0,.05)],(.03,0,.11),n=14); band('brass',.06,.085,.06,(.03,0,.12),n=18)
        else: cyl('brass',(cos(a)*(WR+.31),sin(a)*(WR+.31),.1),.035,.06,n=10)
# ---------------------------------------------------------------- props
R.seed(11)
def shelf(wall,a,b,z,d=.24):
    """wall 'R','L' (along y) or 'B' (along x)"""
    if wall=='B': box('wood',((a+b)/2,Y1-d/2-.03,z),(b-a,d,.045),j=.006); br=[(a+.12,Y1),(b-.12,Y1)]
    else: s=1 if wall=='R' else -1; box('wood',(s*(W-d/2-.03),(a+b)/2,z),(d,b-a,.045),j=.006)
    for q in(a+.12,b-.12):
        P=[(0,-.2),(.06,-.17),(d*.5,-.05),(d*.85,0),(0,0)]
        if wall=='B': prism('wood2',P,.04,(q,Y1-.03,z-.02),(H90,0,-H90))
        else: prism('wood2',P,.04,(s*(W-.03),q,z-.02),(H90,0,pi if s>0 else 0))
def fill(wall,a,b,z,d=.15):
    x=a+.05
    while x<b-.16:                             # each thing takes its own width, so neighbours never touch
        k=R.random(); P=(lambda q:(q,Y1-.16,z+.022)) if wall=='B' else (lambda q:((W-.16)*(1 if wall=='R' else -1),q,z+.022))
        if k<.5: m=R.choice('abcde'); s=U(.8,1.2); w=2*s*dict(a=.055,b=.075,c=.04,d=.07,e=.06)[m]; bottle(*P(x+w/2),k=m,s=s,rz=-H90 if wall=='R' else H90 if wall=='L' else 0)
        elif k<.68: s=U(.45,.65); w=.32*s; pot(*P(x+w/2),s=s)
        elif k<.82: w=.18; crystal(*P(x+w/2),s=.8,m=R.choice(['crystal','crystal2']))
        elif b-x>.3: w=.26; books(x,(Y1-.17) if wall=='B' else (W-.17)*(1 if wall=='R' else -1),z+.022,.24,'x' if wall=='B' else 'y',face=-1 if wall!='L' else 1)
        else: continue
        x+=w+.018
# ---- bed nook (left)
R.seed(31)
NX=-W-1.35; NH=NZ[1]; ym=(NY[0]+NY[1])/2; ly=NY[1]-NY[0]
# inner shell: back wall, left wall, and right wall with a recessed arched bedside niche
sheet('plaster',lambda u,v:(NX,NY[0]+ly*u,NH*v),30,18,uv=lambda u,v:(u*ly,v*NH),pid=.31,tint=.35)
sheet('plaster',lambda u,v:(-W+(NX+W)*u,NY[0],NH*v),16,18,uv=lambda u,v:(u*1.35,v*NH),pid=.32,tint=.35)
NCX,NR,NZ0,NZ1,ND=-4.24,.25,.85,1.14,.26       # arched cubby on right inner wall (y=NY[1])
sheet('plaster',lambda u,v:(NX+(-W-NX)*u,NY[1],NZ0*v),8,4,uv=lambda u,v:(u*1.35,v*NZ0),pid=.33,tint=.35)
sheet('plaster',lambda u,v:(NX+(NCX-NR-NX)*u,NY[1],NZ0+(NH-NZ0)*v),4,5,uv=lambda u,v:(u*(NCX-NR-NX),NZ0+v*(NH-NZ0)),pid=.33,tint=.35)
sheet('plaster',lambda u,v:(NCX+NR+(-W-NCX-NR)*u,NY[1],NZ0+(NH-NZ0)*v),4,5,uv=lambda u,v:(u*(-W-NCX-NR),NZ0+v*(NH-NZ0)),pid=.33,tint=.35)
sheet('plaster',lambda u,v:((NCX-NR*cos(u*pi))*(1-v)+(NCX-NR+2*NR*u)*v,NY[1],(NZ1+NR*sin(u*pi))*(1-v)+NH*v),18,4,uv=lambda u,v:(u*2*NR,NZ1+v*(NH-NZ1)),pid=.33,tint=.35)
sheet('plaster',lambda u,v:(NCX-NR+2*NR*u,NY[1]+ND,NZ0+(NZ1-NZ0)*v),6,3,uv=lambda u,v:(u*2*NR,v*(NZ1-NZ0)),pid=.34,tint=.18)
sheet('plaster',lambda u,v:(NCX-NR*v*cos(u*pi),NY[1]+ND,NZ1+NR*v*sin(u*pi)),18,3,uv=lambda u,v:(.5-.5*v*cos(u*pi),.5+.5*v*sin(u*pi)),pid=.34,tint=.18)
NP=[(NCX-NR,NZ0)]+[(NCX-NR*cos(i*pi/18),NZ1+NR*sin(i*pi/18)) for i in range(19)]+[(NCX+NR,NZ0)]
sheet('plaster',lambda u,v:(NP[round(u*(len(NP)-1))][0],NY[1]+ND*(1-v),NP[round(u*(len(NP)-1))][1]),len(NP)-1,4,uv=lambda u,v:(u*1.4,v*ND),pid=.35,tint=.16)
box('stone',(NCX,NY[1]+ND/2-.01,NZ0-.018),(2*NR+.14,ND+.06,.042),j=.004)
for s in(-1,1):                                # tight stone jambs & radial voussoir arch framing the bedside niche
    for z in(NZ0+.072,NZ0+.215): box('stone',(NCX+s*(NR+.031),NY[1]-.008,z),(.062,.048,.134),j=.004)
for i in range(9):
    a=(i+.5)*pi/9; box('stone',(NCX-cos(a)*(NR+.031),NY[1]-.008,NZ1+sin(a)*(NR+.031)),(.092,.048,.062),(0,a-H90,0),j=.003)
# inside the bedside niche: warm pillar candles on brass saucer, small bottles, ceramic cup
CZ=NZ0+.005
with at((NCX+.01,NY[1]+.13,CZ)):               # main bedside candle
    lathe('brass',[(0,0),(.052,0),(.06,.014),(.054,.018),(.044,.008),(0,.008)],n=20); ring('brass',.014,.004,(.062,0,.014),(H90,0,0),n=12,m=5)
    lathe('paper',[(0,.008),(.029,.008),(.031,.06),(.028,.125),(.02,.132),(0,.122)],n=16,wob=.07); cyl('dark',(0,0,.132),.003,.016,n=6)
    lathe('glowwarm',[(0,.135),(.015,.152),(.011,.175),(0,.196)],n=14)
with at((NCX+.11,NY[1]+.17,CZ)):               # shorter second candle
    lathe('paper',[(0,0),(.023,0),(.024,.04),(.021,.078),(0,.072)],n=14,wob=.08); cyl('dark',(0,0,.08),.0025,.012,n=6)
    lathe('glowwarm',[(0,.082),(.012,.096),(.009,.114),(0,.13)],n=12)
bottle(NCX-.15,NY[1]+.14,CZ,'a',.72); bottle(NCX-.08,NY[1]+.19,CZ,'e',.6); pot(NCX+.17,NY[1]+.11,CZ,.34,'potB')
# small woven pouch hanging on the right inner wall behind the niche
with at((-4.72,NY[1]-.022,1.16)):
    cyl('brass',(0,.015,.11),.01,.04,(H90,0,0),10); tube('cord2',[(-.058,0,.02),(0,0,.11),(.058,0,.02)],.004,5,k=1)
    tube('wood2',[(-.07,0,.02),(.07,0,.02)],.008,8,k=1)
    sheet('cushB',lambda u,v:((u-.5)*(.12-.02*(1-v)),-.012*sin(u*pi)*sin(v*pi),-.15+v*.17),10,8,pid=.44,tint=.5)
    tube('gold',[(0,0,-.15),(0,0,-.20)],lambda t:.007+.006*t,6,k=1)
# alcove ceiling + small exposed ceiling rafters
sheet('roof',lambda u,v:(NX+(-W-NX)*v,NY[0]+ly*u,NH+.005),8,6,uv=lambda u,v:(u*ly,v*1.35),pid=.3,tint=.2)
for yy in(-1.02,-.2,.62): box('beam',((NX-W)/2,yy,NH-.024),(1.34,.08,.055),j=.004)
# back wall tapestry: hung on a wooden rod with brackets and loops, cleanly inside the wall and below the ceiling
TY0,TY1,TZ0,TZ1=NY[0]+.24,NY[1]-.24,.55,1.42
tube('wood2',[(NX+.048,TY0-.09,TZ1+.028),(NX+.048,TY1+.09,TZ1+.028)],.015,10,k=1)
for q in(TY0-.095,TY1+.095): ball('brass',(NX+.048,q,TZ1+.028),.024,10)
for q in(TY0+.1,ym,TY1-.1): box('iron',(NX+.025,q,TZ1+.028),(.055,.022,.028))
for i in range(7):
    q=TY0+.08+(TY1-TY0-.16)*i/6; tube('cloth1',[(NX+.048,q,TZ1+.042),(NX+.064,q,TZ1+.028),(NX+.048,q,TZ1-.005),(NX+.032,q,TZ1+.028)],.007,6,k=3,closed=True)
sheet('tapestry',lambda u,v:(NX+.044+.012*sin(u*23),TY0+(TY1-TY0)*u,TZ0+(TZ1-TZ0)*v),44,14,pid=.71,tint=.5)
# stone bed base + wooden rail + thick quilted mattress
yy=NY[0]
while yy<NY[1]-.01:
    e=min(yy+U(.3,.55),NY[1]); e=NY[1] if NY[1]-e<.15 else e; z=0
    for hh in(.2,.17): box('stone',(-W+.02,(yy+e)/2,z+hh/2),(.24,e-yy-.012,hh-.012),j=.01); z+=hh
    yy=e
box('wood',(-W+.04,ym,.4),(.26,ly+.08,.065),j=.006)
def along(P,n=200):                            # a smooth path measured by length: f(0..1) -> point
    Q=smoothpath(P,16); L=[0]
    for p,q in zip(Q,Q[1:]): L.append(L[-1]+(q-p).length)
    def f(t):
        d=t*L[-1]; i=next((i for i in range(1,len(L)) if L[i]>=d),len(L)-1); return Q[i-1].lerp(Q[i],(d-L[i-1])/max(1e-9,L[i]-L[i-1]))
    return f,L[-1]
m_path,ML=along([(NX+.02,0,.565),(NX+.45,0,.576),(-4.15,0,.578),(-3.62,0,.574),(-3.55,0,.564),(-3.515,0,.525),(-3.51,0,.47),(-3.52,0,.432)])
sheet('linen',lambda u,v:(m_path(u).x,NY[0]+.025+(ly-.05)*v,m_path(u).z+.008*sin(v*11)*sin(u*pi)),28,30,uv=lambda u,v:(v*ly*.8,u*ML*.8),pid=.5,tint=.5)
tube('cord2',[(-3.56,NY[0]+.03+(ly-.06)*i/20,.571+.006*sin(i/20*11)) for i in range(21)],.007,6,k=2)
# layered bedding: warm ochre under-throw (center-right) + patterned kilim throw (center-left), both cleanly outside the wooden rail
fall2,BL2=along([(NX+.42,0,.588),(NX+.92,0,.591),(-3.64,0,.589),(-3.505,0,.572),(-3.445,0,.515),(-3.408,0,.38),(-3.40,0,.22)])
def throw2(u,v):
    p=fall2(u); h=min(1,max(0,(.58-p.z)/.26)); w=sin(v*19+u*2.4)*.6+sin(v*35)*.4
    return (p.x+.014*w*h+.006*h,-.46+.84*v+.025*sin(u*4),p.z+.01*(w+1)*(1-h))
sheet('throwB',throw2,44,36,uv=lambda u,v:(v,1-u),pid=.59,tint=.5)
for i in range(22): q=throw2(1,(i+.5)/22); tube('fringe',[V(q)+V((0,0,.004)),V(q)+V((.004,0,-.045))],.006,4,k=1)
fall,BL=along([(NX+.28,0,.602),(NX+.84,0,.606),(-3.62,0,.604),(-3.485,0,.588),(-3.415,0,.52),(-3.372,0,.36),(-3.362,0,.10)])
def blanket(u,v):
    p=fall(u); h=min(1,max(0,(.59-p.z)/.28)); w=sin(v*21+u*2)*.6+sin(v*39)*.4
    return (p.x+.016*w*h+.01*h,-1.22+1.10*v+.045*u+.022*sin(u*5),p.z+.011*(w+1)*(1-h))
sheet('blanket',blanket,52,44,uv=lambda u,v:(v,1-u),pid=.61,tint=.5)
for i in range(20):
    q=V(blanket(1,(i+.5)/20)); ball('gold',q+V((.003,0,-.004)),.01,6)
    tube('fringe',[q+V((.002,0,-.005)),q+V((.005,0,-.065))],lambda t:.006+.005*t,5,k=1)
# cushions: four distinct pillows, relaxed and clear of both the bedside niche and the tapestry centre
cushion('cushD',(-3.98,.89,.71),(.76,.22,-.16),(.50,.42),.20,tassels=False)
cushion('cushA',(-4.58,.20,.75),(.10,.90,.12),(.48,.48),.20)
cushion('cushB',(-4.30,.58,.71),(.48,.64,-.34),(.40,.50),.18)
cushion('cushC',(-4.30,-1.24,.74),(-.82,.25,.15),(.48,.44),.20,tassels=False)
# open travel journal + brass pocket compass resting on the blanket
with at((-4.02,-.76,.615),(0,0,-.28)):
    box('bookA',(0,0,.008),(.35,.25,.014))
    for s in(-1,1): sheet('map' if s>0 else 'map3',lambda u,v:(s*u*.165,(v-.5)*.225,.018+.026*sin(u*pi)**.7) if s>0 else (-(1-u)*.165,(v-.5)*.225,.018+.026*sin((1-u)*pi)**.7),6,1,tint=.9)
    tube('cloth1',[(0,-.02,.018),(.015,-.12,.017),(.04,-.19,.004)],.006,5)
with at((-3.86,-.52,.618),(0,0,.35)):
    band('brass',.038,.05,.016,n=22); disc_face('dial',.039,.008,20); ring('brass',.012,.0035,(.056,0,.002),(0,0,0),n=12,m=5)
    tube('gold',[(.066,0,0),(.10,.03,-.004),(.12,-.03,-.005),(.085,-.07,-.005),(.045,-.055,-.004)],.0045,5)
# carved timber alcove frame (no duplicate frieze) + two-tier carved corner corbels
for q,s in((NY[0],-1),(NY[1],1)):
    box('wood2',(-W+.04,q+s*.09,NH/2+.01),(.24,.2,NH+.02),j=.008); box('metal',(-W+.05,q+s*.09,.40),(.26,.22,.085))
    P=[(0,0),(.42,0),(.36,-.05),(.24,-.09),(.14,-.18),(.08,-.30),(0,-.36)]; P=[(-s*a,b) for a,b in P]; P=P if s>0 else P[::-1]
    prism('wood',P,.17,(-W+.04,q,NH),(H90,0,H90))
    P2=[(.05,-.04),(.24,-.04),(.20,-.08),(.12,-.13),(.05,-.22)]; P2=[(-s*a,b) for a,b in P2]; P2=P2 if s>0 else P2[::-1]
    prism('wood2',P2,.195,(-W+.04,q,NH),(H90,0,H90))
    ball('brass',(-W+.145,q-s*.10,NH-.09),.016,8)
box('wood2',(-W+.04,ym,NH+.065),(.26,ly+.44,.13),j=.006); box('wood',(-W+.055,ym,NH+.142),(.29,ly+.48,.034),j=.004)
for i in range(9): ball('brass',(-W+.175,NY[0]-.08+(ly+.16)*i/8,NH+.065),.016,8)
# sweeping fringed curtain: wider diagonal swag from top center-left down to sash and brushing the mattress
CX,RZ,PO=-W-.14,NH-.06,NY[0]+.02; TZ=.86; NF=9; CW=2.0
tube('brass',[(CX,NY[0],RZ),(CX,NY[1],RZ)],.014,10,k=1)
for q in(NY[0]+.01,NY[1]-.01): cyl('brass',(CX,q,RZ),.032,.024,(H90,0,0),14)
WID=[(RZ-.025,.03,1.32),(1.38,.03,1.22),(1.24,.035,1.02),(1.10,.04,.78),(.98,.045,.50),(TZ,.05,.25),(.78,.045,.29),(.68,.038,.36),(.565,.03,.42)]
WP=smoothpath([V(w) for w in WID],10)
def thread(u):
    P=[V((0,PO+p.y+(p.z-p.y)*u,p.x)) for p in WP]; L=[0]
    for p,q in zip(P,P[1:]): L.append(L[-1]+(q-p).length)
    return P,L
TH={i:thread(i/192) for i in range(193)}
def curtain(u,v):
    P,L=TH[round(u*192)]; d=(1-v)*(L[-1]*.99); i=next((i for i in range(1,len(L)) if L[i]>=d),len(L)-1); k=min(1.,(d-L[i-1])/max(1e-6,L[i]-L[i-1])); p=P[i-1].lerp(P[i],k)
    w=min(WP,key=lambda q:abs(q.x-p.z)); lam=(w.z-w.y)/NF; A=.22*math.sqrt(max(0,(CW/NF)**2-lam**2)); pull=math.exp(-((p.z-TZ)/.05)**2); bag=math.exp(-((p.z-TZ-.12)/.09)**2)
    return (CX+A*(1-.38*pull)*sin(u*NF*tau+.8*sin(u*7)+.4*sin(p.z*4))+.028*bag*u,p.y,p.z)
sheet('curtain',curtain,192,64,pid=.77,tint=.5)
for i in range(NF+1): ring('brass',.025,.0055,(CX,PO+.04+1.26*i/NF,RZ-.008),(H90,0,.15),n=16,m=6)
for i in range(18):                            # tassels along the sweeping inner curve of the curtain
    q=V(curtain(1,.30+.60*i/17)); tube('fringe',[q,q+V((.004,0,-.062))],lambda t:.0055+.0045*t,5,k=1)
for i in range(10):                            # fringe along the bottom hem
    q=V(curtain(.06+.88*i/9,0)); tube('fringe',[q,q+V((.004,0,-.045))],.0055,4,k=1)
SP=smoothpath([(CX,PO+.015,TZ+.075),(CX+.042,PO+.07,TZ+.048),(CX+.068,PO+.16,TZ+.004),(CX+.05,PO+.245,TZ-.028),(CX,PO+.27,TZ-.038),(CX-.05,PO+.245,TZ-.028),(CX-.068,PO+.16,TZ+.004),(CX-.042,PO+.07,TZ+.048),(CX,PO+.015,TZ+.075)],8)
def sash(u,v): q=SP[round(u*(len(SP)-1))]; h=.018+.04*sin(u*pi)**.6; return (q.x,q.y+.012*sin(v*pi),q.z+(v-.5)*2*h)
sheet('sash',sash,len(SP)-1,6,uv=lambda u,v:(u*5,v),pid=.3,tint=.5)
for v in(0,1): tube('gold',[sash(i/(len(SP)-1),v) for i in range(len(SP))],.006,6,k=1)
lathe('brass',[(.028,0),(.024,.008),(.01,.014),(.01,.042),(.02,.05),(.016,.062),(0,.066)],(CX,PO-.02,TZ+.075),(-H90,0,0),n=16)
# anchored charm & feather garland across the open right half, clear of both curtain and bedside niche
GX=-W-.26
g_pt=lambda t:V((GX,-.18+1.31*t,1.52*(1-t)+1.50*t-.13*4*t*(1-t)))
g2_pt=lambda t:V((GX-.03,.12+1.01*t,1.52*(1-t)+1.44*t-.17*4*t*(1-t)))
for p in(g_pt(0),g_pt(1),g2_pt(0),g2_pt(1)): ring('brass',.014,.004,p,(H90,0,0),n=10,m=5)
tube('cord2',[g_pt(i/16) for i in range(17)],.007,6,k=2); tube('cord',[g2_pt(i/14) for i in range(15)],.0055,5,k=2)
for i in range(6):
    t=(i+.5)/6; p=g_pt(t); drop=.065+.035*(i%3); pe=p-V((0,0,drop))
    ball('cord2',p,.01,7); tube('cord2',[p,pe],.0035,4,k=1); ball('brass',pe,.01,8)
    if i%3==0:                                 # hanging feather charm
        fm=['paper','flagB','gold'][i//3%3]; ang=.25 if i%2 else -.22
        sheet(fm,lambda u,v:pe+V((.014*sin(v*pi)+sin(ang)*(.5-u)*.052*sin(v**.75*pi),cos(ang)*(.5-u)*.052*sin(v**.75*pi),-v*.115)),3,6,pid=.4+i*.07,tint=.5)
        tube('wood2',[pe,pe+V((.01,0,-.12))],.0025,4,k=1)
    elif i%3==1:                               # faceted crystal pendant attached to brass cap
        spike(R.choice(['crystal','crystal2']),pe.x,pe.y,pe.z-.004,.019,.095,(pi,0,0))
    else:                                      # warm glowing bead + tiny gold tassel
        ball('glowwarm',pe-V((0,0,.026)),.026,10); tube('gold',[pe-V((0,0,.05)),pe-V((0,0,.088))],lambda t:.004+.004*t,5,k=1)
# above-alcove wall centerpiece: horned alien skull flanked by brass armillary sphere and compass astrolabe
with at((-W+.025,ym,1.93),(0,.12,0)):          # local +x into room, y along wall, z up
    cyl('wood2',(.018,0,.04),.058,.035,(0,H90,0),14)
    sk=dict(pid=.81,tint=.5)
    ball('paper',(.065,0,.072),.098,24,(.92,1.16,.92),**sk)
    limb('paper',(.08,0,.075),(.142,0,-.098),.074,.034,20,**sk)
    ball('paper',(.14,0,-.108),.042,16,(1.0,1.22,.82),**sk)
    for s in(-1,1):                            # flared angular brow ridges, zygomatic arches, jaw & sockets
        limb('paper',(.075,s*.022,.092),(.118,s*.096,.052),.034,.022,14,**sk)
        tube('paper',[(.048,s*.102,.042),(.096,s*.105,-.012),(.12,s*.06,-.062)],.022,10,**sk)
        tube('paper',[(.052,s*.068,-.025),(.09,s*.056,-.115),(.126,s*.026,-.156)],lambda t:.022-.007*t,10,**sk)
        ball('dark',(.112,s*.070,.018),.038,14,(.58,.96,1.18),(s*.22,.18,s*.42))
        ring('wood2',.038,.01,(.052,s*.092,.104),(H90-.25,0,s*.22),n=14,m=6)
        hp=[(.05,s*.086,.102),(.076,s*.195,.138),(.11,s*.295,.202),(.138,s*.345,.282),(.13,s*.35,.34)]
        tube('cutwood',hp,lambda t:.037*(1-.84*t**1.15),14,k=8,pid=.83+s*.01,tint=.5)
        hq=smoothpath(hp,8)
        for k in(.09,.16,.23):
            idx=int(k*(len(hq)-1)); d=(hq[idx+1]-hq[idx-1]).normalized(); ring('wood2',.037*(1-.84*k**1.15)+.003,.005,hq[idx],d.to_track_quat('Z','Y').to_euler(),n=12,m=5)
    ball('paper',(.128,0,-.156),.026,12,(.88,1.22,.82),**sk)
    prism('dark',[(-.024,-.035),(.024,-.035),(0,.042)],.036,(.156,0,-.065),(H90-.25,0,H90))
    box('paper',(.170,0,-.064),(.014,.009,.065),(0,-.25,0),**sk)
    ball('dark',(.108,0,-.124),.036,12,(.7,1.25,.82))
    for s in(-1,1): spike('paper',.140,s*.032,-.116,.01,.042,(pi,0,0)); [spike('paper',.122-j*.016,s*(.046+j*.004),-.112+j*.008,.008,.026,(pi,0,0)) for j in range(3)]
# brass armillary sphere standing on a turned pedestal + saddle clamp on the alcove mantle ledge (clear of both wall and frieze)
lathe('brass',[(0,0),(.056,0),(.056,.010),(.045,.017),(.026,.024),(.014,.034),(.011,.046),(.015,.049),(0,.049)],(-W+.13,-1.02,NH+.157),n=24,tint=.45)
box('brass',(-W+.13,-1.02,1.771),(.033,.034,.020),tint=.45); ball('gold',(-W+.148,-1.02,1.771),.007,8)
with at((-W+.13,-1.02,1.934),(H90,0,H90)):
    band('brass',.146,.168,.026,n=40,tint=.45); band('brass',.122,.138,.022,(0,0,0),(0,.48,.25),n=36,tint=.55)
    band('gold',.105,.120,.020,(0,0,0),(.62,-.18,.4),n=36); tube('brass',[(-.165,-.165,0),(.165,.165,0)],.007,8,k=1,tint=.45); ball('gold',(0,0,0),.028,14)
    cyl('brass',(0,.178,0),.007,.026,(H90,0,0),8,tint=.45); ball('brass',(0,.192,0),.014,10,tint=.45)
with at((-W+.05,.62,1.94),(H90,0,H90)):        # brass compass-rose astrolabe (right of skull)
    cyl('brass',(0,0,-.03),.02,.05,n=12); band('brass',.112,.14,.028,n=36); band('copper',.056,.072,.034,n=28); ball('gold',(0,0,.015),.024,12)
    for i in range(4):
        a=i*H90; prism('gold',[(-.016,0),(.016,0),(0,.22)],.02,(cos(a)*.04,sin(a)*.04,.005),(0,0,a-H90))
        a2=a+pi/4; box('brass',(cos(a2)*.095,sin(a2)*.095,0),(.08,.012,.016),(0,0,a2))
# flanking wall props: hanging patterned shawl (left) & dreamcatcher crystal pendant (right)
with at((-W,-2.02,1.48)):
    cyl('brass',(.01,0,0),.026,.024,(0,H90,0),12); tube('iron',[(0,0,0),(.065,0,-.01),(.105,0,.032)],.011,8)
    def shw(u,v):
        w=.028+.115*(1-v)**.42; ang=(u-.5)*pi; y=(u-.5)*2*w; pleat=.032*sin(u*17)*(1-v*.55)
        return (.088+pleat+.024*cos(ang)*(1-v*.45),y,-.74*(1-v)+.018*abs(u-.5)*sin(u*11))
    sheet('shawl',shw,28,18,pid=.74,tint=.5)
    for i in range(11): q=V(shw(.06+.88*i/10,0)); tube('fringe',[q,q+V((0,0,-.065))],.0055,4,k=1)
with at((-W,1.48,1.38)):
    cyl('brass',(.025,0,0),.012,.055,(0,H90,0),10); tube('cord2',[(.045,0,0),(.045,0,-.10)],.004,5,k=1)
    ring('brass',.078,.0085,(.048,0,-.18),(0,H90,0),n=24,m=6)
    for i in range(6): a=i*pi/3; tube('gold',[(.048,0,-.18),(.048,cos(a)*.076,-.18+sin(a)*.076)],.003,4,k=1)
    ball('copper',(.048,0,-.18),.015,8); tube('cord2',[(.048,0,-.26),(.048,0,-.34)],.004,5,k=1)
    ring('brass',.030,.007,(.048,0,-.37),(0,H90,0),n=16,m=5); tube('cord2',[(.048,0,-.405),(.048,0,-.46)],.004,5,k=1)
    spike('crystal',.048,0,-.52,.034,.065,(0,0,0)); spike('crystal',.048,0,-.52,.034,.085,(pi,0,0)); ring('brass',.036,.005,(.048,0,-.52),(0,0,0),n=14,m=5)
# pair of worn slippers kicked off on the floorboards in front of the bed
for c,rz in(((-3.12,.34,0),-.28),((-3.10,.57,0),.18)):
    with at(c,(0,0,rz)):
        lathe('wood2',[(0,0),(.07,0),(.074,.018),(0,.018)],(0,0,0),n=20,s=(1.8,1,1))
        lathe('potA',[(0,.016),(.068,.016),(.07,.045),(.048,.072),(0,.076)],(.02,0,0),n=20,s=(1.65,.94,1))
        ball('dark',(-.045,0,.052),.044,14,(1.35,.82,.72))
# hanging pierced brass incense censer above the alcove
with at((-2.55,ym,2.42)):
    tube('iron',[(0,0,.38),(0,0,.82)],.007,6,k=1); ring('brass',.024,.006,(0,0,.36),(H90,0,0),n=14,m=5)
    for i in range(3): a=i*tau/3; tube('iron',[(cos(a)*.125,sin(a)*.125,.02),(0,0,.35)],.0055,5,k=1)
    lathe('brass',[(0,-.14),(.02,-.11),(.03,-.09),(.105,-.055),(.135,0),(.13,.025)],n=28)
    band('copper',.125,.142,.028,(0,0,.015),n=28); lathe('glowwarm',[(.11,.025),(.115,.042),(.105,.055)],n=20)
    lathe('brass',[(.125,.05),(.095,.11),(.05,.155),(.02,.19),(0,.21)],n=28)
    for i in range(8): a=i*tau/8; ball('gold',(cos(a)*.142,sin(a)*.142,.015),.011,7)
# opaque exterior shadow shell around the bed alcove so sun/moonlight never leaks through the ceiling/wall seam
box('dark',((NX-W)/2-.04,ym+.12,NH+.06),(1.48,ly+.48,.08))
box('dark',((NX-W)/2-.04,NY[1]+ND+.08,NH/2+.04),(1.48,.08,NH+.12))
box('dark',(NX-.06,ym+.12,NH/2+.04),(.08,ly+.48,NH+.12))
R.seed(11)
# ---- stove (right): a little reactor
SX,SY=2.55,.15
box('slate',(SX,SY,.03),(1.5,1.4,.07),(0,0,.04),j=.02)
for i in range(5): a=U(0,tau)
with at((SX,SY,.06),(0,0,-2.15)):               # local +x = front
    for i in range(4):
        a=tau/8+i*tau/4; tube('iron',[(cos(a)*.36,sin(a)*.36,.3),(cos(a)*.5,sin(a)*.5,.2),(cos(a)*.46,sin(a)*.46,.07),(cos(a)*.55,sin(a)*.55,.02)],lambda t:.055-.015*t,8); ball('iron',(cos(a)*.55,sin(a)*.55,.035),.05,10)
    lathe('stove',[(0,.24),(.4,.24),(.5,.3),(.5,.36),(.46,.38),(.46,.42)],n=40); lathe('stove',[(.45,.4),(.47,.6),(.48,.85),(.45,1.06)],n=40)
    lathe('copper',[(.44,1.02),(.53,1.04),(.53,1.11),(.44,1.13)],n=40); lathe('stove',[(.45,1.1),(.46,1.3),(.4,1.55),(.36,1.6)],n=40); lathe('copper',[(.36,1.58),(.43,1.6),(.43,1.66),(.3,1.74),(.2,1.8),(.17,1.9)],n=40)
    band('copper',.47,.52,.05,(0,0,.38),n=40); band('copper',.465,.515,.05,(0,0,.78),a0=.62,a1=tau-.62,n=34)
    for i in range(22): a=i*tau/22; ball('brass',(cos(a)*.535,sin(a)*.535,1.075),.018,7)
    # fire door: round, like an eye
    with at((.44,0,.68),(0,H90,0)):             # local z = outward
        band('copper',.17,.25,.12,n=36); band('brass',.245,.27,.08,n=36); lathe('fire',[(.17,0),(0,.0)],(0,0,.045),n=30)  # clear of the belly, which bulges to .48
        for i in range(5): box('iron',(0,(i-2)*.065,.062),(2*math.sqrt(.17**2-((i-2)*.065)**2)+.02,.018,.02))  # each end sits in the rim
        for i in range(8): a=i*tau/8+.2; ball('brass',(cos(a)*.21,sin(a)*.21,.06),.018,8)
        box('iron',(0,.3,.02),(.12,.05,.05)); tube('brass',[(-.03,-.27,.03),(-.03,-.33,.08),(.03,-.33,.08),(.03,-.27,.03)],.012,6)
    # upper gauge cluster (use painted dialTex on the main central pressure gauge)
    for a,z,r in((0,1.33,.1),(.5,1.3,.065),(-.5,1.3,.065),(.95,.59,.07),(-.95,.59,.07)):
        with at((cos(a)*(.45 if z>1 else .475),sin(a)*(.45 if z>1 else .475),z),(0,H90,a)):
            band('brass',r*.8,r,.08,n=24)
            disc_face('dial',r*.82,.024,24,pid=.51,tint=.5) if r>.08 else lathe('glowcyan',[(r*.8,.02),(0,.025)],n=20)
            box('iron',(r*.1,-r*.2,.035),(.012,r*1.0,.008),(0,0,.5))
    for s in(-1,1): tube('copper',[(cos(s*1.5)*.46,sin(s*1.5)*.46,.5),(cos(s*1.5)*.66,sin(s*1.5)*.66,.55),(cos(s*1.5)*.68,sin(s*1.5)*.68,1.0),(cos(s*1.5)*.6,sin(s*1.5)*.6,1.35),(cos(s*1.5)*.4,sin(s*1.5)*.4,1.45)],.035,10); tube('metal2',[(cos(s*1.8)*.46,sin(s*1.8)*.46,.5),(cos(s*1.8)*.6,sin(s*1.8)*.6,.6),(cos(s*1.8)*.6,sin(s*1.8)*.6,1.25),(cos(s*1.8)*.4,sin(s*1.8)*.4,1.5)],.02,8)
PIPE=[(SX,SY,1.9),(SX,SY,2.35),(SX+.04,SY,2.55),(SX+.32,SY+.02,2.8),(SX+.36,SY+.02,3.0),(SX+.36,SY+.02,3.6)]
tube('copper',PIPE,.15,18,k=7)
for z,x in((1.98,SX),(2.3,SX)): band('brass',.145,.19,.06,(x,SY,z),n=24)
band('iron',.14,.2,.08,(SX+.36,SY+.02,3.02),n=24); band('iron',.14,.22,.08,(SX+.2,SY+.01,2.69),(0,.72,0),n=24)
with at((SX-.17,SY-.02,2.13),(0,-H90,.3)): band('brass',.08,.1,.02,n=20); [box('brass',(0,0,0),(.18,.015,.015),(0,0,i*pi/3)) for i in range(3)]; cyl('brass',(0,0,-.03),.015,.08)
# hearth fireplace tool stand (poker + ash shovel) & firewood beside the stove
with at((2.98,-.36,.065),(0,0,1.05)):
    lathe('iron',[(0,0),(.088,0),(.085,.022),(.04,.045),(.02,.05)],n=20); cyl('iron',(0,0,.38),.012,.72,n=10); ring('brass',.045,.008,(0,0,.74),(0,0,0),n=16,m=6); ball('brass',(0,0,.76),.02,10)
    tube('iron',[(-.042,0,.71),(-.042,0,.14),(-.042,.038,.08)],.008,7,k=2); cyl('brass',(-.042,0,.67),.016,.09,n=10)
    tube('iron',[(.042,0,.71),(.042,0,.16)],.008,7,k=1); cyl('brass',(.042,0,.67),.016,.09,n=10); box('iron',(.042,0,.10),(.09,.016,.13),(.08,0,0))
for i,(dx,z) in enumerate(((0,.1),(.17,.1),(.34,.1),(.09,.24),(.26,.24),(.17,.37))):
    with at((3.0+dx-.1,1.2,z),(H90,0,0)): lathe('wood2',[(.078,-.25),(.082,.25)],n=10,wob=.1); lathe('cutwood',[(.073,.251),(0,.251)],n=10); lathe('cutwood',[(0,-.251),(.073,-.251)],n=10)
# ceremonial brass-hilted dagger mounted on the right wall between iron arch and wall pipes
with at((W-.055,1.38,1.76),(0,0,0)):
    for dz in(.06,-.08): cyl('iron',(.025,0,dz),.007,.05,(0,H90,0),8)
    prism('metal2',[(0,-.26),(.022,0),(-.022,0)],.014,(-.012,0,-.008),(H90,0,H90))
    box('brass',(-.012,0,.0),(.026,.13,.022)); cyl('wood2',(-.012,0,.065),.016,.11,n=12); ball('gold',(-.012,0,.13),.024,10)
# ---- low table with a star-map projector
TX,TY=.75,-.75
with at((TX,TY,0),(0,0,-.12)):
    for i in range(4): box('wood',(0,-.36+.24*i,.44),(1.6,.232,.06),j=.007)
    box('wood2',(0,0,.375),(1.4,.8,.08)); sheet('apron',lambda u,v:(-.7+1.4*u,-.405,.34+.07*v),1,1,uv=lambda u,v:(u*3,v),smooth=False,tint=.5)
    for a in(-1,1):
        for b in(-1,1):
            box('wood2',(a*.66,b*.36,.2),(.12,.12,.4),taper=1.1,j=.006); box('brass',(a*.66,b*.36,.04),(.14,.14,.06)); box('brass',(a*.66,b*.36,.37),(.135,.135,.045))
    Z=.472
    for (c,r),mp in zip((((-0.5,-.15),.2),((-.22,-.22),-.3),((-.35,.1),.6)),('map','map2','map3')):
        sheet(mp,lambda u,v:((u-.5)*.34,(v-.5)*.24,.004+.02*(abs(2*u-1)**3)*(u>.5)),8,1,m=T((c[0],c[1],Z+R.random()*.004),(0,0,r)))
    scroll((.33,-.33,Z+.031),.24,(H90,0,1.42)); scroll((.31,-.235,Z+.031),.20,(H90,0,1.52))
    # beaten brass tea tray under kettle and tea service, plus saucers cleanly on or off the tray
    lathe('brass',[(0,0),(.23,0),(.26,.018),(.245,.022),(.215,.008),(0,.008)],(.42,.12,Z),n=32,s=(1.45,1.05,1))
    lathe('iron',[(0,0),(.16,0),(.16,.014),(0,.014)],(.52,.18,Z+.008),n=24); kettle((.52,.18,Z+.022),1.05,.7)
    for x,y,z0 in((.24,.22,Z+.008),(.21,.02,Z+.008),(.44,-.04,Z+.008),(.58,-.21,Z)):
        lathe('brass',[(0,0),(.055,0),(.068,.012),(.06,.014),(.045,.006),(0,.006)],(x,y,z0),n=20)
        lathe(R.choice(['enamel','potA','potB']),[(0,0),(.03,0),(.052,.035),(.056,.06),(.048,.06),(.04,.03)],(x,y,z0+.006),n=18); lathe('tea',[(.047,.048),(0,.048)],(x,y,z0+.006),n=14)
    # projector dish (rings float above it; they are made in the browser)
    lathe('metal',[(0,0),(.13,0),(.15,.03),(.11,.06),(.13,.09),(.16,.12),(.14,.12),(.06,.07),(0,.07)],(-.12,.12,Z),n=32); lathe('glowcyan',[(.06,.075),(0,.085)],(-.12,.12,Z),n=20); band('brass',.145,.165,.025,(-.12,.12,Z+.03),n=32)
    bottle(.7,-.28,Z,'b',.9); bottle(.6,-.33,Z,'c',.6); crystal(-.7,-.28,Z,.6,4,'crystal2')
    # brass drafting dividers & magnifying glass beside the blueprints
    with at((-.04,-.34,Z+.012),(0,0,.35)):
        ring('brass',.015,.005,(0,0,0),(0,0,0),n=14,m=5)
        tube('brass',[(0,0,0),(.15,.035,-.005)],lambda t:.008-.005*t,6,k=1); tube('brass',[(0,0,0),(.15,-.038,-.005)],lambda t:.008-.005*t,6,k=1)
    with at((-.42,-.32,Z+.014),(0,0,-.55)):
        ring('brass',.045,.007,(0,0,0),(0,0,0),n=20,m=6); lathe('glassB',[(0,-.004),(.042,-.004),(.042,.004),(0,.004)],n=18); tube('wood2',[(.048,0,0),(.15,0,-.003)],lambda t:.011+.003*t,8,k=1); cyl('brass',(.054,0,0),.013,.016,(0,H90,0),10)
    for i,m in enumerate(('bookB','bookD','bookA')):
        rz=.2+i*.2; box(m,(-.66,.02,Z+.02+i*.042),(.2,.27,.038),(0,0,rz)); box('paper',(-.655,.017,Z+.02+i*.042),(.205,.25,.026),(0,0,rz))
        if i==2: box('brass',(-.66,.02,Z+.04+i*.042),(.11,.15,.006),(0,0,rz))
with at((-.55,-1.5,0),(0,0,.25)):               # stool with an open field-notes book
    box('wood',(0,0,.33),(.55,.38,.05),j=.005); [box('wood2',(a*.2,b*.13,.16),(.07,.07,.32),(b*-.06,a*.06,0)) for a in(-1,1) for b in(-1,1)]; box('wood2',(0,0,.14),(.42,.04,.04))
    for s in(-1,1): sheet('map3' if s<0 else 'map',lambda u,v:(s*u*.17,(v-.5)*.23,.385+.03*sin(u*pi)**.7) if s>0 else (-(1-u)*.17,(v-.5)*.23,.385+.03*sin((1-u)*pi)**.7),6,1,tint=.9)
    box('bookA',(0,0,.368),(.37,.25,.015))
cushion('cushE',(1.98,-1.85,.145),(0,0,.5),.75,.26); cushion('cushC',(-.37,-.35,.13),(0,0,-.3),.66,.24); cushion('cushB',(1.95,-.94,.14),(0.1,0,1.0),.55,.26)
# rugs, with fringe
rug('rugA',(.75,-1.0),2.9,3.6,-.1,.004); rug('rugB',(-2.05,-.72),1.50,2.05,.03,.012); rug('rugC',(-.9,1.35),2.0,1.35,.06,.006); rug('rugD',(1.7,-3.9),1.6,2.2,1.2,.014)
# ---- desk with terminal, under the wall left of the window
DX=-2.6
box('wood',(DX,2.8,.76),(1.75,.68,.06),j=.006); [box('wood2',(DX+a,2.82,.37),(.1,.56,.74),j=.006) for a in(-.8,.8)]; box('wood2',(DX+.55,2.82,.55),(.5,.55,.36)); 
for z in(.64,.47): box('wood',(DX+.55,2.53,z),(.42,.03,.14)); ball('brass',(DX+.55,2.505,z),.022,10)
with at((DX-.1,2.88,.79),(0,0,.14)):            # terminal: porthole screen in a shell (antennae cleanly below shelf!)
    lathe('enamel2',[(0,0),(.2,0),(.22,.03),(.1,.07),(.08,.12)],n=28); 
    with at((0,0,.36),(H90-.1,0,0)): lathe('enamel2',[(0,-.2),(.12,-.19),(.24,-.08),(.29,.04),(.3,.1),(.25,.12)],n=36); band('brass',.22,.26,.06,(0,0,.12),n=36); sheet('screen',lambda u,v:(cos(u*tau)*.225*v,-sin(u*tau)*.225*v,.145-.035*v*v),36,4,uv=lambda u,v:(.5+.5*v*cos(u*tau),.5-.5*v*sin(u*tau))); [cyl('metal2',(a*.3,0,.02),.05,.08,(0,H90,0),12) for a in(-1,1)]; tube('metal2',[(.1,.26,0),(.15,.34,-.01),(.17,.40,0)],.01,6); ball('glowpink',(.17,.41,0),.026,10); tube('metal2',[(-.08,.27,0),(-.10,.34,-.01)],.01,6); ball('glowcyan',(-.10,.35,0),.02,10)
    box('enamel2',(0,-.28,.025),(.46,.17,.04),(.1,0,0)); [cyl(R.choice(['enamel','glowpink','paper','gold','paper']),(-.18+.052*i,-.335+.05*j,.045+.005*j),.018,.022,n=8) for i in range(8) for j in range(3)]
# writing workspace: manuscript sheet, inkwell + feather quill, warm brass desk lantern, scrolls & stacked books
sheet('map3',lambda u,v:((u-.5)*.26,(v-.5)*.20,.004+.012*(abs(2*u-1)**2)*(u>.5)),8,1,m=T((DX+.35,2.64,.792),(0,0,-.12)))
with at((DX+.53,2.58,.79)):                    # faceted glass inkwell + feather quill facing the room
    lathe('glassC',[(0,0),(.032,0),(.034,.035),(.016,.05),(.018,.06),(0,.06)],n=8); band('brass',.016,.022,.014,(0,0,.055),n=12)
    tube('paper',[(0,0,.045),(.035,-.012,.135),(.078,-.025,.225)],lambda t:.004-.0015*t,5,k=3)
    sheet('paper',lambda u,v:V((.025+.06*v,-.01-.016*v,.105+.13*v))+V((-.038*(.5-u)*sin(v**.75*pi),-.008*(.5-u),.024*(.5-u)*sin(v**.75*pi))),3,6,pid=.55,tint=.5)
with at((DX+.72,2.71,.79)):                    # warm brass & glass desk lantern
    lathe('brass',[(0,0),(.068,0),(.072,.02),(.058,.032)],n=20); lathe('glowwarm',[(.05,.032),(.055,.11),(.05,.175)],n=18)
    lathe('brass',[(.068,.175),(.055,.21),(.025,.245),(0,.255)],n=20); ring('brass',.024,.005,(0,0,.275),(H90,0,0),n=14,m=5)
    for i in range(4): a=i*H90+.4; tube('brass',[(cos(a)*.058,sin(a)*.058,.025),(cos(a)*.062,sin(a)*.062,.18)],.005,5,k=1)
bottle(DX+.60,2.99,.79,'a',.9); pot(DX+.77,2.99,.79,.44); scroll((DX+.41,2.92,.822),.32,(H90,0,.85)); scroll((DX+.46,2.98,.822),.28,(H90,0,.92))
for i,m in enumerate(('bookC','bookE','bookA','bookB')):
    rz=U(-.22,.22); box(m,(DX-.68,2.8,.81+i*.045),(.22,.3,.042),(0,0,rz)); box('paper',(DX-.675,2.796,.81+i*.045),(.224,.282,.028),(0,0,rz))
    box('brass',(DX-.68,2.655,.81+i*.045),(.16,.01,.01),(0,0,rz))
# wall items around the desk: hanging key/tool rack (clear of shelf bracket!), small brass astrolabe, and carved ritual mask
with at((-2.16,Y1-.035,1.48)):                 # wooden key & amulet peg rail left of right shelf bracket (-1.87)
    box('wood2',(0,0,0),(.34,.035,.045))
    for i,dx in enumerate((-.125,-.042,.042,.125)):
        cyl('brass',(dx,-.025,0),.007,.04,(H90,0,0),8)
        if i<2:                                # ornate brass keys
            ring('brass',.018,.0045,(dx,-.035,-.025),(H90,0,0),n=12,m=5); tube('brass',[(dx,-.035,-.042),(dx,-.035,-.125)],.0045,6,k=1); box('brass',(dx+.012,-.035,-.108),(.022,.007,.026))
        elif i==2:                             # hanging crystal fob
            tube('cord2',[(dx,-.035,0),(dx,-.035,-.06)],.0035,4,k=1); spike('crystal',dx,-.035,-.062,.016,.075,(pi,0,0))
        else:                                  # brass plumb-bob
            tube('cord2',[(dx,-.035,0),(dx,-.035,-.09)],.0035,4,k=1); lathe('brass',[(0,-.14),(.02,-.105),(.006,-.09),(0,-.09)],(dx,-.035,0),n=12)
with at((-1.86,Y1-.055,1.18),(H90,0,0)):       # small brass wall astrolabe right of terminal
    cyl('brass',(0,0,-.025),.016,.04,n=10); band('brass',.105,.13,.024,n=32); band('copper',.058,.072,.028,n=24); ball('gold',(0,0,.012),.02,10)
    for i in range(4): a=i*H90+pi/4; box('brass',(cos(a)*.08,sin(a)*.08,0),(.1,.01,.014),(0,0,a))
with at((-W+.035,2.52,1.48),(0,0,0),1.18):     # carved horned ritual wall mask on bare left wall beside desk
    mk=dict(pid=.86,tint=.5)
    ball('wood2',(.035,0,0),.13,20,(.48,.92,1.35),**mk); box('wood',(.088,0,.01),(.035,.034,.11),**mk)
    for s in(-1,1):
        ball('brass',(.076,s*.048,.045),.024,12,(.55,1.2,.85)); ball('glowwarm',(.086,s*.048,.045),.013,10)
        tube('wood',[(.062,s*.018,.085),(.080,s*.075,.075),(.068,s*.095,.02)],.016,8,**mk)
        tube('wood2',[(.03,s*.075,.14),(.05,s*.115,.22),(.065,s*.105,.29)],lambda t:.022-.014*t,8)
        tube('flagB',[(.064,s*.060,-.032),(.068,s*.088,-.072)],.014,6)
        tube('gold',[(.066,s*.048,-.055),(.070,s*.078,-.092)],.011,6)
    prism('cloth1',[(-.032,0),(.032,0),(0,.07)],.02,(.076,0,.10),(H90,0,H90)); box('dark',(.08,0,-.075),(.02,.075,.022))
    for i in range(5):
        dy=(i-2)*.030; zc=-.172*math.sqrt(max(.1,1-(dy/.118)**2))+.014
        ball('brass',(.042,dy,zc),.0085,7); tube('fringe',[(.042,dy,zc),(.046,dy,zc-.078)],.0055,5,k=1)
lathe('wood2',[(.02,.0),(.03,.3),(.05,.42)],(DX+.15,2.1,0),n=10) if 0 else None
with at((DX+.05,2.12,0)):
    for i in range(3): a=i*tau/3+.4; tube('wood2',[(cos(a)*.22,sin(a)*.22,0),(cos(a)*.1,sin(a)*.1,.42)],.026,8,k=1)
    band('brass',.13,.16,.025,(0,0,.2),n=20); lathe('cloth1',[(0,.42),(.19,.42),(.21,.46),(.2,.5),(.1,.53),(0,.535)],n=24)
# ---- shelves
shelf('B',-3.35,-1.75,1.62); fill('B',-3.3,-1.8,1.62); shelf('B',-3.2,-1.75,2.1); fill('B',-3.2,-1.8,2.1)
for z in(.12,.52,.92,1.32): box('wood',(2.85,2.98,z),(1.3,.36,.045),j=.004)
for x in(2.2,3.5): box('wood2',(x,2.98,.72),(.06,.38,1.44),j=.005)
for z in(.12,.52,.92): books(2.28,2.97,z+.022,.5+U(0,.2),'x')
# bookcase curiosities: brass mortar & pestle (bottom), carved curiosity box + scrolls (middle), labeled bottles (top)
with at((3.16,2.92,.142)):
    lathe('brass',[(0,0),(.055,0),(.078,.04),(.085,.095),(.072,.095),(.055,.04),(0,.03)],n=20); tube('wood2',[(-.01,0,.04),(.055,-.02,.155)],lambda t:.016-.004*t,8,k=1)
bottle(3.36,2.93,.142,k='a',s=1.0)
with at((3.22,2.94,.542),(0,0,.08)):
    box('wood2',(0,0,.055),(.26,.18,.11),j=.004); box('brass',(0,-.094,.065),(.055,.014,.045)); scroll((-.02,0,.135),.22,(H90,0,H90+.1)); scroll((.03,.04,.135),.2,(H90,0,H90-.08))
for i in range(3): bottle(3.07+i*.145,2.93,.942,k=R.choice('ace'),s=U(.9,1.15))
for i,x in enumerate((2.33,2.49,2.72,2.865,3.02,3.21,3.38)): [lambda:bottle(x,2.95,1.345,k='ace'[i//3],s=1.3),lambda:pot(x,2.97,1.345,.55),lambda:crystal(x,2.95,1.345,1.2)][i%3]()
shelf('R',1.85,2.95,1.95); fill('R',1.9,2.9,1.95); shelf('R',-2.8,-1.85,1.5); fill('R',-2.75,-1.9,1.5); shelf('R',-2.3,-.9,2.0) if 0 else None; shelf('R',-1.95,-.95,.98); fill('R',-1.9,-1.0,.98)
shelf('B',2.1,3.4,2.2); fill('B',2.15,3.35,2.2)
# ---- old robot dozing by the bookcase, with charging box on plaster above stone wainscot & solid open-end wrench
with aside(): ROBOT,PORT=robot((1.95,2.35,0),-.75)
for _ in range(224): R.random()                # as many as an earlier robot drew: all that is built after him stays as it was
box('brass',(1.84,Y1-.03,.72),(.12,.05,.15)); ball('glowcyan',(1.84,Y1-.06,.76),.014,8); cyl('iron',(1.84,Y1-.06,.69),.02,.05,(H90,0,0),10)
tube('cable1',[(1.84,Y1-.08,.69),(1.84,3.02,.52),(1.80,2.95,.24),(1.735,2.86,.044),(1.75,2.70,.044),PORT@V((-.018,0,.040)),PORT@V((0,0,0))],.014,7)
with at((1.48,2.02,.010),(0,0,.62)):           # solid open-end brass wrench on the floorboards beside the robot
    W_POLY=[(.155,-.026),(.155,-.013),(.115,-.013),(.115,.013),(.155,.013),(.155,.026),(.126,.040),(.096,.028),(.080,.014),(-.080,.013),(-.094,.024),(-.120,.034),(-.146,.022),(-.146,.010),(-.112,.010),(-.112,-.010),(-.146,-.010),(-.146,-.022),(-.120,-.034),(-.094,-.024),(-.080,-.013),(.080,-.014),(.096,-.028),(.126,-.040)]
    prism('brass',W_POLY,.014); box('metal2',(0,0,.008),(.115,.011,.003))
# ---- left foreground: chest, scroll pot, staff, helmet
with at((-2.75,-2.9,0),(0,0,.35)):
    box('wood',(0,0,.24),(1.0,.56,.46),j=.006); band('wood',0.02,.28,.98,(0,0,.47),(0,H90,0),pi*.5,pi*1.5,14)
    for x in(-.4,0,.4): box('metal',(x,0,.24),(.07,.59,.48)); band('metal',.27,.3,.07,(x,0,.47),(0,H90,0),pi*.5,pi*1.5,14)
    box('brass',(0,-.3,.43),(.15,.05,.17)); ball('glowcyan',(0,-.33,.43),.03,10)
if 1:
    with at((-1.95,-1.55,.02),(-.12,.06,1.45)):      # space helmet, on the rug, turned so its visor shows in profile from home
        ball('enamel',(0,0,.2),.23,26,(1,1,.98)); lathe('visor',[(.17,0),(.14,.06),(.07,.095),(0,.105)],(0,-.135,.22),(H90,0,0),n=28); band('gold',.165,.2,.07,(0,-.14,.22),(H90,0,0),n=32); band('copper',.17,.21,.07,(0,0,.02),n=30); [cyl('metal2',(s*.235,0,.2),.07,.05,(0,H90,0),16) for s in(-1,1)]; tube('cord',[(.2,.1,.08),(.398,.155,.07),(.548,-.053,.057),(.421,-.299,.019),(.601,-.417,.008)],.02,7)   # heights undo the helmet's tilt so the cord lies on the rug
        # an antenna and rivets round the collar, set aside from R so nothing built after them moves
        with aside(): tube('metal2',[(.06,.1,.38),(.08,.13,.5),(.1,.15,.58)],.006,6,pid=.83,tint=.4); lathe('glowcyan',[(0,-.018),(.016,0),(0,.018)],(.1,.15,.6),n=10,pid=.84,tint=.5)
        with aside():
            for i in range(10): a=i*tau/10+.3; lathe('brass',[(0,0),(.011,0),(.008,.008),(0,.01)],(cos(a)*.205,sin(a)*.205,.055),(0,0,0),n=8,pid=.85,tint=.5)
pot(-3.15,-1.95,0,1.5,'potA',[(0,0),(.1,0),(.15,.1),(.15,.2),(.1,.3),(.12,.33),(.1,.33),(.08,.29)]); 
for i in range(5): a=i*tau/5; scroll((-3.15+cos(a)*.07,-1.95+sin(a)*.07,.6),U(.5,.75),(-sin(a)*.12,cos(a)*.12,0))
tube('wood2',[(-3.2,1.84,0),(-3.34,1.88,1.0),(-3.5,1.92,1.8)],.024,8); spike('crystal',-3.5,1.92,1.78,.05,.24,(0,-.15,0)); band('brass',.03,.05,.05,(-3.495,1.92,1.77),n=14)
WIDE=[(0,0),(.1,0),(.13,.06),(.15,.2),(.12,.24),(.14,.27),(.12,.27),(.1,.23),(0,.23)]
pot(-1.49,2.81,0,1.2,'potB',WIDE); pot(3.16,-1.24,0,1.7,'potC',WIDE); pot(2.95,-1.75,0,1.0,'potA'); pot(1.22,2.66,0,.95,'potC',WIDE)
# plants: fat alien succulents and fronds
with aside(): pot(-1.81,2.98,2.122,.35,'potB',WIDE); lathe('dark',[(.102,.21),(.092,.232),(0,.246)],(1.22,2.66,0),s=.95,n=16)
frond(-1.49,2.81,.28,10,.48,'leafA',.48); frond(3.16,-1.24,.4,12,.76,'leafB',.38); frond(1.22,2.66,.23,8,.48,'leafB',.62); frond(-1.81,2.98,2.20,9,.21,'leafA',.42)
for i in range(5): a=i*tau/5; tube('leafB',[(2.95,-1.75,.3),(2.95+cos(a)*.1,-1.75+sin(a)*.1,.5),(2.95+cos(a)*.2,-1.75+sin(a)*.2,.62+.1*(i%2))],lambda t:.03-.012*t,8); ball(['glowpink','shroom'][i%2],(2.95+cos(a)*.2,-1.75+sin(a)*.2,.65+.1*(i%2)),.06,12)
# ---- hanging things
lantern(-1.35,FY,2.5,3.1); lantern(-1.95,1.6,2.45,3.2,'glowpink',.85); lantern(1.9,1.55,2.55,3.2,'glowwarm',.8); lantern(1.05,FY,2.72,3.1,'glowcyan',.7); lantern(-3.0,-3.2,2.3,3.3,'glowwarm',1)
for x,y in((-2.25,FY),(-.75,1.55),(-1.5,1.55),(.5,FY),(1.5,1.55),(-.2,FY)):        # herb bunches
    z=3.1 if abs(x)<2 else 2.94; tube('cord',[(x,y,z),(x,y,z-.25)],.006,5,k=1); m=R.choice(['leafA','leafB','herb']); tips=[]
    for i in range(13):
        a=U(0,tau); q=U(.05,.13); l=U(.25,.45); tip=V((x+cos(a)*q,y+sin(a)*q,z-.2-l)); tips.append((l,tip))
        tube(R.choice([m,m,'herb']),[(x,y,z-.2),(x+cos(a)*q*.4,y+sin(a)*q*.4,z-.2-l*.5),tip],lambda t:.006+.016*sin(t*pi*.9),5,k=3)
    for _,tip in sorted(tips,key=lambda p:-p[0])[:4]:
        ball(R.choice(['shroom','glowpink','gold']),tip+V((0,0,-.01)),.028,8)
    band('cloth1',.02,.032,.04,(x,y,z-.21),n=10)
tube('cable1',[(-1.60,FY+.115,3.16),(-1.26,FY+.140,2.87),(-.92,FY+.145,2.80),(-.58,FY+.140,2.87),(-.26,FY+.115,3.16)],.014,6); tube('cable2',[(.26,FY+.122,3.16),(.59,FY+.145,2.95),(.93,FY+.150,2.88),(1.27,FY+.145,2.95),(1.60,FY+.122,3.16)],.02,6); tube('cable2',[(-1.65,1.716,3.16),(-1.30,1.738,2.96),(-.95,1.745,2.90),(-.60,1.738,2.96),(-.26,1.716,3.16)],.014,6); cable((-1.6,FY,3.2),(-1.65,1.6,3.2),.3,'cable1',.018); cable((1.6,FY,3.2),(1.6,1.6,3.2),.35,'cable3');
tube('cable1',[(-3.03,2.82,1.15),(-3.1,2.83,1.14),(-3.16,2.9,1.06),(-3.2,3.02,1.05),(-3.21,3.08,1.14),(-3.21,3.1,1.24)],.015,8)
box('brass',(-3.21,Y1-.03,1.3),(.15,.06,.19)); cyl('iron',(-3.21,3.1,1.26),.026,.06,n=14); ball('glowcyan',(-3.21,3.135,1.35),.017,10)

rail=lambda x:1.7+1.33*math.sqrt(1-((x-1.95)/1.37)**2)                        # height of the back arches' rail
def knot(x,y=1.6): z=rail(abs(x))-.025; tube('cord2',[(x,y-.112,z+.04),(x,y+.112,z+.04),(x,y+.112,z-.04),(x,y-.112,z-.04)],.011,6,k=3,closed=True); ball('cord2',(x,y-.12,z-.05),.02,10); return (x,y-.12,z-.05)
bx,by,bz=2.5,1.47,2.44                         # the many-armed one: a rope from each end of its pole to the rail
for d in(-.33,.33): tube('cord2',[knot(bx+d),(bx+d,by,bz+.02)],.009,6,k=1); ring('cord2',.02,.008,(bx+d,by,bz),(0,H90,0),n=12,m=6)
banner('bannerA',bx,by,bz,.62,.93)
bx,bz=-2.62,2.56; p=knot(bx)                   # the wheel: one loop of rope over a single knot, as a picture hangs
for d in(-.27,.27): tube('cord2',[p,(bx+d,by,bz+.02)],.009,6,k=1); ring('cord2',.02,.008,(bx+d,by,bz),(0,H90,0),n=12,m=6)
banner('bannerB',bx,by,bz,.56,.86,0,.2)
# wall instruments
def sun(x,z,r,wall='B',y=0):
    c,rot=((x,Y1-.08,z),(H90,0,0)) if wall=='B' else ((-W+.06,y,z),(H90,0,H90)) if wall=='L' else ((W-.06,y,z),(H90,0,-H90))
    with at(c,rot):
        band('brass',r*.82,r,.04,n=40); band('copper',r*.5,r*.58,.05,n=32); (lathe('glowcyan',[(r*.3,0),(r*.2,.04),(0,.06)],n=20) if r<.2 else disc_face('dial',r*.3,.035,20)); band('brass',r*.28,r*.36,.07,n=24)
        for i in range(12): a=i*tau/12; box('brass',(cos(a)*r*.7,sin(a)*r*.7,0),(r*.26,.014,.02),(0,0,a)); prism('gold',[(-.03*r*4,0),(0,-.1*r),(.22*r,0),(0,.1*r)],.025,(cos(a)*r*1.06,sin(a)*r*1.06,0),(0,0,a))
sun(-2.5,2.52,.2) ; sun(0,1.84,.22,'L',-2.28) ; sun(0,1.55,.3,'L',-3.0); sun(0,1.84,.2,'R',-1.06) ; sun(0,1.94,.135,'L',2.18)
# ---- more of everything: pennants, vines, pipes, hanging gardens, charts
pennants((-3.3,-.6,2.85),(0,.1,4.0),.3,13); pennants((3.3,-.9,2.85),(0,.1,4.0),.3,13); pennants((-1.9,1.48,3.24),(1.9,1.48,3.24),.11,17); pennants((-3.24,2.95,2.68),(-1.2,2.95,3.70),.10,9); pennants((3.24,2.95,2.68),(1.2,2.95,3.70),.10,9)
vine([(-2.1,FY-.13,3.04),(-1.6,FY-.14,3.19),(-.9,FY-.13,3.04),(-.2,FY-.14,3.24),(.7,FY-.13,3.06),(1.5,FY-.14,3.19),(2.1,FY-.13,3.04)],80); vine([(0,FY-.1,3.4),(.1,FY-.1,3.8),(-.1,FY-.08,4.2)],18)
vine([(3.35,2.97,2.6),(2.2,2.97,3.05),(1.75,2.97,3.18),(1.15,2.96,3.62),(.35,2.96,3.76),(-.55,2.96,3.58),(-1.5,2.97,3.08),(-1.75,2.97,2.6)],80,'leafA')
vine([(-3.47,1.49,2.58),(-3.47,.82,2.59),(-3.44,.1,2.53),(-3.47,-.72,2.59),(-3.47,-1.52,2.58)],34)
vine([(3.42,.95,2.57),(3.47,.56,2.59),(3.43,.1,2.53),(3.47,-.72,2.59),(3.47,-1.52,2.58)],32); vine([(3.47,-1.74,2.58),(3.47,-2.35,2.59),(3.43,-2.9,2.53),(3.47,-3.55,2.58)],28)
for x,y,z,k in((-.55,.2,2.75,0),(2.15,-2.2,2.55,1),(-2.55,-1.95,2.52,2),(.95,.5,3.0,1)):     # hanging gardens
    tube('cord',[(x,y,z+.3),(x,y,4.3)],.007,4,k=1); lathe(['glassB','potC','glassC'][k],[(0,-.14),(.09,-.12),(.15,-.03),(.15,.04),(.12,.09),(.1,.09)],(x,y,z),n=20); band('brass',.14,.165,.025,(x,y,z+.02),n=20)
    for i in range(3): a=i*tau/3; tube('cord',[(x+cos(a)*.15,y+sin(a)*.15,z+.02),(x,y,z+.3)],.005,4,k=1)
    frond(x,y,z+.06,8,.34,'leafB' if k else 'leafA',1.2)
    for i in range(4): a=i*1.6+.3; vine([(x+cos(a)*.12,y+sin(a)*.12,z+.08),(x+cos(a)*.2,y+sin(a)*.2,z-.05),(x+cos(a)*.19,y+sin(a)*.19,z-U(.25,.5))],9,r=.007)
# pipes on the right wall: up from the floor, along, and out through the roof, one inside the other at each bend
PX=W-.22
for i,(m,r) in enumerate((('copper',.045),('metal2',.032),('brass',.025))):
    z=1.25-.13*i; y0,y1=-.78+.13*i,1.0+.13*i; tube(m,elbows([(PX,y0,.02),(PX,y0,z),(PX,y1,z),(PX,y1,2.86)],[.36-.13*i,.1+.13*i]),r,12,k=1)
    band('iron',r*.9,r+.022,.05,(PX,y0,.035),n=18); band('iron',r*.9,r+.02,.06,(PX,y1,2.74),n=18)
    for y in(.72,.1,-.36): band('iron',r*.9,r+.014,.05,(PX,y,z),(H90,0,0),n=16)
box('metal',(PX-.01,1.13,2.785),(.26,.46,.035),(0,math.atan(.5),0)); [ball('brass',(PX-.01+dx,1.13+dy,2.765-dx*.5),.014,8) for dx in(-.1,.1) for dy in(-.2,.2)]   # roof flange
for y in(.72,.1,-.36): box('iron',(W-.08,y,1.12),(.2,.05,.4)); [ball('brass',(W-.185,y,z),.013,8) for z in(1.185,1.055)]
for y,z,r in((.42,1.25,.1),(-.13,1.12,.075)):
    with at((PX-.1,y,z),(0,-H90,0)): ring('cloth1',r*.9,.012,n=24,m=8); [box('cloth1',(0,0,0),(r*1.7,.015,.015),(0,0,i*pi/3)) for i in range(3)]; cyl('iron',(0,0,-.04),.015,.1); ball('brass',(0,0,.005),.02,8)
for (y,z,w,h,rz),mp in zip(((.25,1.92,.5,.36,.04),(.7,1.78,.34,.46,-.06),(-.45,1.75,.36,.27,.05)),('map','map2','map3')):   # pinned star charts & schematics
    sheet(mp,lambda u,v:(W-.075-.03*abs(2*u-1)**3*(v<.5),y+(u-.5)*-w+(v-.5)*rz*w,z+(v-.5)*h+(u-.5)*rz*h),8,2); ball('cloth1',(W-.09,y,z+h*.46),.016,8)
lantern(-.45,FY,2.8,3.1,'glowpink',.6); lantern(2.35,FY,2.58,2.94,'glowwarm',.75); lantern(.0,.9,3.1,4.3,'glowwarm',1.1)
for i in range(9): x=-.5+i*.2; l=.12+.1*(i%3); tube('cord',[(x,3.02,3.62),(x,3.02,3.6-l)],.004,4,k=1) if 0 else None
pot(-3.2,2.15,0,1.1,'potC',WIDE); frond(-3.2,2.15,.25,9,.55,'leafB'); scroll((-.75,-.95,.05),.4,(H90,0,.8)); scroll((1.82,1.10,.031),.36,(H90,0,-.45))
for m,x,y,rz in(('bookA',-.6,.35,.3),('bookC',-.63,.33,.7),('bookE',-.6,.36,.1)): box(m,(x,y,.05+.05*('ACE'.index(m[-1]))),(.3,.22,.045),(0,0,rz)); box('paper',(x+.004,y-.004,.05+.05*('ACE'.index(m[-1]))),(.303,.205,.03),(0,0,rz))
# ---- cat tree by the window, with its tenants
R.seed(5)
def tail_mesh(m,P,r0,r1,n=12,uvs=(1,1),swap_uv=False,**kw):  # smooth tapering limb/tail with normalized UVs
    Q=smoothpath(P,8); N=len(Q); L=[0]
    for a,b in zip(Q,Q[1:]): L.append(L[-1]+(b-a).length)
    up=None; rings=[]
    for i,p in enumerate(Q):
        d=(Q[min(i+1,N-1)]-Q[max(i-1,0)]).normalized()
        if up is None: up=d.orthogonal().normalized()
        up=(up-d*up.dot(d)).normalized(); sd=d.cross(up)
        t=L[i]/max(1e-6,L[-1]); rr=(r0+(r1-r0)*t)*(math.sqrt(max(0,1-((t-.92)/.08)**2)) if t>.92 else 1.)
        rings.append([p+(up*cos(tau*j/n)+sd*sin(tau*j/n))*rr for j in range(n+1)])
    vs=[]; fs=[]; us=[]
    for i in range(N): vs+=rings[i]
    for i in range(N-1):
        u0,u1=L[i]/L[-1]*uvs[0],L[i+1]/L[-1]*uvs[0]
        for j in range(n):
            a=i*(n+1)+j; b=(i+1)*(n+1)+j
            fs.append((a,a+1,b+1,b))
            v0,v1=j/n*uvs[1],(j+1)/n*uvs[1]
            us.append([(v0,u0),(v1,u0),(v1,u1),(v0,u1)] if swap_uv else [(u0,v0),(u0,v1),(u1,v1),(u1,v0)])
    emit(m,vs,fs,us,True,**kw)
def hj(i,j=0): return (sin(i*12.9898+j*78.233)*43758.5453)%1      # a fixed jitter that leaves R alone
RIGS={}                                        # for site/cats.js: each cat's frame, and where its parts turn, in that frame
def sstep(a,b,x): t=min(max((x-a)/(b-a),0.),1.); return t*t*(3-2*t)
def onpath(P):                                 # f(point) -> how far along smoothpath(P,8) its nearest point lies (0..1), as tube_surf's v; f.at(s) -> that point
    Q=smoothpath(P,8); L=[0]
    for a,b in zip(Q,Q[1:]): L.append(L[-1]+(b-a).length)
    def f(p):
        best=(1e9,0.)
        for i,(a,b) in enumerate(zip(Q,Q[1:])):
            d=b-a; t=min(max((p-a).dot(d)/max(d.length_squared,1e-12),0.),1.); e=(a+d*t-p).length_squared
            if e<best[0]: best=(e,(L[i]+d.length*t)/L[-1])
        return best[1]
    def at_(s):
        i=0
        while i<len(L)-2 and L[i+1]<s*L[-1]: i+=1
        return Q[i].lerp(Q[i+1],(s*L[-1]-L[i])/max(1e-9,L[i+1]-L[i]))
    f.at=at_; return f
def rnd(x): return [round(v,5) for v in x]
def tailrig(f,s0,ds):                          # six joints along the hanging end of a tail, from s0, ds apart; it swings about `sway` (outward from the slab's middle) and curls about `curl`
    P=[f.at(s0+j*ds) for j in range(6)]; out=V((P[0].x,P[0].y,0)).normalized()
    return dict(at=[rnd(p) for p in P],s=[s0,ds],sway=rnd(out),curl=rnd(out.cross(V((0,0,1)))))
def tube_surf(P,r0,r1):                        # tail_mesh's surface as a function: (u round, v along) -> point, normals outward
    Q=smoothpath(P,8); L=[0]; F=[]; up=None
    for a,b in zip(Q,Q[1:]): L.append(L[-1]+(b-a).length)
    for i,p in enumerate(Q):
        d=(Q[min(i+1,len(Q)-1)]-Q[max(i-1,0)]).normalized()
        if up is None: up=d.orthogonal().normalized()
        up=(up-d*up.dot(d)).normalized(); F.append((p,up,d.cross(up)))
    def f(u,v):
        v=min(max(v,0.),1.); s=v*L[-1]; i=0
        while i<len(L)-2 and L[i+1]<s: i+=1
        t=(s-L[i])/max(1e-9,L[i+1]-L[i]); (p0,u0,s0),(p1,u1,s1)=F[i],F[i+1]
        rr=(r0+(r1-r0)*v)*(math.sqrt(max(0,1-((v-.9)/.1)**2)) if v>.9 else 1.)
        return p0.lerp(p1,t)+(u0.lerp(u1,t)*cos(u*tau)+s0.lerp(s1,t)*sin(u*tau))*rr
    f.length=L[-1]; return f
def fur(m,surf,locks,uvf=lambda u,v:(u,v),na=8,ns=6,**k):
    """long fur as shingled locks lying on surf(u,v) (outward normals). Each lock (u,v,du,dv,w,lift,th[,cu]) roots at (u,v) and
    points to (u+du+cu,v+dv), curling by cu: w metres half-wide, pointed, its root sunk flush with the surface and its tip lifted lift
    metres off it. Each is painted as the coat beneath it, so stripes run on"""
    e=1e-4
    def fr(u,v):
        p=V(surf(u,v)); su=(V(surf(u+e,v))-V(surf(u-e,v)))/(2*e); sv=(V(surf(u,v+e))-V(surf(u,v-e)))/(2*e)
        return p,su,sv,su.cross(sv).normalized()
    for u0,v0,du,dv,w,lift,th,*cu in locks:
        def at_(a,s,u0=u0,v0=v0,du=du,dv=dv,w=w,cu=cu[0] if cu else 0):
            uc,vc=u0+du*s+cu*s*s,v0+dv*s; p,su,sv,n=fr(uc,vc); t=(su*(du+2*cu*s)+sv*dv).normalized(); x=w*(1-s)**1.3*(1+1.6*s)*cos(a*tau); sd=n.cross(t)
            return uc+x*sd.dot(su)/su.length_squared,vc+x*sd.dot(sv)/sv.length_squared
        def f(a,s,lift=lift,th=th,at_=at_):
            pu,pv=at_(a,s); q,_,_,nq=fr(pu,pv); sn=sin(a*tau); T=th*(1-s)**.5
            return tuple(q+nq*(lift*s*s-th*(1-s)**2+(T*sn*sn if sn>0 else -.35*T*sn*sn)))
        sheet(m,f,na,ns,uv=lambda a,s,at_=at_:uvf(*at_(a,s)),**k)
def cathead(c,rot,m,k,sleepy=False,ear_uv=(.14,.70),ruff=None,furnished=False,part=0,frame=None):
    """part: the cat's first rig number (see cat()); frame: the world -> the cat's own frame. Returns the head's ears and eyes, in that frame"""
    out=dict(ears=[],eyes=[])
    with at(c,rot), rig(lambda p:(part+2,1,0,0)):
        H=(frame@STACK[-1]).to_3x3(); out.update(side=rnd(H@V((1,0,0))),fwd=rnd(H@V((0,-1,0))))
        def skull(u,v):                        # sleek wedge-shaped feline skull with narrow sloped nose bridge, cheek ruff & tapered muzzle
            a=u*tau; th=.02+v*(pi-.04); st=sin(th); ct=-cos(th)
            cx=cos(a)*st; cy=sin(a)*st; cz=ct; fr=max(0.,-cy)
            nb=(fr**4.0)*math.exp(-(cx/.26)**2)*math.exp(-((v-.50)/.13)**2)
            sn=(fr**2.8)*math.exp(-(cx/.42)**2)*math.exp(-((v-.39)/.14)**2)
            ch=(abs(cx)**1.8)*math.exp(-((v-.43)/.17)**2)
            chin=fr*math.exp(-((v-.24)/.10)**2)
            return (cx*(.067+.007*ch)*(1-.28*sn),cy*.064-.011*nb-.023*sn+.006*chin,cz*.056-(.003*sn if v<.40 else 0.))
        sheet(m,skull,34,22,**k)
        if ruff: ruff(skull)
        # small muted-terracotta feline nose nestled flush on the sloped snout tip (snout tip sits at y≈-0.088)
        prism('catNose',[(-.0062,.0028),(0,-.0046),(.0062,.0028)],.006,(0,-.0885,-.0125),(H90-.20,0,0))
        for a in(-1,1):
            # closed sculpted 3D cupped cat ear (sinks smoothly into skull with same pid; true outward normals)
            with at((a*.039,.009,.035),(.06,a*.28,a*.22)), rig(lambda p,a=a:(part+3+(a>0),1,0,0)):
                E=frame@STACK[-1]; out['ears'].append(dict(at=rnd(E@V((0,0,-.006))),axes=[rnd((E.to_3x3()@V(e)).normalized()) for e in((1,0,0),(0,1,0),(0,0,1))]))
                def ear_o(u,v):
                    ang=u*tau; ca=cos(ang); sa=sin(ang)
                    tp=(1-v**.92); rx=.026*tp+.003*(1-v)+.0012; rb=.021*tp+.0022
                    rf=.005*tp+.0010; cup=.015*tp*sin(v*pi)
                    y=sa*rb if sa>=0 else sa*rf+(sa*sa)*cup
                    return (ca*rx,y-.004*v,-.016+.072*v)
                sheet(m,ear_o,18,8,uv=lambda u,v:(ear_uv[0]+.12*u,ear_uv[1]+.18*v),**k)
                # warm recessed inner ear hollow sitting 1.5mm in front of the exact ear_o cup (facing -y, outward normals)
                def ear_i(u,v):
                    vo=.30+.54*v; tp=(1-vo**.92); rx=.0175*tp+.0010
                    rf=.005*tp+.0010; cup=.015*tp*sin(vo*pi)
                    ang=(u-.5)*pi*.78; sa=-cos(ang)
                    return (sin(ang)*rx,sa*rf+(sa*sa)*cup-.004*vo-.0015,-.016+.072*vo)
                sheet('earInner',ear_i,8,6,pid=.44,tint=.5)
                if furnished:                  # pale furnishings curling out of the ear
                    for j,(x,z,h,c) in enumerate(((-.007,.000,.026,-.007),(-.002,.005,.032,-.004),(.003,.003,.030,.005),(.008,-.002,.022,.007))):
                        tube('cat3',[(x,-.005,z-.012),(x+c*.4,-.009,z+h*.45),(x+c,-.012,z+h*.8),(x+c*1.7,-.011,z+h)],lambda t:.0017*(1-t)**.7,5,k=4,pid=.45,tint=.5)
            # sleek slanted almond amber eye sitting flush on the brow/cheek socket (rz=+a*0.36 wraps cheek; ry=-a*0.20 lifts outer corner)
            with at((a*.027,-.0602,.009),(-.06,-a*.20,a*.36)), rig(lambda p,a=a:(part+5+(a>0),1,0,0)):
                E=frame@STACK[-1]; out['eyes'].append(dict(at=rnd(E@V((0,0,-.0015))),up=rnd((E.to_3x3()@V((0,0,1))).normalized())))
                ball('catEye',(0,0,0),.0133,16,(1.24,.45,.65 if sleepy else .75))
                ball('dark',(0,-.0055,-.0003 if sleepy else 0),.0044,10,(.48,.30,1.30 if sleepy else 1.55))
                ball('paper',(a*.0038,-.0069,.0020 if sleepy else .0024),.0016 if sleepy else .0019,8)
                # fine feline upper eyeliner hugging the almond contour cleanly
                lz=.0064 if sleepy else .0084
                tube('dark',[(-a*.0145,-.0014,-.0012),(-a*.0068,-.0054,lz-.0006),(0,-.0061,lz+.0005),(a*.0075,-.0052,lz+.0003),(a*.0152,-.0010,.0018)],.0016,6,k=3)
                tube('dark',[(-a*.0135,-.0016,-.0016),(0,-.0054,-.0070 if sleepy else -.0084),(a*.0140,-.0014,.0006)],.0008,5,k=3)
    return out
def cat(c,rz,s=1):                             # sitting longhaired ginger tabby: ruff, britches and plumed tail over mackerel stripes
    k=dict(pid=.37,tint=.5)
    with at(c,(0,0,rz),s):
        F=STACK[-1].copy(); Fi=F.inverted()     # rig parts 1-7: body (its neck turns with the head, its chest breathes), head, ears, eyes, tail
        def torso(u,v):
            a=u*tau; yc=.056*(1-v)**1.3-.044*(v**1.35); zc=.010+.282*v
            # full seated haunches -> arched chest -> graceful tapered neck blending cleanly into skull
            f=sin(min(1.,v*.84+.16)*pi)**.52
            rx=.084*f*(1-.44*v)+.036*(v**1.4); ry=.092*f*(1-.46*v)+.038*(v**1.4)
            if v>.76: t=(v-.76)/.24; rx=rx*(1-t)+.034*t; ry=ry*(1-t)+.036*t
            return (cos(a)*rx,yc+sin(a)*ry,zc)
        with rig(lambda p:(lambda q:(1,sstep(.215,.275,q.z),sstep(.07,.13,q.z)*(1-sstep(.19,.245,q.z)),0))(Fi@p)):
            sheet('tabbyBody',torso,30,22,**k)
            for a in(-1,1):                        # folded hind haunches, curved slender forelegs (seamless horizontal leg-bracelets) & neat ginger paws
                sheet('tabbyBody',lambda u,v,a=a:(a*.060+cos(u*tau)*sin(.03+v*(pi-.06))*.037,.032+sin(u*tau)*sin(.03+v*(pi-.06))*.064,.062-cos(.03+v*(pi-.06))*.052),18,12,uv=lambda u,v:(u,.18+.64*v),**k)
                tail_mesh('tabbyBody',[(a*.032,-.014,.190),(a*.031,-.044,.115),(a*.027,-.062,.056),(a*.025,-.068,.014)],.022,.0135,12,uvs=(.55,1.0),swap_uv=True,**k)
                ball('cat2',(a*.025,-.078,.013),.0185,12,(.95,1.38,.60),pid=.6,tint=.5)
                ball('cat2',(a*.068,-.008,.013),.019,12,(.90,1.28,.58),(0,0,-a*.28),pid=.61,tint=.5)
            # the ruff: tiers of locks from under the jaw, longest down the chest as a bib, shortest over the nape
            L=[]
            for r,(v,dv,lift,w,n) in enumerate(((.93,.15,.016,.019,17),(.85,.16,.018,.020,17),(.77,.16,.016,.020,16),(.69,.15,.012,.019,15),(.61,.14,.010,.018,14))):
                for i in range(n):
                    u=(i+.5*(r%2)+.3*(hj(i,r)-.5))/n; ch=max(0.,-sin(u*tau))          # ch: 1 at the chest, 0 at the nape
                    off=(u-.25)%1-.5                                                   # round from the middle of the chest
                    d=dv*(.75+.7*ch)*(.75+.5*hj(r,i))                                  # the bib parts down its middle and flows outward
                    L.append((u,v,.3*off*d*ch+.02*(hj(i,r+9)-.5),-d,w,lift*(.6+.5*ch),.006,(.025+.03*hj(i,r+3))*(1 if off>0 else -1)*(.3+ch)))
            fur('tabbyBody',torso,L,**k)
            for a in(-1,1):                        # britches over the haunches
                hs=lambda u,v,a=a:(a*.060+cos(u*tau)*sin(.03+v*(pi-.06))*.037,.032+sin(u*tau)*sin(.03+v*(pi-.06))*.064,.062-cos(.03+v*(pi-.06))*.052)
                fur('tabbyBody',hs,[((.25 if a<0 else -.05)+(i+.5*(r%2))*.07,v,0,-.26,.016,.010,.005) for r,v in enumerate((.74,.6,.46)) for i in range(5)],uvf=lambda u,v:(u,.18+.64*v),**k)
        def cheeks(skull):                     # the face framed: cheek ruff sweeping back and down from behind the whisker line
            C=[]
            for s in(-1,1):
                for j,(du,v,ddu,dv,w,l) in enumerate(((.16,.36,.04,-.10,.013,.008),(.19,.47,.04,-.11,.014,.010),(.21,.30,.035,-.14,.015,.013),
                                                     (.23,.42,.035,-.16,.016,.014),(.25,.54,.03,-.16,.015,.012),(.18,.24,.03,-.12,.014,.011),(.26,.30,.03,-.13,.015,.012))):
                    C.append((.75+s*du,v,s*ddu,dv*(.9+.2*hj(j,s)),w,l*(.85+.3*hj(s,j)),.004,s*.02))
            fur('tabbyHead',skull,C,**k)
        # the plume: round the haunch, over the cushion and the slab's rim (clear of it), a curl hanging below
        TP=[(.02,.132,.045),(.115,.152,.028),(.19,.09,.012),(.245,.025,-.035),(.248,-.005,-.085),(.24,-.025,-.125)]; tf=onpath(TP)
        TS=tube_surf(TP,.025,.013); Lt=TS.length
        tuv=lambda u,v:(1-(1-v)*Lt/.6,u)        # the bands as far apart as on the 60 cm tail it was, ending in its dark tip
        with rig(lambda p:(7,0,0,tf(Fi@p))):
            sheet('tabbyTail',TS,12,48,uv=tuv,pid=.41,tint=.5)
            T=[]; nr=round(.92*Lt/.0325)           # a row of locks every 3 cm, each 5 cm long, lying toward the tip
            for r in range(nr):
                v=.03+r*.92/nr
                for i in range(6):
                    u=(i+.5*(r%2)+.25*(hj(r,i)-.5))/6; c=V(TS(u,v))-(V(TS(0,v))+V(TS(.5,v)))/2
                    if v*Lt<.2 and c.normalized().z<-.25: continue                    # not under it, where it lies on the cushion
                    T.append((u,v,.02*(hj(i,r)-.5),.051/Lt,.011,.010,.005))
            fur('tabbyTail',TS,T,uvf=tuv,pid=.41,tint=.5)
        h=cathead((0,-.044,.298),(.06,0,.20),'tabbyHead',k,sleepy=False,ear_uv=(.08,.55),ruff=cheeks,furnished=True,part=0,frame=Fi)
        RIGS['tabby']=dict(frame=rnd(x for r in F for x in r),part=0,head=dict(at=[0,-.03,.245],**h),
                           breath=dict(at=[0,.005,.15],k=[1,1,0]),tail=tailrig(tf,round(tf(V(TP[3]))-.03,4),.05))
def loaf(c,rz,s=1):                            # loafing calico cat: unified smooth body, large black flank spot, sleepy amber eyes
    k=dict(pid=.52,tint=.5)
    with at(c,(0,0,rz),s):
        F=STACK[-1].copy(); Fi=F.inverted(); hc=V((-.108,-.030,.128))    # rig parts 9-15, as the tabby's
        def lbody(u,v):
            a=u*tau; th=.03+v*(pi-.06); st=sin(th); ct=-cos(th)
            ca=cos(a); sa=sin(a)
            rx=.165 if ca>0 else .144; ry=.096*(1-.14*max(0.,-ca))
            x=.015+ca*st*rx; y=.010+sa*st*ry
            z=.066+ct*.073+.012*sin(v*pi)*max(0.,ct)
            # soft tucked front-paw loaf bulges & gentle neck rise toward nestled head
            pw=math.exp(-((x+.112)/.044)**2)*math.exp(-((z-.024)/.024)**2)*max(0.,-sa)
            nk=math.exp(-((x+.105)/.045)**2)*math.exp(-((y+.025)/.045)**2)*max(0.,ct)
            y-=.018*pw; z=max(.006,z+.018*nk)
            return (x,y,z)
        with rig(lambda p:(lambda q:(9,(1-sstep(.045,.09,(q-hc).length))*sstep(.05,.095,q.z),sstep(-.11,-.05,q.x)*(1-sstep(.09,.15,q.x)),0))(Fi@p)):
            sheet('calico',lbody,34,20,**k)
        TP=[(.165,.04,.045),(.22,-.025,.026),(.205,-.12,.024),(.16,-.20,-.005),(.142,-.23,-.075),(.156,-.23,-.155)]; tf=onpath(TP)
        with rig(lambda p:(15,0,0,tf(Fi@p))):
            tail_mesh('tortie',TP,.020,.009,12,uvs=(.65,.22),pid=.55,tint=.5)
        h=cathead((-.108,-.030,.128),(.03,0,-.12),'calicoHead',k,sleepy=True,ear_uv=(.64,.80),part=8,frame=Fi)
        RIGS['calico']=dict(frame=rnd(x for r in F for x in r),part=8,head=dict(at=[-.08,-.02,.10],**h),
                            breath=dict(at=[.015,.010,.006],k=[0,1,1]),tail=tailrig(tf,round(tf(V(TP[3]))-.03,4),.055))
def limbwood(P,r0,r1,n=20,k=8,flare=0,**kw):   # driftwood: ridged, twisting, never quite round
    q=R.random()*50; tube('drift',P,lambda t:r0+(r1-r0)*t+flare*math.exp(-t*9),n,k,af=lambda a,L:1+.13*sin(a*3+L*6+q)+.1*sin(a*5-L*9+q)+.2*noise.noise(V((cos(a)*1.3+q,sin(a)*1.3,L*6))),pid=.64,tint=.5,**kw)
def slab(x,y,z,r,m=None):                      # a slice of trunk, and perhaps a cushion
    q=R.random()*9; f=lambda a,_:1+.05*sin(2*a+q)+.035*sin(3*a+q*2)+.015*sin(7*a)
    lathe('wood2',[(r*.97,z-.04),(r,z-.02),(r*.98,z)],(x,y,0),n=40,rf=f); lathe('drift',[(0,z-.04),(r*.97,z-.04)],(x,y,0),n=40,rf=f); lathe('cutwood',[(r*.98,z),(0,z)],(x,y,0),n=40,rf=f)
    for g in(.72,.45): ring('fringe',r*g,.003,(x,y,z),n=36,m=5,rf=lambda a:f(a,0)) if not m else None
    if m: lathe(m,[(r*.66,z),(r*.84,z+.018),(r*.86,z+.045),(r*.76,z+.066),(r*.6,z+.056),(r*.45,z+.04),(0,z+.036)],(x,y,0),n=64,sharp=99,rf=lambda a,_:(1+.03*sin(a*16)+.02*sin(a*5+q))*f(a,0))
with at((-1.16,2.56,0)):
    limbwood([(.06,.0,-.02),(.03,.0,.2),(.075,.0,.46),(.03,.02,.76),(-.07,.02,1.05),(-.17,.0,1.35)],.105,.05,24,flare=.07)
    limbwood([(-.07,.01,1.04),(-.2,-.02,1.17),(-.32,-.03,1.345)],.045,.028)                              # fork under the top
    limbwood([(-.02,-.02,.04),(-.12,-.05,.3),(-.2,-.05,.46),(-.29,-.06,.625)],.08,.048)                  # second stem
    limbwood([(.04,.01,.66),(.14,-.02,.78),(.26,-.04,.835),(.36,-.05,.9)],.06,.034); limbwood([(.05,-.02,.26),(.15,-.07,.36),(.27,-.1,.395),(.33,-.1,.45)],.055,.03)
    for a,l in((.2,.36),(1.3,.28),(2.5,.3),(3.5,.34),(4.5,.3),(5.5,.33)):                                  # roots
        c,d=cos(a),sin(a); limbwood([(.05+c*.03,d*.03,.24),(.05+c*.12,d*.12,.09),(.05+c*.22,d*.22,.035),(.05+c*l+d*.05,d*l-c*.05,.008)],.07,.02,14)
    limbwood([(-.05,-.1,.1),(-.1,-.17,.2),(-.13,-.2,.28)],.042,.036,14); e=V((-.03,-.03,.08)).normalized(); lathe('cutwood',[(.036,0),(0,0)],V((-.13,-.2,.28))+e*.003,e.to_track_quat('Z','Y').to_euler(),n=16)   # a sawn-off branch
    for x,y,z,q in((.1,-.075,.5,.035),(-.015,-.065,.82,.03),(.02,-.1,.33,.032)): ball('drift',(x,y+.02,z),q*1.5,18,(.85,.75,1.35),pid=.64,tint=.5); ball('wood2',(x,y-.012,z),q*.62,12,(.6,.5,1.25),(0,.3,0))        # knots, each with a hollow
    slab(-.22,0,1.385,.25,'flagB'); slab(-.31,-.06,.665,.18,'flagE'); slab(.36,-.05,.93,.215,'flagD'); slab(.36,-.1,.48,.17); lathe('potC',[(0,0),(.03,0),(.048,.03),(.052,.045),(.044,.045),(.03,.02),(0,.02)],(.4,-.12,.48),n=18)
    cat((-.22,.0,1.425),.12,1.15); loaf((.35,-.05,.968),.1,1.0)
# ---------------------------------------------------------------- outside: alien forest
R.seed(7)
outside(WC)
out=[k for k in B if k.startswith('o_')]+[k for k in B if k.startswith('glow')]+['fire','screen','dial']
objs=build(skip_ao=out,ao='--no-ao' not in sys.argv,fine=walls.EVEN)
if '--no-ao' not in sys.argv: lamplight.bake(objs); walls.tidy(objs)
RIGS['robot']={k:rnd(x for r in F for x in r) for k,F in ROBOT.items()}
bpy.context.scene['rig']=json.dumps(RIGS)     # the glb's scene extras: site/cats.js and site/robot.js read them
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/cabin.blend')
bpy.ops.export_scene.gltf(filepath=HERE+'/../site/assets/cabin.glb',export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_attributes=True,export_yup=True,export_animations=False,export_extras=True)
print('OBJS',len(objs),'TRIS',sum(len(p.vertices)-2 for o in objs for p in o.data.polygons),'SEC',round(time.time()-t0))
