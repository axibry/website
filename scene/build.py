"""Builds the cabin and writes site/assets/cabin.glb.  Run: .venv-blender/bin/python scene/build.py [--no-ao]"""
import sys, os, time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from geo import *
from props import *
HERE=os.path.dirname(os.path.abspath(__file__)); t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
W,Y0,Y1,H,RIDGE=3.6,-5.6,3.2,2.7,4.5          # half width, front, back wall, wall height, ridge
WC=(.35,2.0); WR=1.5                           # window centre (x,z), radius
U=R.uniform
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
angs=sorted([i*tau/120 for i in range(120)]+[math.atan2(z-WC[1],x-WC[0])%tau for x,z in O])
def back(u,v):
    a=angs[round((1-u)*len(angs))%len(angs)]; r=WR+(gable(a)-WR)*v; p=(WC[0]+cos(a)*r,Y1,WC[1]+sin(a)*r); return (p[0],Y1-bump(p)*min(1,v*4),p[2])
sheet('plaster',back,len(angs),12,pid=.11,tint=.5)
band('stone',WR,WR+.02,.5,(WC[0],Y1+.25,WC[1]),(H90,0,0),pid=.13)
for s in(-1,1):                                # side walls; the left one opens into the bed nook
    NY,NZ=(-1.55,1.15),(.0,1.95)
    ys=sorted(set([Y0+(Y1-Y0)*i/36 for i in range(37)]+(list(NY) if s<0 else []))); zs=sorted(set([H*i/14 for i in range(15)]+([1.95] if s<0 else [])))
    for j in range(len(zs)-1):
        for i in range(len(ys)-1):
            if s<0 and ys[i]>=NY[0]-1e-6 and ys[i+1]<=NY[1]+1e-6 and zs[j+1]<=NZ[1]+1e-6: continue
            q=[(ys[i],zs[j]),(ys[i+1],zs[j]),(ys[i+1],zs[j+1]),(ys[i],zs[j+1])]; q=q if s<0 else q[::-1]
            emit('plaster',[(s*(W-bump((s*W,a,b))*(0 if (s<0 and NY[0]-.1<a<NY[1]+.1 and b<2.1) else 1)),a,b) for a,b in q],[(0,1,2,3)],[q],True,pid=.12+s*.01,tint=.5)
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
    for yy in(-4.4,-2.9,.1,2.95):               # rafters; at -1.4 and 1.6 the iron arches do the work
        box('beam',(s*cos(slope)*SL/2,yy,RIDGE-sin(slope)*SL/2-.09),(SL,.16,.17),(0,s*slope,0),j=.008)
    box('beam',(s*1.75,(Y0+Y1)/2,RIDGE-1.75*math.tan(slope)-.27),(.17,Y1-Y0,.19),(0,s*slope,0),j=.01)
box('beam',(0,(Y0+Y1)/2,RIDGE-.14),(.24,Y1-Y0,.28),j=.01)
for yy in(-1.4,1.6): 
    box('beam',(0,yy,3.14),(3.96,.2,.24),j=.008); box('beam',(0,yy,3.83),(.17,.17,1.2),j=.008)
    for x in(-1.9,1.9,0): 
        box('metal',(x,yy,3.13),(.34,.24,.3)); [ball('brass',(x+dx,yy-.125,3.13+dz),.022,8) for dx in(-.12,.12) for dz in(-.08,.08)]
def arch(yy,s,z0):
    """an iron arch: bolted flat to the wall at height z0, it curves in under the roof to carry the end of a tie beam"""
    cx,cz,a,b,D=1.9,2.0,1.57,1.26,.27; N=26; t0=math.asin(max(0,(z0-cz)/b)); t1=math.acos(.12/a); Q=[]
    for i in range(N+1): t=t0+(t1-t0)*i/N; Q.append((V((cx+a*cos(t),yy,cz+b*sin(t))),V((b*cos(t),0,a*sin(t))).normalized()))
    if z0<cz: Q[0]=(V((cx+a,yy,z0)),V((1,0,0)))
    def strip(m,d0,d1,w,i0=0,i1=N):            # a curved bar between depths d0 and d1 below the outer edge, w wide
        C=[[p-n*d+V((0,y,0)) for d,y in((d0,-w/2),(d0,w/2),(d1,w/2),(d1,-w/2))] for p,n in Q[i0:i1+1]]; pid,tint=R.random(),R.random(); L=len(C)
        for e in range(4):
            emit(m,[c[q] for c in C for q in(e,(e+1)%4)],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(L-1)],[[(i*.08,0),(i*.08,.1),(i*.08+.08,.1),(i*.08+.08,0)] for i in range(L-1)],e%2==0,pid=pid,tint=tint)
        emit(m,C[0]+C[-1],[(3,2,1,0),(4,5,6,7)],[[(0,0),(.1,0),(.1,.1),(0,.1)]]*2,pid=pid,tint=tint)
    with at((0,0,0),(0,0,0),(s,1,1)):
        strip('metal',0,.045,.18); strip('metal',D-.045,D,.18); strip('metal2',.045,D-.045,.06,0,5); strip('metal2',.045,D-.045,.06,N-5,N)
        for i in range(8):                     # lattice between the two flanges
            j,k=5+i*2,7+i*2; (p,n),(q,m)=Q[j],Q[k]; A,E=(p-n*.04,q-m*(D-.04)) if i%2 else (p-n*(D-.04),q-m*.04); d=E-A; box('metal2',(A+E)/2,(d.length,.06,.036),(0,-math.atan2(d.z,d.x),0))
        for i in range(2,N-1,3): p,n=Q[i]; [ball('brass',p-n*d+V((0,-.09,0)),.015,8) for d in(.0225,D-.0225)]
        h=.5; box('metal',(W-.06,yy,z0+h/2),(.18,.36,h)); [ball('brass',(W-.152,yy+dy,z0+z),.021,8) for dy in(-.135,.135) for z in(.08,h-.08)]   # wall plate
        p,n=Q[2]; c=p-n*D/2; ball('glowcyan',c+V((0,-.04,0)),.042,14); band('brass',.045,.068,.05,c+V((0,-.04,0)),(H90,0,0),n=20)
        box('metal',(W-.28,yy,z0+.012),(.34,.26,.035))
        if z0<cz: prism('stone',[(W+.02,z0-.17),(W-.1,z0-.17),(W-.2,z0-.15),(W-.31,z0-.1),(W-.39,z0-.055),(W-.48,z0-.05),(W-.48,z0-.004),(W+.02,z0-.004)][::-1],.4,(0,yy,0),(H90,0,0))     # a stone corbel
for yy in(-1.4,1.6): arch(yy,1,1.98); arch(yy,-1,2.165 if yy<0 else 1.98)          # (front left stands on the nook's lintel)
for s in(-1,1):
    box('beam',(s*(W-.06),Y1-.06,H/2+.1),(.2,.2,H+.1),j=.006)
    sheet('dark',lambda u,v:(s*u*(W+.3),Y0-1+(Y1-Y0+1.2)*v,RIDGE-u*(W+.3)*math.tan(slope)+.04),1,1,smooth=False)
# ---------------------------------------------------------------- window
R.seed(21)
with at((WC[0],Y1-.08,WC[1]),(H90,0,0)):       # local: x right, y up, z toward the room
    band('metal',WR-.02,WR+.3,.16,n=96); sheet('glyph',lambda u,v:(cos((1-u)*tau)*(WR+.05+.18*v),sin((1-u)*tau)*(WR+.05+.18*v),.086),96,1,uv=lambda u,v:((1-u)*10,v)); band('brass',WR+.285,WR+.335,.2,n=96); band('metal2',WR-.07,WR,.26,n=96)
    band('metal',.93,1.02,.12,n=72); band('brass',.96,.99,.16,n=72); band('metal2',.4,.45,.1,n=48)
    for i in range(8):
        a=i*tau/8+tau/16
        with at((0,0,0),(0,0,a)):
            box('metal',(1.24,0,0),(.5,.06,.1)); 
            if i%2==0: box('metal2',(.69,0,0),(.5,.035,.07))
            ball('brass',(.975,0,.07),.05,12); ball('brass',(WR-.02,0,.1),.045,12)
            tube('metal2',[(1.04,.02,0),(1.15,.13,0),(1.32,.16,0),(1.36,.08,0),(1.28,.06,0)],.014,6); tube('metal2',[(1.04,-.02,0),(1.15,-.13,0),(1.32,-.16,0),(1.36,-.08,0),(1.28,-.06,0)],.014,6)
    for i in range(16):
        a=i*tau/16
        if i%4==0: 
            with at((cos(a)*(WR+.33),sin(a)*(WR+.33),0),(0,0,a)): prism('metal',[(-.06,-.2),(.06,-.13),(.16,0),(.06,.13),(-.06,.2)],.22); lathe('glowcyan',[(.06,0),(.05,.03),(0,.05)],(.03,0,.11),n=14); band('brass',.06,.085,.06,(.03,0,.12),n=18)
        else: cyl('brass',(cos(a)*(WR+.31),sin(a)*(WR+.31),.1),.035,.06,n=10)
    prism('crystal',[(-.12,0),(0,-.16),(.12,0),(0,.16)],.05,(0,0,.0)); band('brass',.15,.19,.07,n=28)
    for i in range(4): a=i*tau/4+tau/16; box('brass',(cos(a)*.3,sin(a)*.3,0),(.24,.03,.05),(0,0,a))
# ---------------------------------------------------------------- props
R.seed(11)
def shelf(wall,a,b,z,d=.24):
    """wall 'R','L' (along y) or 'B' (along x)"""
    if wall=='B': box('wood',((a+b)/2,Y1-d/2-.03,z),(b-a,d,.045),j=.006); br=[(a+.12,Y1),(b-.12,Y1)]
    else: s=1 if wall=='R' else -1; box('wood',(s*(W-d/2-.03),(a+b)/2,z),(d,b-a,.045),j=.006)
    for q in(a+.12,b-.12):
        P=[(0,0),(d*.85,0),(d*.5,-.05),(.06,-.17),(0,-.2)]
        if wall=='B': prism('wood2',P,.04,(q,Y1-.03,z-.02),(H90,0,-H90))
        else: prism('wood2',P[::-1] if 0 else P,.04,(s*(W-.03),q,z-.02),(H90,0,pi if s>0 else 0))
def fill(wall,a,b,z,d=.15):
    x=a+.05
    while x<b-.16:                             # each thing takes its own width, so neighbours never touch
        k=R.random(); P=(lambda q:(q,Y1-.16,z+.022)) if wall=='B' else (lambda q:((W-.16)*(1 if wall=='R' else -1),q,z+.022))
        if k<.5: m=R.choice('abcde'); s=U(.8,1.2); w=2*s*dict(a=.055,b=.075,c=.04,d=.07,e=.06)[m]; bottle(*P(x+w/2),k=m,s=s)
        elif k<.68: s=U(.45,.65); w=.32*s; pot(*P(x+w/2),s=s)
        elif k<.82: w=.18; crystal(*P(x+w/2),s=.8,m=R.choice(['crystal','crystal2']))
        elif b-x>.3: w=.26; books(x,(Y1-.17) if wall=='B' else (W-.17)*(1 if wall=='R' else -1),z+.022,.24,'x' if wall=='B' else 'y',face=-1 if wall!='L' else 1)
        else: continue
        x+=w+.018
# ---- bed nook (left)
NX=-W-1.35
for q in((NY[0],1),(NY[1],-1)): sheet('plaster',lambda u,v:(NX+(-W-NX)*u,q[0],2.0*v),8,10,uv=lambda u,v:(u*1.3,v*2),pid=U(0,1),tint=.35)
sheet('tapestry',lambda u,v:(NX+.03*sin(u*19),NY[0]+(NY[1]-NY[0])*(1-u),.5+1.5*v),40,10,pid=.71,tint=.5)
sheet('roof',lambda u,v:(NX+(-W-NX)*v,NY[0]+(NY[1]-NY[0])*u,1.95),8,6,uv=lambda u,v:(u*2.7,v*1.3),pid=.3,tint=.2)
yy=NY[0]
while yy<NY[1]-.01:                            # stone bed front
    e=min(yy+U(.3,.55),NY[1]); e=NY[1] if NY[1]-e<.15 else e; z=0
    for hh in(.2,.17): box('stone',(-W+.02,(yy+e)/2,z+hh/2),(.24,e-yy-.012,hh-.012),j=.01); z+=hh
    yy=e
box('wood',(-W+.04,(NY[0]+NY[1])/2,.4),(.28,NY[1]-NY[0]+.1,.07),j=.006)
ym=(NY[0]+NY[1])/2; ly=NY[1]-NY[0]
sheet('linen',lambda u,v:(NX+.03+(-W+.05-NX)*u,NY[0]+.03+(ly-.06)*v,.42+.17*puff(u,v)),16,24,uv=lambda u,v:(u*1.3,v*2.7),pid=.5)
def along(P,n=200):                            # a smooth path measured by length: f(0..1) -> point
    Q=smoothpath(P,16); L=[0]
    for p,q in zip(Q,Q[1:]): L.append(L[-1]+(q-p).length)
    def f(t):
        d=t*L[-1]; i=next((i for i in range(1,len(L)) if L[i]>=d),len(L)-1); return Q[i-1].lerp(Q[i],(d-L[i-1])/max(1e-9,L[i]-L[i-1]))
    return f,L[-1]
fall,BL=along([(NX+.35,0,.625),(NX+.8,0,.625),(-W-.1,0,.615),(-W+.1,0,.57),(-W+.235,0,.47),(-W+.27,0,.33),(-W+.28,0,.08)]); BW=1.2
def blanket(u,v):                              # lies on the bed and falls over the edge, to just above the floor
    p=fall(u); h=min(1,max(0,(.6-p.z)/.3)); w=sin(v*23+u*2)*.6+sin(v*41)*.4; return (p.x+.022*w*h+.012*h,-1.17+BW*v+.03*sin(u*5),p.z+.012*(w+1)*(1-h))
sheet('blanket',blanket,56,48,pid=.61,tint=.5)
for i in range(30): q=blanket(1,(i+.5)/30); tube('fringe',[V(q)+V((0,0,.005)),V(q)+V((.004,0,-.055))],.007,4,k=1)
cushion('cushA',(NX+.35,.82,.82),(.0,1.15,.1),.58); cushion('cushB',(NX+.62,.6,.78),(.35,.95,.5),.5); cushion('cushC',(NX+.85,.88,.76),(-.5,.8,1.1),.46); cushion('cushB',(NX+.3,.2,.8),(.1,1.2,-.1),.5)
# carved frame around the nook
for q,s in((NY[0],-1),(NY[1],1)):
    box('wood2',(-W+.05,q+s*.08,.98),(.24,.2,1.98),j=.008); box('metal',(-W+.07,q+s*.08,.5),(.26,.23,.1)); box('metal',(-W+.07,q+s*.08,1.55),(.26,.23,.1)); ball('glowcyan',(-W+.2,q+s*.08,1.55),.035,10)
    P=[(0,0),(.62,0),(.5,-.06),(.34,-.1),(.2,-.2),(.1,-.36),(.06,-.6),(0,-.62)]; P=[(-s*a,b) for a,b in P]; P=P if s>0 else P[::-1]
    prism('wood',P[::-1] if s<0 else P[::-1],.16,(-W+.05,q,1.95),(H90,0,H90))
box('wood2',(-W+.05,ym,2.05),(.28,ly+.42,.22),j=.008)
sheet('frieze',lambda u,v:(-W+.195,NY[0]-.15+(ly+.3)*u,1.97+.16*v),10,1,uv=lambda u,v:(u*3,v),smooth=False,tint=.5)
for i in range(3): lathe('brass',[(.0,0),(.05,.005),(.055,.02),(0,.03)],(-W+.19,ym+(i-1)*.9,2.05),(0,H90,0),n=14) if 0 else None
CX,RZ=-W-.17,1.885; PY,PZ=NY[0]+.2,1.13      # the curtain's plane and rod; where the tieback gathers it
tube('brass',[(CX,NY[0]-.02,RZ),(CX,NY[1]+.02,RZ)],.015,8,k=1)
tops=[along([(CX,NY[0]+.06+.8*u,RZ-.03),(CX,NY[0]+.07+.74*u,RZ-.3),(CX,PY-.02+.36*(u-.38),PZ+.17),(CX,PY+.17*(u-.5),PZ),(CX,PY+.26*(u-.5),PZ-.2),(CX,PY+.36*(u-.5),PZ-.62)]) for u in(i/96 for i in range(97))]
def curtain(u,v):                              # hangs from its rings, is drawn in at the tie and spreads again below; every thread keeps its length
    f,L=tops[round(u*96)]; p=f(min(1,(1-v)*1.22/L)); k=min(1,abs(p.z-PZ)/.35); return (p.x+(.032+.012*k)*sin(u*tau*7.5+.6)+.02*(1-k)*sin(u*pi),p.y,p.z)
sheet('curtain',curtain,96,36,uv=lambda u,v:(u,v),pid=.77,tint=.5)
for i in range(8): ring('brass',.026,.006,(CX,NY[0]+.06+.8*(i+.35)/7.5,RZ-.008),(H90,0,0),n=16,m=6)
ring('gold',1,.024,(CX+.005,PY,PZ),(.22,0,0),n=32,m=8,rf=lambda a:1/math.hypot(cos(a)/.078,sin(a)/.125)); ring('cloth1',1,.02,(CX+.005,PY,PZ-.042),(.22,0,0),n=32,m=8,rf=lambda a:1/math.hypot(cos(a)/.076,sin(a)/.122))
tube('gold',[(CX+.03,PY-.11,PZ-.02),(CX+.1,NY[0]+.05,PZ+.02),(CX+.12,NY[0]+.015,PZ+.05)],.014,7); lathe('brass',[(.045,0),(.04,.012),(.014,.02),(.014,.05),(.03,.06),(.02,.075),(0,.08)],(CX+.12,NY[0]-.005,PZ+.05),(-H90,0,0),n=16)   # to a knob on the post
for dy,l in((.02,.11),(.065,.15)): tube('gold',[(CX+.08,PY+dy*.6,PZ),(CX+.098,PY+dy,PZ-l)],.007,5,k=1); ball('gold',(CX+.098,PY+dy,PZ-l-.015),.022,10); lathe('fringe',[(.026,-.1),(.02,-.03),(.012,0)],(CX+.098,PY+dy,PZ-l-.025),n=10)
tube('cord',[(-W-.02,NY[0]+.1,1.85),(-W-.02,ym,1.68),(-W-.02,NY[1]-.1,1.85)],.008,5)
for i in range(9):
    t=(i+.5)/9; y=NY[0]+.1+(ly-.2)*t; z=1.85-.68*(t*(1-t)); R.choice([lambda:ball(R.choice(['glowwarm','glowpink']),(-W-.02,y,z-.07),.04,10),lambda:spike(R.choice(['crystal','crystal2']),-W-.02,y,z-.02,.022,.12,(pi,0,0))])()
# ---- stove (right): a little reactor
SX,SY=2.55,.15
box('slate',(SX,SY,.03),(1.5,1.4,.07),(0,0,.04),j=.02)
for i in range(5): a=U(0,tau)
with at((SX,SY,.06),(0,0,-2.15)):               # local +x = front
    for i in range(4):
        a=tau/8+i*tau/4; tube('iron',[(cos(a)*.36,sin(a)*.36,.3),(cos(a)*.5,sin(a)*.5,.2),(cos(a)*.46,sin(a)*.46,.07),(cos(a)*.55,sin(a)*.55,.02)],lambda t:.055-.015*t,8); ball('iron',(cos(a)*.55,sin(a)*.55,.035),.05,10)
    lathe('stove',[(0,.24),(.4,.24),(.5,.3),(.5,.36),(.46,.38),(.46,.42)],n=40); lathe('stove',[(.45,.4),(.47,.6),(.48,.85),(.45,1.06)],n=40)
    lathe('copper',[(.46,1.02),(.53,1.04),(.53,1.11),(.46,1.13)],n=40); lathe('stove',[(.45,1.1),(.46,1.3),(.4,1.55),(.36,1.6)],n=40); lathe('copper',[(.36,1.58),(.43,1.6),(.43,1.66),(.3,1.74),(.2,1.8),(.17,1.9)],n=40)
    for z,r in((.38,.49),(.78,.485)): band('copper',r-.02,r+.03,.05,(0,0,z),n=40)
    for i in range(22): a=i*tau/22; ball('brass',(cos(a)*.535,sin(a)*.535,1.075),.018,7)
    # fire door: round, like an eye
    with at((.44,0,.68),(0,H90,0)): # local z = outward
        band('copper',.17,.25,.12,n=36); band('brass',.245,.27,.08,n=36); lathe('fire',[(.17,0),(0,.0)],(0,0,.02),n=30); 
        for i in range(5): box('iron',(0,(i-2)*.065,.05),(.34*math.sqrt(max(.1,1-((i-2)*.4)**2)),.018,.02))
        for i in range(8): a=i*tau/8+.2; ball('brass',(cos(a)*.21,sin(a)*.21,.06),.018,8)
        box('iron',(0,.3,.02),(.12,.05,.05)); tube('brass',[(-.03,-.27,.03),(-.03,-.33,.08),(.03,-.33,.08),(.03,-.27,.03)],.012,6)
    # upper gauge cluster
    for a,z,r in((0,1.33,.1),(.5,1.3,.065),(-.5,1.3,.065),(.95,.7,.07),(-.95,.7,.07)):
        with at((cos(a)*(.45 if z>1 else .475),sin(a)*(.45 if z>1 else .475),z),(0,H90,a),): band('brass',r*.8,r,.08,n=24); lathe('dial' if r>.08 else 'glowcyan',[(r*.8,.02),(0,.025)],n=20); box('iron',(r*.1,-r*.2,.035),(.012,r*1.0,.008),(0,0,.5))
    for s in(-1,1): tube('copper',[(cos(s*1.5)*.46,sin(s*1.5)*.46,.5),(cos(s*1.5)*.66,sin(s*1.5)*.66,.55),(cos(s*1.5)*.68,sin(s*1.5)*.68,1.0),(cos(s*1.5)*.6,sin(s*1.5)*.6,1.35),(cos(s*1.5)*.4,sin(s*1.5)*.4,1.45)],.035,10); tube('metal2',[(cos(s*1.8)*.46,sin(s*1.8)*.46,.5),(cos(s*1.8)*.6,sin(s*1.8)*.6,.6),(cos(s*1.8)*.6,sin(s*1.8)*.6,1.25),(cos(s*1.8)*.4,sin(s*1.8)*.4,1.5)],.02,8)
PIPE=[(SX,SY,1.9),(SX,SY,2.35),(SX+.04,SY,2.55),(SX+.32,SY+.02,2.8),(SX+.36,SY+.02,3.0),(SX+.36,SY+.02,3.6)]
tube('copper',PIPE,.15,18,k=7)
for z,x in((1.98,SX),(2.3,SX)): band('brass',.145,.19,.06,(x,SY,z),n=24)
band('iron',.14,.2,.08,(SX+.36,SY+.02,3.02),n=24); band('iron',.14,.22,.08,(SX+.2,SY+.01,2.69),(0,.72,0),n=24)
with at((SX-.17,SY-.02,2.13),(0,-H90,.3)): band('brass',.08,.1,.02,n=20); [box('brass',(0,0,0),(.18,.015,.015),(0,0,i*pi/3)) for i in range(3)]; cyl('brass',(0,0,-.03),.015,.08)
# firewood + poker
for i,(dx,z) in enumerate(((0,.1),(.17,.1),(.34,.1),(.09,.24),(.26,.24),(.17,.37))):
    with at((3.0+dx-.1,1.2,z),(H90,0,0)): lathe('wood2',[(.078,-.25),(.082,.25)],n=10,wob=.1); lathe('cutwood',[(0,.251),(.08,.251)],n=10); lathe('cutwood',[(.08,-.251),(0,-.251)],n=10)
# ---- low table with a star-map projector
TX,TY=.75,-.75
with at((TX,TY,0),(0,0,-.12)):
    for i in range(4): box('wood',(0,-.36+.24*i,.44),(1.6,.232,.06),j=.007)
    box('wood2',(0,0,.375),(1.4,.8,.08)); sheet('frieze',lambda u,v:(-.7+1.4*u,-.405,.34+.07*v),1,1,uv=lambda u,v:(u*4,v),smooth=False,tint=.5)
    for a in(-1,1):
        for b in(-1,1): 
            box('wood2',(a*.66,b*.36,.2),(.12,.12,.4),taper=1.1,j=.006); box('brass',(a*.66,b*.36,.04),(.14,.14,.06))
    Z=.472
    for c,r in(((-.5,-.15),.2),((-.22,-.22),-.3),((-.35,.1),.6),((.1,-.3),.1)): box('paper',(c[0],c[1],Z+R.random()*.004),(.3,.22,.003),(0,0,r)) if 0 else sheet('map',lambda u,v:((u-.5)*.34,(v-.5)*.24,.004+.02*(abs(2*u-1)**3)*(u>.5)),8,1,m=T((c[0],c[1],Z+R.random()*.004),(0,0,r)))
    lathe('iron',[(0,0),(.17,0),(.17,.015),(0,.015)],(.52,.18,Z),n=24); kettle((.52,.18,Z+.015),1.05,.7)
    for x,y in((.25,.24),(.12,-.02),(.55,-.17),(-.62,.24)): lathe(R.choice(['enamel','potA','potB']),[(0,0),(.03,0),(.052,.035),(.056,.06),(.048,.06),(.04,.03)],(x,y,Z),n=18); lathe('tea',[(.047,.048),(0,.048)],(x,y,Z),n=14)
    # projector dish (rings float above it; they are made in the browser)
    lathe('metal',[(0,0),(.13,0),(.15,.03),(.11,.06),(.13,.09),(.16,.12),(.14,.12),(.06,.07),(0,.07)],(-.12,.12,Z),n=32); lathe('glowcyan',[(.06,.075),(0,.085)],(-.12,.12,Z),n=20); band('brass',.145,.165,.025,(-.12,.12,Z+.03),n=32)
    bottle(.7,-.28,Z,'b',.9); bottle(.6,-.33,Z,'c',.6); crystal(-.7,-.28,Z,.6,4,'crystal2'); tube('metal2',[(-.15,-.33,Z+.01),(.05,-.37,Z+.012)],.008,6,k=1)
    for i,m in enumerate(('bookB','bookD','bookA')): box(m,(-.66,.02,Z+.02+i*.042),(.2,.27,.038),(0,0,.2+i*.2)); box('paper',(-.655,.017,Z+.02+i*.042),(.205,.25,.026),(0,0,.2+i*.2))
with at((-.55,-1.5,0),(0,0,.25)):               # stool with an open book
    box('wood',(0,0,.33),(.55,.38,.05),j=.005); [box('wood2',(a*.2,b*.13,.16),(.07,.07,.32),(b*-.06,a*.06,0)) for a in(-1,1) for b in(-1,1)]; box('wood2',(0,0,.14),(.42,.04,.04))
    for s in(-1,1): sheet('map',lambda u,v:(s*u*.17,(v-.5)*.23,.385+.03*sin(u*pi)**.7) if s>0 else (-(1-u)*.17,(v-.5)*.23,.385+.03*sin((1-u)*pi)**.7),6,1,tint=.9)
    box('bookA',(0,0,.368),(.37,.25,.015))
cushion('cushA',(1.75,-1.45,.14),(0,0,.5),.75,.26); cushion('cushC',(-.2,-.35,.13),(0,0,-.3),.66,.24); cushion('cushB',(1.95,-.55,.13),(0.1,0,1.0),.55,.26)
# rugs, with fringe
rug('rugA',(.75,-1.0),2.9,3.6,-.1,.004); rug('rugB',(-1.55,-.75),1.5,2.5,.12,.012); rug('rugC',(-.9,1.35),2.0,1.35,.06,.006); rug('rugB',(1.7,-3.9),1.6,2.2,1.2,.014)
# ---- desk with terminal, under the wall left of the window
DX=-2.6
box('wood',(DX,2.8,.76),(1.75,.68,.06),j=.006); [box('wood2',(DX+a,2.82,.37),(.1,.56,.74),j=.006) for a in(-.8,.8)]; box('wood2',(DX+.55,2.82,.55),(.5,.55,.36)); 
for z in(.64,.47): box('wood',(DX+.55,2.53,z),(.42,.03,.14)); ball('brass',(DX+.55,2.505,z),.022,10)
with at((DX-.1,2.88,.79),(0,0,.14)):            # terminal: porthole screen in a shell
    lathe('enamel2',[(0,0),(.2,0),(.22,.03),(.1,.07),(.08,.12)],n=28); 
    with at((0,0,.36),(H90-.1,0,0)): lathe('enamel2',[(0,-.2),(.12,-.19),(.24,-.08),(.29,.04),(.3,.1),(.25,.12)],n=36); band('brass',.22,.26,.06,(0,0,.12),n=36); sheet('screen',lambda u,v:(cos(u*tau)*.225*v,-sin(u*tau)*.225*v,.145-.035*v*v),36,4,uv=lambda u,v:(.5+.5*v*cos(u*tau),.5-.5*v*sin(u*tau))); [cyl('metal2',(a*.3,0,.02),.05,.08,(0,H90,0),12) for a in(-1,1)]; tube('metal2',[(.1,.26,0),(.16,.42,-.02),(.14,.55,0)],.01,6); ball('glowpink',(.14,.56,0),.03,10); tube('metal2',[(-.08,.27,0),(-.1,.4,-.02)],.01,6); ball('glowcyan',(-.1,.41,0),.022,10)
    box('enamel2',(0,-.28,.025),(.46,.17,.04),(.1,0,0)); [cyl(R.choice(['enamel','glowpink','paper','gold','paper']),(-.18+.052*i,-.335+.05*j,.045+.005*j),.018,.022,n=8) for i in range(8) for j in range(3)]
bottle(DX+.45,2.95,.79,'a'); bottle(DX+.6,2.9,.79,'d'); pot(DX+.72,3.0,.79,.5); scroll((DX+.5,2.62,.822),.34,(H90,0,.95)); scroll((DX+.535,2.688,.822),.3,(H90,0,.98)); 
for i,m in enumerate(('bookC','bookE','bookA','bookB')): box(m,(DX-.68,2.8,.81+i*.045),(.22,.3,.042),(0,0,U(-.25,.25)))
lathe('wood2',[(.02,.0),(.03,.3),(.05,.42)],(DX+.15,2.1,0),n=10) if 0 else None
with at((DX+.05,2.12,0)):
    for i in range(3): a=i*tau/3+.4; tube('wood2',[(cos(a)*.22,sin(a)*.22,0),(cos(a)*.1,sin(a)*.1,.42)],.026,8,k=1)
    band('brass',.13,.16,.025,(0,0,.2),n=20); lathe('cloth1',[(0,.42),(.19,.42),(.21,.46),(.2,.5),(.1,.53),(0,.535)],n=24)
# ---- shelves
shelf('B',-3.35,-1.75,1.62); fill('B',-3.3,-1.8,1.62); shelf('B',-3.2,-1.75,2.1); fill('B',-3.2,-1.8,2.1)
for z in(.12,.52,.92,1.32): box('wood',(2.85,2.98,z),(1.3,.36,.045),j=.004)
for x in(2.2,3.5): box('wood2',(x,2.98,.72),(.06,.38,1.44),j=.005)
for z in(.12,.52,.92): books(2.28,2.97,z+.022,.5+U(0,.2),'x'); 
for z in(.12,.52,.92): [bottle(3.07+i*.145,2.93,z+.022,k=R.choice('ace'),s=U(.9,1.15)) for i in range(3)]
for i in range(7): [lambda:bottle(2.3+i*.17,2.95,1.345,k='ace'[i//3],s=1.3),lambda:pot(2.3+i*.17,2.97,1.345,.55),lambda:crystal(2.3+i*.17,2.95,1.345,1.2)][i%3]()
shelf('R',1.85,2.95,1.95); fill('R',1.9,2.9,1.95); shelf('R',-2.3,-.9,1.5); fill('R',-2.25,-.95,1.5); shelf('R',-2.3,-.9,2.0) if 0 else None; shelf('R',-1.95,-.95,.98); fill('R',-1.9,-1.0,.98)
shelf('B',2.1,3.4,2.2); fill('B',2.15,3.35,2.2)
# ---- old robot dozing by the bookcase
robot((1.95,2.35,0),-.75)
# ---- left foreground: chest, scroll pot, staff, helmet
with at((-2.75,-2.9,0),(0,0,.35)):
    box('wood',(0,0,.24),(1.0,.56,.46),j=.006); band('wood',0.02,.28,.98,(0,0,.47),(0,H90,0),pi*.5,pi*1.5,14)
    for x in(-.4,0,.4): box('metal',(x,0,.24),(.07,.59,.48)); band('metal',.27,.3,.07,(x,0,.47),(0,H90,0),pi*.5,pi*1.5,14)
    box('brass',(0,-.3,.43),(.15,.05,.17)); ball('glowcyan',(0,-.33,.43),.03,10)
if 1:
    with at((-1.95,-1.55,.02),(-.12,.06,.55)):       # space helmet, on the rug
        ball('enamel',(0,0,.2),.23,26,(1,1,.98)); lathe('visor',[(.17,0),(.14,.06),(.07,.095),(0,.105)],(0,-.135,.22),(H90,0,0),n=28); band('gold',.165,.2,.07,(0,-.14,.22),(H90,0,0),n=32); band('copper',.17,.21,.07,(0,0,.02),n=30); [cyl('metal2',(s*.235,0,.2),.07,.05,(0,H90,0),16) for s in(-1,1)]; tube('cord',[(.2,.1,.08),(.4,.16,.03),(.55,-.05,.03),(.42,-.3,.03),(.6,-.42,.03)],.02,7)
pot(-3.15,-1.95,0,1.5,'potA',[(0,0),(.1,0),(.15,.1),(.15,.2),(.1,.3),(.12,.33),(.1,.33),(.08,.29)]); 
for i in range(5): a=i*tau/5; scroll((-3.15+cos(a)*.07,-1.95+sin(a)*.07,.6),U(.5,.75),(-sin(a)*.12,cos(a)*.12,0))
tube('wood2',[(-3.2,1.84,0),(-3.34,1.88,1.0),(-3.5,1.92,1.8)],.024,8); spike('crystal',-3.5,1.92,1.78,.05,.24,(0,-.15,0)); band('brass',.03,.05,.05,(-3.495,1.92,1.77),n=14)
pot(-1.66,2.9,0,1.0,'potB'); pot(3.25,-1.35,0,1.6,'potC'); pot(2.95,-1.75,0,1.0,'potA'); pot(1.15,2.95,.3,.6,'potC')
# plants: fat alien succulents and fronds
frond(-1.66,2.9,.33,10,.5,'leafA'); frond(3.25,-1.35,.52,12,.85,'leafB'); frond(1.15,2.95,.5,8,.35,'leafB',.8); frond(-1.75,2.95,2.12,9,.35,'leafA',1.2)
for i in range(5): a=i*tau/5; tube('leafB',[(2.95,-1.75,.3),(2.95+cos(a)*.1,-1.75+sin(a)*.1,.5),(2.95+cos(a)*.2,-1.75+sin(a)*.2,.62+.1*(i%2))],lambda t:.03-.012*t,8); ball(['glowpink','shroom'][i%2],(2.95+cos(a)*.2,-1.75+sin(a)*.2,.65+.1*(i%2)),.06,12)
# ---- hanging things
lantern(-1.35,-1.35,2.5,3.2); lantern(-1.95,1.6,2.45,3.2,'glowpink',.85); lantern(1.9,1.55,2.55,3.2,'glowwarm',.8); lantern(1.05,-1.4,2.72,3.2,'glowcyan',.7); lantern(-3.0,-3.2,2.3,3.3,'glowwarm',1)
for x,y in((-2.25,-1.4),(-.75,1.55),(-2.35,1.6),(.5,-1.45),(2.25,1.6),(-.35,-1.43)):        # herb bunches
    z=3.1 if abs(x)<2 else 2.97; tube('cord',[(x,y,z),(x,y,z-.25)],.006,5,k=1); m=R.choice(['leafA','leafB','herb'])
    for i in range(13): a=U(0,tau); q=U(.05,.13); l=U(.25,.45); tube(R.choice([m,m,'herb']),[(x,y,z-.2),(x+cos(a)*q*.4,y+sin(a)*q*.4,z-.2-l*.5),(x+cos(a)*q,y+sin(a)*q,z-.2-l)],lambda t:.006+.016*sin(t*pi*.9),5,k=3); 
    for i in range(4): a=U(0,tau); ball(R.choice(['shroom','glowpink','gold']),(x+cos(a)*.1,y+sin(a)*.1,z-.6-U(0,.08)),.028,8)
    band('cloth1',.02,.032,.04,(x,y,z-.21),n=10)
cable((-1.95,-1.45,3.1),(.1,-1.45,3.2),.35); cable((-.2,-1.5,3.2),(1.95,-1.45,3.1),.25,'cable2',.02); cable((-1.95,1.5,3.1),(-.1,1.5,3.2),.22,'cable2'); cable((-1.6,-1.4,3.2),(-1.65,1.6,3.2),.3,'cable1',.018); cable((1.6,-1.4,3.2),(1.6,1.6,3.2),.35,'cable3');
tube('cable1',[(-3.03,2.82,1.15),(-3.1,2.83,1.14),(-3.16,2.9,1.06),(-3.2,3.02,1.05),(-3.21,3.08,1.14),(-3.21,3.1,1.24)],.015,8)
box('brass',(-3.21,Y1-.03,1.3),(.15,.06,.19)); cyl('iron',(-3.21,3.1,1.26),.026,.06,n=14); ball('glowcyan',(-3.21,3.135,1.35),.017,10)
banner('bannerA',2.62,1.42,3.02,.75,1.15,-.05); banner('bannerB',-2.75,1.42,3.0,.62,.95,.1); banner('bannerC',1.45,-1.52,3.1,.5,.62) if 0 else None
# wall instruments
def sun(x,z,r,wall='B',y=0):
    c,rot=((x,Y1-.08,z),(H90,0,0)) if wall=='B' else ((-W+.06,y,z),(H90,0,H90)) if wall=='L' else ((W-.06,y,z),(H90,0,-H90))
    with at(c,rot):
        band('brass',r*.82,r,.04,n=40); band('copper',r*.5,r*.58,.05,n=32); lathe('glowcyan' if r<.2 else 'dial',[(r*.3,0),(r*.2,.04),(0,.06)],n=20); band('brass',r*.28,r*.36,.07,n=24)
        for i in range(12): a=i*tau/12; box('brass',(cos(a)*r*.7,sin(a)*r*.7,0),(r*.26,.014,.02),(0,0,a)); prism('gold',[(-.03*r*4,0),(0,-.1*r),(.22*r,0),(0,.1*r)],.025,(cos(a)*r*1.06,sin(a)*r*1.06,0),(0,0,a))
sun(-2.5,2.52,.2) ; sun(0,2.42,.24,'L',-2.1) ; sun(0,1.55,.3,'L',-3.0); sun(0,2.42,.2,'R',-.6) ; sun(0,2.45,.16,'L',2.4)
# ---- more of everything: pennants, vines, pipes, hanging gardens, charts
pennants((-3.3,-.6,2.85),(0,.1,4.0),.3,13); pennants((3.3,-.9,2.85),(0,.1,4.0),.3,13); pennants((-1.9,1.48,3.12),(1.9,1.48,3.12),.17,17); pennants((-3.4,2.9,2.75),(-1.2,3.0,3.45),.12,9); pennants((3.4,2.9,2.75),(1.2,3.0,3.45),.12,9)
vine([(-2.1,-1.53,3.04),(-1.6,-1.53,3.28),(-.9,-1.53,3.04),(-.2,-1.54,3.28),(.7,-1.53,3.06),(1.5,-1.54,3.28),(2.1,-1.53,3.04)],80); vine([(0,-1.5,3.4),(.1,-1.5,3.8),(-.1,-1.48,4.2)],18)
vine([(3.35,3.05,2.6),(2.2,3.05,3.1),(1.2,3.05,3.62),(.35,3.02,3.72),(-.6,3.05,3.55),(-1.5,3.05,3.1),(-1.75,3.05,2.6)],80,'leafA'); vine([(-3.4,1.2,2.2),(-3.4,.4,2.3),(-3.4,-.5,2.22),(-3.42,-1.2,2.22)],34); vine([(3.4,1.7,2.62),(3.4,.7,2.7),(3.42,-.5,2.62),(3.4,-1.8,2.7),(3.42,-3,2.6)],60)
for x,y,z,k in((-.55,.2,2.75,0),(2.15,-1.9,2.55,1),(-2.75,-.2,2.42,2),(.95,.5,3.0,1)):     # hanging gardens
    tube('cord',[(x,y,z+.3),(x,y,4.3)],.007,4,k=1); lathe(['glassB','potC','glassC'][k],[(0,-.14),(.09,-.12),(.15,-.03),(.15,.04),(.12,.09),(.1,.09)],(x,y,z),n=20); band('brass',.14,.165,.025,(x,y,z+.02),n=20)
    for i in range(3): a=i*tau/3; tube('cord',[(x+cos(a)*.15,y+sin(a)*.15,z+.02),(x,y,z+.3)],.005,4,k=1)
    frond(x,y,z+.06,8,.34,'leafB' if k else 'leafA',1.2)
    for i in range(4): a=i*1.6+.3; vine([(x+cos(a)*.12,y+sin(a)*.12,z+.08),(x+cos(a)*.2,y+sin(a)*.2,z-.05),(x+cos(a)*.19,y+sin(a)*.19,z-U(.25,.5))],9,r=.007)
# pipes on the right wall: up from the floor, along, and out through the roof, one inside the other at each bend
PX=W-.22
for i,(m,r) in enumerate((('copper',.045),('metal2',.032),('brass',.025))):
    z=1.25-.13*i; y0,y1=-.78+.13*i,1.0+.13*i; tube(m,elbows([(PX,y0,.02),(PX,y0,z),(PX,y1,z),(PX,y1,2.86)],[.36-.13*i,.1+.13*i]),r,12,k=1)
    for zz in(.035,2.72): band('iron',r*.9,r+.022,.05,(PX,(y0 if zz<1 else y1),zz),n=18)
    for y in(.72,.1,-.36): band('iron',r*.9,r+.014,.05,(PX,y,z),(H90,0,0),n=16)
for y in(.72,.1,-.36): box('iron',(W-.08,y,1.12),(.2,.05,.4)); [ball('brass',(W-.185,y,z),.013,8) for z in(1.185,1.055)]
for y,z,r in((.42,1.25,.1),(-.13,1.12,.075)):
    with at((PX-.1,y,z),(0,-H90,0)): ring('cloth1',r*.9,.012,n=24,m=8); [box('cloth1',(0,0,0),(r*1.7,.015,.015),(0,0,i*pi/3)) for i in range(3)]; cyl('iron',(0,0,-.04),.015,.1); ball('brass',(0,0,.005),.02,8)
for y,z,w,h,rz in((.25,2.0,.5,.36,.04),(.7,1.78,.34,.46,-.06),(-.45,1.75,.36,.27,.05)):                     # pinned star charts
    sheet('map',lambda u,v:(W-.075-.03*abs(2*u-1)**3*(v<.5),y+(u-.5)*-w+(v-.5)*rz*w,z+(v-.5)*h+(u-.5)*rz*h),8,2); ball('cloth1',(W-.09,y,z+h*.46),.016,8)
lantern(-.45,-1.3,2.86,3.2,'glowpink',.6); lantern(2.35,-1.4,2.6,2.96,'glowwarm',.75); lantern(.0,.9,3.1,4.3,'glowwarm',1.1)
for i in range(9): x=-.5+i*.2; l=.12+.1*(i%3); tube('cord',[(x,3.02,3.62),(x,3.02,3.6-l)],.004,4,k=1) if 0 else None
pot(-3.2,2.15,0,1.0,'potC'); frond(-3.2,2.15,.33,9,.55,'leafB'); scroll((-.75,-.95,.05),.4,(H90,0,.8)); scroll((1.9,.9,.05),.36,(H90,0,-.5))
for m,x,y,rz in(('bookA',-.6,.35,.3),('bookC',-.63,.33,.7),('bookE',-.6,.36,.1)): box(m,(x,y,.05+.05*('ACE'.index(m[-1]))),(.3,.22,.045),(0,0,rz)); box('paper',(x+.004,y-.004,.05+.05*('ACE'.index(m[-1]))),(.303,.205,.03),(0,0,rz))
# ---- cat tree by the window, with its tenant
R.seed(5)
def rope(x,y,z0,z1,r=.05):                     # a post wound with rope
    n=round((z1-z0)/.034); P=[(r,z0)]
    for i in range(n): a=z0+(z1-z0)*i/n; h=(z1-z0)/n; P+=[(r+.011,a+h*.3),(r+.011,a+h*.7),(r,a+h)]
    lathe('rope',P,(x,y,0),n=18,sharp=50)
def perch(x,y,z,r,m):                          # a round board with a padded rim
    lathe('wood',[(0,z-.04),(r,z-.04),(r,z),(0,z)],(x,y,0),n=32); lathe(m,[(r*.86,z),(r*.8,z+.012),(0,z+.012)],(x,y,0),n=28); ring(m,r*.93,.032,(x,y,z+.012),n=32,m=8)
def cat(c,rz,s=1):                             # sitting, facing -y
    k=dict(pid=.37,tint=.5)
    with at(c,(0,0,rz),s):
        ball('cat',(0,.055,.1),.112,22,(1,1.08,.95),**k); limb('cat',(0,.04,.1),(0,-.025,.29),.098,.062,20,**k); ball('cat2',(0,-.052,.2),.052,16,(.95,.7,1.5),pid=.6,tint=.5)
        for a in(-1,1): limb('cat',(a*.034,-.045,.18),(a*.036,-.085,.015),.026,.02,12,**k); ball('cat2',(a*.037,-.1,.016),.024,12,(1,1.35,.75)); ball('cat',(a*.088,.02,.06),.062,16,(.7,1.15,1.05),pid=.39,tint=.5); ball('cat2',(a*.094,-.052,.017),.025,12,(1,1.4,.7))
        tube('cat',[(.03,.15,.05),(.13,.17,.03),(.2,.1,.03),(.235,.0,-.04),(.23,-.04,-.16),(.2,-.06,-.25),(.225,-.07,-.31)],lambda t:.026-.006*t,10,pid=.41,tint=.5); ball('cat2',(.228,-.071,-.315),.026,12)
        with at((0,-.05,.335),(.06,0,.22)):
            ball('cat',(0,0,0),.08,24,(1.12,.95,.9),**k); ball('cat2',(0,-.062,-.022),.036,14,(1.25,.75,.8),pid=.6,tint=.5); ball('shroom',(0,-.092,-.008),.009,8)
            for a in(-1,1):
                emit('cat',[(a*.022,-.012,.062),(a*.084,-.004,.034),(a*.05,.03,.05),(a*.068,-.006,.128)],[(0,1,3),(1,2,3),(2,0,3),(0,2,1)] if a>0 else [(1,0,3),(2,1,3),(0,2,3),(0,1,2)],[[(0,0),(1,0),(0,1)]]*4,pid=.43,tint=.5)
                ball('glowcyan',(a*.034,-.068,.016),.0165,12,(1,.55,1.15)); ball('dark',(a*.033,-.0775,.016),.0065,8,(.6,.5,1.9))
            for i in(-1,0,1): box('cat2',(i*.02,-.045,.062),(.009,.05,.012),(.75,0,0))
with at((-1.12,2.52,0),(0,0,.12)):
    lathe('wood2',[(0,0),(.33,0),(.33,.05),(0,.05)],n=36); lathe('flagD',[(.29,.05),(.28,.064),(0,.064)],n=32); rope(-.14,.05,.05,1.2); rope(.14,.02,.05,.5)
    perch(-.27,-.05,.36,.135,'flagE')
    lathe('wood',[(0,.5),(.24,.5),(.24,.54),(0,.54)],(.13,0,0),n=32); lathe('potB',[(.185,.54),(.2,.6),(.2,.76),(.185,.8)],(.13,0,0),n=32); lathe('cloth1',[(.235,.785),(.23,.81),(.12,.91),(.035,1.0),(0,1.0)],(.13,0,0),n=32,sharp=50); ball('gold',(.13,0,1.02),.03,12)
    with at((.13,-.19,.665),(H90,0,0)): band('brass',.082,.108,.06,n=28); lathe('dark',[(.085,.012),(0,.012)],n=24)
    perch(-.14,.05,1.24,.2,'flagB'); tube('cord',[(.31,-.1,.5),(.315,-.1,.33)],.006,5,k=1); ball('shroom',(.315,-.1,.3),.036,14)
    cat((-.14,.05,1.252),.12,1.2)
# ---------------------------------------------------------------- outside: alien forest
R.seed(7)
outside(WC)
out=[k for k in B if k.startswith('o_')]+[k for k in B if k.startswith('glow')]+['fire','screen','dial']
objs=build(skip_ao=out,ao='--no-ao' not in sys.argv)
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/cabin.blend')
bpy.ops.export_scene.gltf(filepath=HERE+'/../site/assets/cabin.glb',export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_yup=True,export_animations=False)
print('OBJS',len(objs),'TRIS',sum(len(p.vertices)-2 for o in objs for p in o.data.polygons),'SEC',round(time.time()-t0))
