"""Builds the cabin and writes site/assets/cabin.glb.  Run: .venv-blender/bin/python scene/build.py [--no-ao]"""
import sys, os, time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from geo import *
HERE=os.path.dirname(os.path.abspath(__file__)); t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
W,Y0,Y1,H,RIDGE=3.6,-5.6,3.2,2.7,4.5          # half width, front, back wall, wall height, ridge
WC=(.35,2.0); WR=1.5                           # window centre (x,z), radius
U=R.uniform; H90=pi/2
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
    for yy in(-4.4,-2.9,-1.4,.1,1.6,2.95):     # rafters
        box('beam',(s*cos(slope)*SL/2,yy,RIDGE-sin(slope)*SL/2-.09),(SL,.16,.17),(0,s*slope,0),j=.008)
    box('beam',(s*1.75,(Y0+Y1)/2,RIDGE-1.75*math.tan(slope)-.27),(.17,Y1-Y0,.19),(0,s*slope,0),j=.01)
box('beam',(0,(Y0+Y1)/2,RIDGE-.14),(.24,Y1-Y0,.28),j=.01)
for yy in(-1.4,1.6): 
    box('beam',(0,yy,3.28),(4.75,.2,.24),j=.012); box('beam',(0,yy,3.9),(.17,.17,1.1),j=.008)
    for x in(-1.9,1.9,0): 
        box('metal',(x,yy,3.28),(.34,.23,.27)); [ball('brass',(x+dx,yy-.12,3.28+dz),.022,8) for dx in(-.12,.12) for dz in(-.08,.08)]
# bio-mechanical ribs
def rib(yy,s):
    c=(s*(W-1.5),yy,1.8); lo=.42 if s<0 else .05; a=(lo,H90+.06) if s>0 else (H90-.06,pi-lo); rot=(H90,0,0)
    band('metal',1.27,1.37,.2,c,rot,*a,24); band('metal',1.06,1.11,.15,c,rot,*a,24)
    for i in range(9):
        t=a[0]+(a[1]-a[0])*(i+.3)/8.6; box('metal2',(c[0]+cos(t)*1.19,yy,c[2]+sin(t)*1.19),(.18,.09,.03),(0,-t+(.5 if i%2 else -.5),0)); ball('brass',(c[0]+cos(t)*1.32,yy-.11,c[2]+sin(t)*1.32),.024,8)
    t=lo if s>0 else pi-lo; x,z=c[0]+cos(t)*1.22,c[2]+sin(t)*1.22
    box('metal',(x+s*.08,yy,z),(.42,.3,.16)); ball('glowcyan',(x,yy-.16,z),.05,12); band('brass',.055,.08,.05,(x,yy-.16,z),rot,n=18)
for yy in(-1.4,1.6): rib(yy,-1); rib(yy,1)
for s in(-1,1):
    box('beam',(s*(W-.06),Y1-.06,H/2+.1),(.2,.2,H+.1),j=.006)
    sheet('dark',lambda u,v:(s*u*(W+.3),Y0-1+(Y1-Y0+1.2)*v,RIDGE-u*(W+.3)*math.tan(slope)+.04),1,1,smooth=False)
# ---------------------------------------------------------------- window
with at((WC[0],Y1-.08,WC[1]),(H90,0,0)):       # local: x right, y up, z toward the room
    band('metal',WR-.02,WR+.3,.16,n=96); band('glyph',WR+.05,WR+.23,.2,n=96,uvn=10); band('brass',WR+.285,WR+.335,.2,n=96); band('metal2',WR-.07,WR,.26,n=96)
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
def bottle(x,y,z,k=None,s=1.0):
    k=k or R.choice('abcde'); m=R.choice(['glassA','glassB','glassC','glassD'])
    P={'a':[(0,0),(.05,0),(.055,.02),(.055,.11),(.02,.15),(.018,.2),(.026,.205),(.026,.22),(0,.22)],'b':[(0,0),(.035,0),(.075,.04),(.07,.09),(.02,.13),(.017,.2),(.027,.21),(0,.215)],
       'c':[(0,0),(.04,0),(.04,.15),(.03,.17),(.03,.19),(0,.19)],'d':[(0,0),(.07,0),(.02,.12),(.02,.17),(.03,.18),(0,.18)],'e':[(0,0),(.045,.0),(.06,.03),(.06,.1),(.045,.13),(.05,.14),(0,.14)]}[k]
    lathe(m,P,(x,y,z),n=16,s=s); h=P[-1][1]*s; r=P[-3][0]*s*.85; cyl(R.choice(['cork','brass','cork']),(x,y,z+h+.012*s),r,.04*s,n=10)
def pot(x,y,z,s=1.0,m=None,kind=None):
    P=R.choice([[(0,0),(.08,0),(.15,.1),(.16,.18),(.1,.28),(.07,.31),(.1,.35),(.085,.35),(.06,.31)],[(0,0),(.1,0),(.13,.06),(.15,.2),(.12,.24),(.14,.27),(.12,.27),(.1,.23)],[(0,0),(.06,0),(.11,.12),(.1,.22),(.045,.3),(.04,.38),(.065,.41),(.05,.41),(.03,.37)]]) if kind is None else kind
    lathe(m or R.choice(['potA','potB','potC']),P,(x,y,z),n=24,s=s)
def books(x0,y,z,w,axis='x',dep=.17,face=-1):
    x=x0
    while x<x0+w-.03:
        t=U(.025,.055); h=U(.18,.27); m=R.choice(['bookA','bookB','bookC','bookD','bookE']); lean=U(-.03,.03) if R.random()<.8 else .22
        c=(x+t/2,y,z+h/2) if axis=='x' else (y,x+t/2,z+h/2); s=(t,dep,h) if axis=='x' else (dep,t,h); r=(0,lean,0) if axis=='x' else (lean,0,0)
        box(m,c,s,r); 
        for dz in(-.32,.3):
            if axis=='x': box('brass',(c[0]-sin(lean)*0+lean*h*dz,y+face*dep/2,z+h/2+h*dz),(t+.004,.008,.012),r)
            else: box('brass',(y+face*dep/2,c[1]-lean*h*dz,z+h/2+h*dz),(.008,t+.004,.012),r)
        x+=t+.004+(abs(lean)*h*.6 if abs(lean)>.1 else 0)
def crystal(x,y,z,s=1,n=5,m='crystal'):
    for i in range(n):
        a=U(0,tau); l=U(.1,.26)*s*(1.3 if i==0 else .8); r=l*U(.16,.24); t=0 if i==0 else U(.25,.6)
        lathe(m,[(0,0),(r*.8,0),(r,l*.7),(0,l)],(x+cos(a)*.05*s*(i>0),y+sin(a)*.05*s*(i>0),z-.01),(sin(a)*-t,cos(a)*t,a),n=6,sharp=0,smooth=False) if 0 else spike(m,x+cos(a)*.05*s*(i>0),y+sin(a)*.05*s*(i>0),z-.01,r,l,(-sin(a)*t,cos(a)*t,0))
def spike(m,x,y,z,r,l,rot):
    n=6; vs=[(cos(i*tau/n)*r*q,sin(i*tau/n)*r*q,h) for q,h in((.75,0),(1,l*.68)) for i in range(n)]+[(r*.2,0,l)]
    fs=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[(i+n,(i+1)%n+n,2*n) for i in range(n)]; p=R.random()
    for f in fs: emit(m,[vs[q] for q in f],[tuple(range(len(f)))],[[(vs[q][0],vs[q][2]) for q in f]],m=T((x,y,z),rot),tint=U(0,1))
def scroll(c,l,rot,m='paper'): cyl(m,c,.028,l,rot,10); cyl('cloth1',c,.031,.03,rot,10)
def shelf(wall,a,b,z,d=.24):
    """wall 'R','L' (along y) or 'B' (along x)"""
    if wall=='B': box('wood',((a+b)/2,Y1-d/2-.03,z),(b-a,d,.045),j=.006); br=[(a+.12,Y1),(b-.12,Y1)]
    else: s=1 if wall=='R' else -1; box('wood',(s*(W-d/2-.03),(a+b)/2,z),(d,b-a,.045),j=.006)
    for q in(a+.12,b-.12):
        P=[(0,0),(d*.85,0),(d*.5,-.05),(.06,-.17),(0,-.2)]
        if wall=='B': prism('wood2',P,.04,(q,Y1-.03,z-.02),(H90,0,-H90))
        else: prism('wood2',P[::-1] if 0 else P,.04,(s*(W-.03),q,z-.02),(H90,0,pi if s>0 else 0))
def fill(wall,a,b,z,d=.15):
    x=a+.08
    while x<b-.06:
        k=R.random(); w=.14
        P=(lambda q:(q,Y1-.16,z+.022)) if wall=='B' else (lambda q:((W-.16)*(1 if wall=='R' else -1),q,z+.022))
        if k<.5: bottle(*P(x+.03),s=U(.8,1.25))
        elif k<.68: s=U(.45,.65); pot(*P(x+.06),s=s); w=.2
        elif k<.82: crystal(*P(x+.05),s=.8,m=R.choice(['crystal','crystal2'])); w=.2
        elif b-x>.3: 
            w=.26; books(x,(Y1-.17) if wall=='B' else (W-.17)*(1 if wall=='R' else -1),z+.022,.24,'x' if wall=='B' else 'y',face=-1 if wall!='L' else 1)
        x+=w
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
def puff(u,v,w=8): return (max(0,1-abs(2*u-1)**w)*max(0,1-abs(2*v-1)**w))**.35
sheet('linen',lambda u,v:(NX+.03+(-W+.05-NX)*u,NY[0]+.03+(ly-.06)*v,.42+.17*puff(u,v)),16,24,uv=lambda u,v:(u*1.3,v*2.7),pid=.5)
def blanket(u,v):                              # lies on the bed and falls over the edge
    L=1.95*u; yv=-1.2+1.25*v+.08*sin(u*5); top=1.02; x=NX+.35; w=.02*sin(v*23+u*3)+.015*sin(v*41)
    if L<top: return (x+L,yv,.615+abs(w)*.9+.01*sin(u*30))
    d=L-top; q=min(1,d/.1); return (x+top+.3*sin(q*H90)+.02+w*min(1,d*3),yv+.02*sin(d*9),.615-.1*(1-cos(q*H90))-max(0,d-.1))
sheet('blanket',blanket,48,40,pid=.61,tint=.5)
def cushion(m,c,rot,s=.5,h=.2):
    for g in(1,-1): sheet(m,lambda u,v:((u-.5)*s*(1-.12*(1-abs(2*v-1))*abs(2*u-1)**2*0),((v-.5)*s),g*h*.5*puff(u,v,3)),12,12,m=T(c,rot),pid=.2+(g+1)*.0+c[1]*.1%.7,tint=.5) if g>0 else sheet(m,lambda u,v:((.5-u)*s,(v-.5)*s,-h*.5*puff(u,v,3)),12,12,m=T(c,rot),pid=.2+c[1]*.1%.7,tint=.5)
    for a in(-1,1):
        for b in(-1,1): tube('gold',[T(c,rot)@V((a*s*.5,b*s*.5,0)),T(c,rot)@V((a*s*.57,b*s*.57,-.02))],.014,5,k=1)
cushion('cushA',(NX+.35,.82,.82),(.0,1.15,.1),.58); cushion('cushB',(NX+.62,.6,.78),(.35,.95,.5),.5); cushion('cushC',(NX+.85,.88,.76),(-.5,.8,1.1),.46); cushion('cushB',(NX+.3,.2,.8),(.1,1.2,-.1),.5)
# carved frame around the nook
for q,s in((NY[0],-1),(NY[1],1)):
    box('wood2',(-W+.05,q+s*.08,.98),(.24,.2,1.98),j=.008); box('metal',(-W+.07,q+s*.08,.5),(.26,.23,.1)); box('metal',(-W+.07,q+s*.08,1.55),(.26,.23,.1)); ball('glowcyan',(-W+.2,q+s*.08,1.55),.035,10)
    P=[(0,0),(.62,0),(.5,-.06),(.34,-.1),(.2,-.2),(.1,-.36),(.06,-.6),(0,-.62)]; P=[(-s*a,b) for a,b in P]; P=P if s>0 else P[::-1]
    prism('wood',P[::-1] if s<0 else P[::-1],.16,(-W+.05,q,1.95),(H90,0,H90))
box('wood2',(-W+.05,ym,2.05),(.28,ly+.42,.22),j=.008)
sheet('frieze',lambda u,v:(-W+.195,NY[0]-.15+(ly+.3)*u,1.97+.16*v),10,1,uv=lambda u,v:(u*3,v),smooth=False,tint=.5)
for i in range(3): lathe('brass',[(.0,0),(.05,.005),(.055,.02),(0,.03)],(-W+.19,ym+(i-1)*.9,2.05),(0,H90,0),n=14) if 0 else None
def curtain(u,v):                              # gathered to one side
    g=1-.62*(1-v)**1.2*(1 if v<.95 else 1); w=.05*sin(u*34)*(1-.2*v); return (-W-.08+w,NY[0]+.03+(1.25*g)*u*(.55+.45*v**2 if v>.35 else .61+.2*(.35-v)),.62+1.33*v)
sheet('curtain',curtain,90,20,pid=.77,tint=.5); 0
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
# kettle on the stove
def kettle(c,s=1,rz=0,m='brass'):
    with at(c,(0,0,rz),s):
        lathe(m,[(0,0),(.11,0),(.145,.04),(.14,.1),(.08,.16),(.07,.165),(.075,.18),(.03,.2),(0,.2)],n=28); ball('cork',(0,0,.215),.022,10)
        tube(m,[(.12,0,.07),(.2,0,.1),(.22,0,.17),(.26,0,.19)],lambda t:.028-.014*t,9); tube('wood2',[(-.09,0,.15),(-.08,0,.28),(0,0,.32),(.08,0,.28),(.09,0,.15)],.012,7)
kettle((SX-.28,SY-.18,1.68),.85,2.6,'enamel')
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
def rug(m,c,w,l,rz,z):
    with at((c[0],c[1],z),(0,0,rz)):
        f=lambda u,v:((u-.5)*w+.015*sin(v*9),(v-.5)*l,.012+.006*sin(u*7+v*11)); sheet(m,f,24,32,pid=U(0,1),tint=.5)
        for e in(-1,1):
            for i in range(int(w/.05)): x=-w/2+.02+i*.05; tube('fringe',[(x,e*l/2,.01),(x+U(-.012,.012),e*(l/2+.1),.006)],.008,4,k=1)
rug('rugA',(.75,-1.0),2.9,3.6,-.1,.004); rug('rugB',(-1.55,-.75),1.5,2.5,.12,.012); rug('rugC',(-.9,1.35),2.0,1.35,.06,.006); rug('rugB',(1.7,-3.9),1.6,2.2,1.2,.014)
# ---- desk with terminal, under the wall left of the window
DX=-2.6
box('wood',(DX,2.8,.76),(1.75,.68,.06),j=.006); [box('wood2',(DX+a,2.82,.37),(.1,.56,.74),j=.006) for a in(-.8,.8)]; box('wood2',(DX+.55,2.82,.55),(.5,.55,.36)); 
for z in(.64,.47): box('wood',(DX+.55,2.53,z),(.42,.03,.14)); ball('brass',(DX+.55,2.505,z),.022,10)
with at((DX-.1,2.88,.79),(0,0,.14)):            # terminal: porthole screen in a shell
    lathe('enamel2',[(0,0),(.2,0),(.22,.03),(.1,.07),(.08,.12)],n=28); 
    with at((0,0,.36),(H90-.1,0,0)): lathe('enamel2',[(0,-.2),(.12,-.19),(.24,-.08),(.29,.04),(.3,.1),(.25,.12)],n=36); band('brass',.22,.26,.06,(0,0,.12),n=36); sheet('screen',lambda u,v:(cos(u*tau)*.225*v,-sin(u*tau)*.225*v,.145-.035*v*v),36,4,uv=lambda u,v:(.5+.5*v*cos(u*tau),.5-.5*v*sin(u*tau))); [cyl('metal2',(a*.3,0,.02),.05,.08,(0,H90,0),12) for a in(-1,1)]; tube('metal2',[(.1,.26,0),(.16,.42,-.02),(.14,.55,0)],.01,6); ball('glowpink',(.14,.56,0),.03,10); tube('metal2',[(-.08,.27,0),(-.1,.4,-.02)],.01,6); ball('glowcyan',(-.1,.41,0),.022,10)
    box('enamel2',(0,-.28,.025),(.46,.17,.04),(.1,0,0)); [cyl(R.choice(['enamel','glowpink','paper','gold','paper']),(-.18+.052*i,-.335+.05*j,.045+.005*j),.018,.022,n=8) for i in range(8) for j in range(3)]
bottle(DX+.45,2.95,.79,'a'); bottle(DX+.6,2.9,.79,'d'); pot(DX+.72,3.0,.79,.5); scroll((DX+.5,2.65,.82),.34,(H90,0,1.2)); scroll((DX+.45,2.7,.82),.3,(H90,0,.9)); 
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
for z in(.12,.52,.92): [bottle(3.1+i*.13,2.93,z+.022,s=U(.9,1.2)) for i in range(3)]
for i in range(7): [lambda:bottle(2.3+i*.17,2.95,1.345,s=1.3),lambda:pot(2.3+i*.17,2.97,1.345,.55),lambda:crystal(2.3+i*.17,2.95,1.345,1.2)][i%3]()
shelf('R',1.35,2.7,1.95); fill('R',1.4,2.65,1.95); shelf('R',-2.3,-.9,1.5); fill('R',-2.25,-.95,1.5); shelf('R',-2.3,-.9,2.0) if 0 else None; shelf('R',-1.95,-.95,.98); fill('R',-1.9,-1.0,.98)
shelf('B',2.1,3.4,2.2); fill('B',2.15,3.35,2.2)
# ---- old robot dozing by the bookcase
with at((1.95,2.35,0),(0,0,-.75)):              # faces -y
    with at((0,0,.2),(-.12,0,0)):
        lathe('enamel2',[(0,0),(.15,0),(.2,.08),(.23,.3),(.2,.42),(.1,.48),(.07,.5)],n=28); band('copper',.205,.235,.04,(0,0,.14),n=28); lathe('glowpink',[(.06,0),(0,.02)],(0,-.222,.31),(H90,0,0),n=16); band('brass',.055,.075,.04,(0,-.215,.31),(H90,0,0),n=18)
        with at((.02,-.03,.52),(.42,.1,.2)):
            lathe('enamel',[(0,0),(.1,.0),(.15,.06),(.165,.16),(.14,.26),(.07,.32),(0,.335)],n=28); band('copper',.155,.18,.035,(0,0,.1),n=28)
            for s in(-1,1): lathe('dial',[(.042,0),(0,.015)],(s*.065,-.148,.18),(H90,0,s*.35),n=16); band('brass',.04,.055,.04,(s*.065,-.145,.18),(H90,0,s*.35),n=16); cyl('metal2',(s*.175,0,.15),.045,.05,(0,H90,0),14); 
            tube('metal2',[(.06,0,.31),(.1,0,.42),(.2,.02,.46)],.009,6); ball('glowwarm',(.21,.02,.46),.028,10)
    for s in(-1,1):
        ball('copper',(s*.26,-.02,.55),.075,14); tube('metal2',[(s*.28,-.03,.53),(s*.4,-.08,.36),(s*.36,-.28,.2)],.035,9); ball('copper',(s*.4,-.09,.36),.05,12); tube('enamel',[(s*.39,-.12,.33),(s*.34,-.32,.17)],lambda t:.05+.015*t,10,k=1)
        tube('metal2',[(s*.12,-.08,.2),(s*.17,-.35,.36),(s*.2,-.62,.08)],.04,9); ball('copper',(s*.17,-.36,.35),.06,12); tube('enamel',[(s*.175,-.4,.31),(s*.2,-.6,.1)],lambda t:.055+.02*t,10,k=1); ball('enamel2',(s*.2,-.68,.06),.1,14,(.8,1.35,.6))
# ---- left foreground: chest, scroll pot, staff, helmet
with at((-2.75,-2.9,0),(0,0,.35)):
    box('wood',(0,0,.24),(1.0,.56,.46),j=.006); band('wood',0.02,.28,.98,(0,0,.47),(0,H90,0),pi*.5,pi*1.5,14)
    for x in(-.4,0,.4): box('metal',(x,0,.24),(.07,.59,.48)); band('metal',.27,.3,.07,(x,0,.47),(0,H90,0),pi*.5,pi*1.5,14)
    box('brass',(0,-.3,.43),(.15,.05,.17)); ball('glowcyan',(0,-.33,.43),.03,10)
if 1:
    with at((-1.95,-1.55,.02),(-.12,.06,.55)):       # space helmet, on the rug
        ball('enamel',(0,0,.2),.23,26,(1,1,.98)); lathe('visor',[(.17,0),(.14,.06),(.07,.095),(0,.105)],(0,-.135,.22),(H90,0,0),n=28); band('gold',.165,.2,.07,(0,-.14,.22),(H90,0,0),n=32); band('copper',.17,.21,.07,(0,0,.02),n=30); [cyl('metal2',(s*.235,0,.2),.07,.05,(0,H90,0),16) for s in(-1,1)]; tube('cord',[(.2,.1,.08),(.4,.16,.03),(.55,-.05,.03),(.42,-.3,.03),(.6,-.42,.03)],.02,7)
pot(-3.15,-1.95,0,1.5,'potA',[(0,0),(.1,0),(.15,.1),(.15,.2),(.1,.3),(.12,.33),(.1,.33),(.08,.29)]); 
for i in range(5): scroll((-3.15+U(-.06,.06),-1.95+U(-.06,.06),.6),U(.5,.75),(U(-.2,.2),U(-.2,.2),0))
tube('wood2',[(-3.3,1.5,0),(-3.38,1.52,1.0),(-3.48,1.53,1.95)],.024,8); spike('crystal',-3.48,1.53,1.93,.05,.24,(0,0,0)); band('brass',.03,.05,.05,(-3.47,1.53,1.92),n=14)
pot(-1.45,2.75,0,1.35,'potB'); pot(3.25,-1.35,0,1.6,'potC'); pot(2.95,-1.75,0,1.0,'potA'); pot(1.15,2.95,.3,.6,'potC')
# plants: fat alien succulents and fronds
def frond(x,y,z,n,l,m='leafA',sp=.6):
    for i in range(n):
        a=i*2.399+U(-.2,.2); ll=l*U(.7,1.1); s=sp*U(.6,1.2); tip=V((cos(a)*ll*s,sin(a)*ll*s,ll*U(.5,.9)))
        def f(u,v): t=v; w=.11*l*sin(min(1,t*1.02)**.7*pi)*(u-.5)*2; c=V((tip.x*t,tip.y*t,tip.z*(1.6*t-.75*t*t))); return c+V((-sin(a)*w,cos(a)*w,.35*abs(w)))
        sheet(m,f,2,7,uv=lambda u,v:(u,v),m=T((x,y,z)))
frond(-1.45,2.75,.46,11,.75,'leafA'); frond(3.25,-1.35,.52,12,.85,'leafB'); frond(1.15,2.95,.5,8,.35,'leafB',.8); frond(-1.75,2.95,2.12,9,.35,'leafA',1.2)
for i in range(5): a=i*tau/5; tube('leafB',[(2.95,-1.75,.3),(2.95+cos(a)*.1,-1.75+sin(a)*.1,.5),(2.95+cos(a)*.2,-1.75+sin(a)*.2,.62+.1*(i%2))],lambda t:.03-.012*t,8); ball(['glowpink','shroom'][i%2],(2.95+cos(a)*.2,-1.75+sin(a)*.2,.65+.1*(i%2)),.06,12)
# ---- hanging things
def lantern(x,y,z,top,m='glowwarm',s=1):
    tube('iron',[(x,y,z+.3*s),(x,y,top)],.008,5,k=1)
    with at((x,y,z),(0,0,U(0,1)),s):
        lathe('brass',[(0,-.2),(.03,-.17),(.1,-.12),(.12,-.1)],n=12); lathe(m,[(.1,-.1),(.135,0),(.1,.1)],n=12); lathe('brass',[(.13,.1),(.09,.16),(.04,.22),(.03,.28),(0,.3)],n=12); band('brass',.1,.14,.03,(0,0,.1),n=12); band('brass',.1,.14,.03,(0,0,-.1),n=12)
        for i in range(6): a=i*tau/6; tube('brass',[(cos(a)*.11,sin(a)*.11,-.1),(cos(a)*.148,sin(a)*.148,0),(cos(a)*.11,sin(a)*.11,.1)],.009,5)
        tube('gold',[(0,0,-.2),(0,0,-.34)],.016,6,k=1)
lantern(-1.35,-1.35,2.5,3.2); lantern(-1.95,1.6,2.45,3.2,'glowpink',.85); lantern(1.9,1.55,2.55,3.2,'glowwarm',.8); lantern(1.05,-1.4,2.72,3.2,'glowcyan',.7); lantern(-3.0,-3.2,2.3,3.3,'glowwarm',1)
for x,y in((-2.25,-1.42),(-.75,1.55),(-2.35,1.5),(.5,-1.45),(2.2,1.5),(-.35,-1.43)):        # herb bunches
    z=3.15; tube('cord',[(x,y,z),(x,y,z-.25)],.006,5,k=1); m=R.choice(['leafA','leafB','herb'])
    for i in range(13): a=U(0,tau); q=U(.05,.13); l=U(.25,.45); tube(R.choice([m,m,'herb']),[(x,y,z-.2),(x+cos(a)*q*.4,y+sin(a)*q*.4,z-.2-l*.5),(x+cos(a)*q,y+sin(a)*q,z-.2-l)],lambda t:.006+.016*sin(t*pi*.9),5,k=3); 
    for i in range(4): a=U(0,tau); ball(R.choice(['shroom','glowpink','gold']),(x+cos(a)*.1,y+sin(a)*.1,z-.6-U(0,.08)),.028,8)
    band('cloth1',.02,.032,.04,(x,y,z-.21),n=10)
def cable(a,b,sag,m='cable1',r=.014): a,b=V(a),V(b); tube(m,[a,a.lerp(b,.25)-V((0,0,sag*.75)),a.lerp(b,.5)-V((0,0,sag)),a.lerp(b,.75)-V((0,0,sag*.75)),b],r,6)
cable((-2.2,-1.45,3.2),(.1,-1.45,3.2),.35); cable((-.2,-1.5,3.2),(2.2,-1.45,3.2),.25,'cable2',.02); cable((-2.2,1.5,3.2),(-.1,1.5,3.2),.22,'cable2'); cable((-1.7,-1.4,3.4),(-1.9,1.6,3.4),.3,'cable1',.018); cable((1.9,-1.4,3.4),(1.8,1.6,3.4),.35,'cable3'); cable((-3.4,1.7,2.1),(-2.85,3.08,1.0),.12,'cable1',.016); cable((3.45,1.85,2.1),(2.9,.4,1.5),.2,'cable2',.02)
def banner(m,x,y,z,w,h,rz=0):
    with at((x,y,z),(0,0,rz)): tube('wood2',[(-w*.6,0,.01),(w*.6,0,.01)],.016,7,k=1); [ball('brass',(s*w*.6,0,.01),.028,9) for s in(-1,1)]; sheet(m,lambda u,v:((u-.5)*w,.02*sin(u*8+v*4)-.03,-(1-v)*h),16,16,tint=.5); [tube('fringe',[((i+.5)/14*w-w/2,-.03,-h),((i+.5)/14*w-w/2,-.03,-h-.09)],.007,4,k=1) for i in range(14)]
banner('bannerA',2.62,1.42,3.02,.75,1.15,-.05); banner('bannerB',-2.75,1.42,3.0,.62,.95,.1); banner('bannerC',1.45,-1.52,3.1,.5,.62) if 0 else None
# wall instruments
def sun(x,z,r,wall='B',y=0):
    c,rot=((x,Y1-.08,z),(H90,0,0)) if wall=='B' else ((-W+.06,y,z),(H90,0,H90)) if wall=='L' else ((W-.06,y,z),(H90,0,-H90))
    with at(c,rot):
        band('brass',r*.82,r,.04,n=40); band('copper',r*.5,r*.58,.05,n=32); lathe('glowcyan' if r<.2 else 'dial',[(r*.3,0),(r*.2,.04),(0,.06)],n=20); band('brass',r*.28,r*.36,.07,n=24)
        for i in range(12): a=i*tau/12; box('brass',(cos(a)*r*.7,sin(a)*r*.7,0),(r*.26,.014,.02),(0,0,a)); prism('gold',[(-.03*r*4,0),(0,-.1*r),(.22*r,0),(0,.1*r)],.025,(cos(a)*r*1.06,sin(a)*r*1.06,0),(0,0,a))
sun(-2.5,2.52,.2) ; sun(0,2.42,.24,'L',-2.1) ; sun(0,1.55,.3,'L',-3.0); sun(0,2.42,.2,'R',-.6) ; sun(0,2.45,.16,'L',2.4)
# ---- more of everything: pennants, vines, pipes, hanging gardens, charts
def pennants(a,b,sag,n,m=('cloth1','flagB','flagC','flagD','flagE')):
    a,b=V(a),V(b); f=lambda t:a.lerp(b,t)-V((0,0,sag*4*t*(1-t))); tube('cord',[f(i/8) for i in range(9)],.007,5,k=3); d=(b-a).normalized()
    for i in range(n):
        p=f((i+.5)/n); w=.075; emit(m[i%len(m)],[p-d*w,p+d*w,p+V((U(-.02,.02),U(-.03,.03),-.2))],[(0,1,2)],[[(0,0),(1,0),(.5,1)]]); ball('gold',p+V((0,0,-.21)),.014,7)
pennants((-3.3,-.6,2.85),(0,.1,4.0),.3,13); pennants((3.3,-.9,2.85),(0,.1,4.0),.3,13); pennants((-1.9,1.48,3.12),(1.9,1.48,3.12),.17,17); pennants((-3.4,2.9,2.75),(-1.2,3.0,3.45),.12,9); pennants((3.4,2.9,2.75),(1.2,3.0,3.45),.12,9)
def vine(P,n,m='leafA',r=.013):
    Q=smoothpath(P,8); tube('leafB',Q,r,5,k=1)
    for i in range(n):
        q=Q[int(i/n*(len(Q)-1))]; a=U(0,tau); l=U(.08,.15); d=V((cos(a)*.7,sin(a)*.7,U(-1,-.1))).normalized(); sd=d.cross(V((0,0,1))).normalized()
        sheet(R.choice([m,m,'leafB']),lambda u,v:q+d*l*v+sd*(u-.5)*l*.75*sin(v**.75*pi),2,4)
    for i in range(n//7): ball(R.choice(['shroom','glowpink','gold']),Q[R.randrange(len(Q))]+V((U(-.04,.04),U(-.04,.04),-.05)),.026,8)
vine([(-2.3,-1.5,3.2),(-1.7,-1.55,3.42),(-.9,-1.5,3.2),(-.2,-1.54,3.42),(.7,-1.5,3.22),(1.5,-1.54,3.42),(2.3,-1.5,3.2)],80); vine([(0,-1.5,3.4),(.1,-1.5,3.8),(-.1,-1.48,4.2)],18)
vine([(3.35,3.05,2.6),(2.2,3.05,3.1),(1.2,3.05,3.62),(.35,3.02,3.72),(-.6,3.05,3.55),(-1.5,3.05,3.1),(-1.75,3.05,2.6)],80,'leafA'); vine([(-3.4,1.2,2.2),(-3.4,.4,2.3),(-3.4,-.5,2.22),(-3.4,-1.7,2.3)],40); vine([(3.4,1.7,2.62),(3.4,.7,2.7),(3.42,-.5,2.62),(3.4,-1.8,2.7),(3.42,-3,2.6)],60)
for x,y,z,k in((-.55,.2,2.75,0),(2.15,-1.9,2.55,1),(-2.75,-.2,2.42,2),(.95,.5,3.0,1)):     # hanging gardens
    tube('cord',[(x,y,z+.3),(x,y,4.3)],.007,4,k=1); lathe(['glassB','potC','glassC'][k],[(0,-.14),(.09,-.12),(.15,-.03),(.15,.04),(.12,.09),(.1,.09)],(x,y,z),n=20); band('brass',.14,.165,.025,(x,y,z+.02),n=20)
    for i in range(3): a=i*tau/3; tube('cord',[(x+cos(a)*.15,y+sin(a)*.15,z+.02),(x,y,z+.3)],.005,4,k=1)
    frond(x,y,z+.06,8,.34,'leafB' if k else 'leafA',1.2)
    for i in range(4): a=i*1.6+.3; vine([(x+cos(a)*.12,y+sin(a)*.12,z+.08),(x+cos(a)*.2,y+sin(a)*.2,z-.05),(x+cos(a)*.19,y+sin(a)*.19,z-U(.25,.5))],9,r=.007)
# pipes and valves up the right wall, feeding the stove
for i,(m,r) in enumerate((('copper',.045),('metal2',.032),('brass',.025))):
    z=1.25-.13*i; x=W-.1; tube(m,[(x,1.28,z+1.3-.1*i),(x,1.25,z+.4),(x,1.1,z),(x,.4,z),(x,-.5,z),(x,-.72,z-.2),(x,-.75,.1)],r,10)
    for y in(.8,0,-.4): band('iron',r*.9,r*1.5,.05,(x,y,z),(H90,0,0),n=14)
for y,z,r in((.62,1.25,.11),(-.2,1.12,.08)):
    with at((W-.17,y,z),(0,-H90,0)): band('cloth1',r*.8,r,.025,n=20); [box('cloth1',(0,0,0),(r*1.7,.015,.015),(0,0,i*pi/3)) for i in range(3)]; cyl('iron',(0,0,-.03),.015,.08)
for y,z,w,h,rz in((.25,2.0,.5,.36,.04),(.95,1.75,.34,.46,-.06),(-.45,1.75,.36,.27,.05)):                     # pinned star charts
    sheet('map',lambda u,v:(W-.075-.03*abs(2*u-1)**3*(v<.5),y+(u-.5)*-w+(v-.5)*rz*w,z+(v-.5)*h+(u-.5)*rz*h),8,2); ball('cloth1',(W-.09,y,z+h*.46),.016,8)
lantern(-.45,-1.3,2.86,3.2,'glowpink',.6); lantern(2.35,-1.35,2.62,3.2,'glowwarm',.75); lantern(.0,.9,3.1,4.3,'glowwarm',1.1)
for i in range(9): x=-.5+i*.2; l=.12+.1*(i%3); tube('cord',[(x,3.02,3.62),(x,3.02,3.6-l)],.004,4,k=1) if 0 else None
pot(-3.2,2.15,0,1.0,'potC'); frond(-3.2,2.15,.33,9,.55,'leafB'); scroll((-.75,-.95,.05),.4,(H90,0,.8)); scroll((1.9,.9,.05),.36,(H90,0,-.5))
for m,x,y,rz in(('bookA',-.6,.35,.3),('bookC',-.63,.33,.7),('bookE',-.6,.36,.1)): box(m,(x,y,.05+.05*('ACE'.index(m[-1]))),(.3,.22,.045),(0,0,rz)); box('paper',(x+.004,y-.004,.05+.05*('ACE'.index(m[-1]))),(.303,.205,.03),(0,0,rz))
# ---------------------------------------------------------------- outside: alien forest
def ground(u,v): x=(u-.5)*44; y=3.6+v*38; d=abs(x-WC[0]-1.2*sin(y*.35)); return (x,y,-.35+.5*noise.noise(V((x*.25,y*.25,3)))*min(1,y/8)+min(2.6,max(0,d-1.1)*.22)+.1*noise.noise(V((x*1.2,y*1.2,0))))
sheet('o_ground',ground,90,70,uv=lambda u,v:(u*44,v*38),pid=.4)
def gz(x,y): return ground(x/44+.5,(y-3.6)/38)[2]
def tree(x,y,h,r,m='o_trunk'):
    z=gz(x,y)-.1; b=U(-.1,.1)*h; P=[(x,y,z),(x+b*.5,y,z+h*.25),(x+b*1.4+U(-.3,.3),y+U(-.3,.3),z+h*.55),(x+b,y,z+h)]
    tube(m,P,lambda t:r*(1+1.1*math.exp(-t*14))*(1-.55*t),12)
    for i in range(5): a=i*tau/5+U(0,1); l=r*U(3,5); q=lambda d:(x+cos(a)*d,y+sin(a)*d); tube(m,[(*q(r*.5),z+r*1.7),(*q(r*1.6),z+r*.7),(*q(l),gz(*q(l))-.05)],lambda t:r*(.42-.3*t),7)
    for i in range(R.randint(2,4)):
        t=U(.5,.95); a=U(0,tau); L=h*U(.2,.4); o=V((x+b*(1.1 if t<.8 else 1),y,z+h*t)); e=o+V((cos(a)*L,sin(a)*L,L*U(.2,.7))); tube(m,[o,o.lerp(e,.5)+V((0,0,-L*.1)),e],lambda t:r*(.4-.28*t),7)
        for q in range(3): ball(R.choice(['o_leafA','o_leafB','o_leafA']),e+V((U(-.6,.6),U(-.6,.6),U(-.1,.5))),U(.55,1.0)*h*.14,16,(1.25,1.25,.75),lump=.45,freq=2.6)
    for q in range(5): ball(R.choice(['o_leafA','o_leafB','o_leafC']),(x+b+U(-1,1),y+U(-.8,.8),z+h+U(-.4,.6)),U(.6,1.1)*h*.16,18,(1.3,1.3,.75),lump=.45,freq=2.6)
    for i in range(R.randint(1,4)): a=U(-2.6,-.5); t=U(.12,.45); rr=r*(1.1-.55*t); lathe('o_shroom',[(0,-.05),(.2,-.02),(.24,0),(.16,.07),(0,.1)],(x+b*.6*t*2+cos(a)*rr,y+sin(a)*rr,z+h*t),n=16,s=U(.7,1.6)*min(1.6,h/5))
for x,y,h,r in((-1.6,5.4,5.5,.34),(2.6,5.8,6,.42),(-3.4,7.5,6,.4),(4.6,8.5,7,.5),(-3.3,10.5,7,.42),(4.0,11.5,7.5,.45),(-5.5,11,8,.5),(6.8,13,8,.55),(-5.2,15,8.5,.5),(6.2,17,9,.55),(-7,18,9,.6),(8,20,9,.6),(-8.4,25,10,.6),(9.6,25,10,.6),(-10,24,10,.6),(11,27,11,.6),(-2.6,22,6.5,.3),(4.9,23,7,.34),(-4.3,27,8,.4),(7.4,29,9,.4),(.2,31,6,.3),(3.4,32,7.5,.34)): tree(x,y,h,r,'o_trunk')
def shroom(x,y,h,m='o_shroom'):
    z=gz(x,y)-.05; tube('o_stem',[(x,y,z),(x+h*.05,y,z+h*.5),(x,y,z+h)],lambda t:h*(.1-.035*t),10); lathe(m,[(0,-.06),(.25,-.1),(.5,-.16),(.52,-.12),(.42,.06),(.22,.18),(0,.22)],(x,y,z+h),n=24,s=h*U(.8,1.1),rot=(U(-.1,.1),U(-.1,.1),0))
for x,y,h in((.9,5.2,.55),(1.25,5.0,.36),(-.75,5.6,.7),(-1.0,5.3,.4),(1.7,7.5,1.5),(-.9,8.6,1.1),(2.2,9,.9),(-2.5,12,2.4),(4.5,13,2.8),(-.6,13.5,1.0),(-4.5,9,1.6),(1.6,15,1.6)): shroom(x,y,h,R.choice(['o_shroom','o_shroom2']))
for i in range(70):
    y=4.3+U(0,1)**1.6*16; x=WC[0]+R.choice((-1,1))*U(.8,1.5+y*.32); m=R.choice(['o_leafA','o_leafB','o_fern']); n=6; l=U(.35,.8)
    with at((0,0,0)): frond(x,y,gz(x,y)-.02,n,l,m,.8)
for i in range(60): y=4.2+U(0,14); x=WC[0]+1.2*sin(y*.35)+R.choice((-1,1))*U(.7,1.6); ball('o_rock',(x,y,gz(x,y)),U(.07,.22),10,(1.2,1,.7),lump=.4)
for i in range(16): y=4.4+i*1.0; x=WC[0]+1.2*sin(y*.35)+U(-.12,.12); lathe('o_rock',[(0,.0),(.42,.0),(.4,.07),(0,.08)],(x,y,gz(x,y)-.0),(0,0,U(0,3)),n=9,s=(U(.8,1.2),U(.5,.7),1),wob=.3)
# an ancient gate at the end of the path, still lit
with at((1.9,20.5,gz(1.9,20.5)+1.3),(H90,0,0),.62):
    band('o_gate',2.3,3.0,.7,n=40); band('o_gate',2.05,2.2,.5,n=40); band('o_glow',2.2,2.3,.4,n=40); [lathe('o_portal' if q%2 else 'o_portal2',[(2.06-.45*q,q*.02),(0,q*.02)],n=40) for q in range(4)]
    for i in range(10): a=i*tau/10; box('o_gate',(cos(a)*3.0,sin(a)*3.0,0),(.5,.7,.9),(0,0,a)); ball('o_glow',(cos(a)*2.65,sin(a)*2.65,.36),.14,10)
ball('o_planet',(-2,95,15.5),8.5,48); band('o_ring',11,15,.1,(-2,95,15.5),(1.3,.35,0),n=80); ball('o_moon',(13,95,19),2.2,28)
out=[k for k in B if k.startswith('o_')]+[k for k in B if k.startswith('glow')]+['fire','screen','dial']
objs=build(skip_ao=out,ao='--no-ao' not in sys.argv)
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/cabin.blend')
bpy.ops.export_scene.gltf(filepath=HERE+'/../site/assets/cabin.glb',export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_yup=True,export_animations=False)
print('OBJS',len(objs),'TRIS',sum(len(p.vertices)-2 for o in objs for p in o.data.polygons),'SEC',round(time.time()-t0))
