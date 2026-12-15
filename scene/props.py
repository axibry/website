"""Things both rooms share: small props, plants, textiles, the robot and the forest outside."""
from geo import *
U=R.uniform; H90=pi/2
def disc_face(m,r,z=0,n=24,**k):
    """flat circular face in local xy plane at z, facing +z, with planar 0..1 UVs for dials & gauges"""
    sheet(m,lambda u,v:(cos(u*tau)*r*v,-sin(u*tau)*r*v,z),n,2,uv=lambda u,v:(.5+.5*v*cos(u*tau),.5-.5*v*sin(u*tau)),**k)
def bottle(x,y,z,k=None,s=1.0,rz=0):
    k=k or R.choice('abcde'); m=R.choice(['glassA','glassB','glassC','glassD'])
    P={'a':[(0,0),(.05,0),(.055,.02),(.055,.11),(.02,.15),(.018,.2),(.026,.205),(.026,.22),(0,.22)],'b':[(0,0),(.035,0),(.075,.04),(.07,.09),(.02,.13),(.017,.2),(.027,.21),(0,.215)],
       'c':[(0,0),(.04,0),(.04,.15),(.03,.17),(.03,.19),(0,.19)],'d':[(0,0),(.07,0),(.02,.12),(.02,.17),(.03,.18),(0,.18)],'e':[(0,0),(.045,.0),(.06,.03),(.06,.1),(.045,.13),(.05,.14),(0,.14)]}[k]
    lathe(m,P,(x,y,z),n=16,s=s); h=P[-1][1]*s; r=P[-3][0]*s*.85; cyl(R.choice(['cork','brass','cork']),(x,y,z+h+.012*s),r,.04*s,n=10)
    L={'a':(.032,.098,.0578,.0578),'b':(.042,.088,.0776,.0728),'c':(.038,.118,.0425,.0425),'e':(.036,.094,.0626,.0626)}.get(k)
    if L:
        z0,z1,r0,r1=L; a0=-H90+rz-1.05
        sheet('label',lambda u,v:(x+cos(a0+2.1*u)*(r0+(r1-r0)*v)*s,y+sin(a0+2.1*u)*(r0+(r1-r0)*v)*s,z+(z0+(z1-z0)*v)*s),8,1,pid=.47+(x*.3+y*.2)%.4,tint=.5)
    else:
        band('brass',.021*s,.027*s,.016*s,(x,y,z+.125*s),n=14)
def pot(x,y,z,s=1.0,m=None,kind=None):
    P=R.choice([[(0,0),(.08,0),(.15,.1),(.16,.18),(.1,.28),(.07,.31),(.1,.35),(.085,.35),(.06,.31)],[(0,0),(.1,0),(.13,.06),(.15,.2),(.12,.24),(.14,.27),(.12,.27),(.1,.23)],[(0,0),(.06,0),(.11,.12),(.1,.22),(.045,.3),(.04,.38),(.065,.41),(.05,.41),(.03,.37)]]) if kind is None else kind
    lathe(m or R.choice(['potA','potB','potC']),P,(x,y,z),n=24,s=s)
def books(x0,y,z,w,axis='x',dep=.17,face=-1):
    x=x0; up=False
    while x<x0+w-.03:
        t=U(.025,.055); h=U(.18,.27); m=R.choice(['bookA','bookB','bookC','bookD','bookE']); f=0
        if up and R.random()<.25: h=min(h,up-.005); f=U(.14,.24)
        wide=h*sin(f)+t*cos(f)
        if x+wide>x0+w+.02: break
        q=lambda a,b:(x+h*sin(f)+a*cos(f)-b*sin(f),b*cos(f)+a*sin(f))      # (along the spine's width, up the spine) -> (shelf, height)
        P=(lambda a,b,o:(q(a,b)[0],y+o,z+q(a,b)[1])) if axis=='x' else (lambda a,b,o:(y+o,q(a,b)[0],z+q(a,b)[1])); r=(0,-f,0) if axis=='x' else (f,0,0)
        box(m,P(t/2,h/2,0),(t,dep,h) if axis=='x' else (dep,t,h),r)
        box('paper',P(t/2,h-.004,-face*.005),(t*.72,dep-.018,.012) if axis=='x' else (dep-.018,t*.72,.012),r)
        for k in((.16,.5,.82) if h>.22 else (.18,.8)): box('brass',P(t/2,h*k,face*dep/2),(t+.004,.008,.012) if axis=='x' else (.008,t+.004,.012),r)
        x+=wide+.004; up=0 if f else h
def crystal(x,y,z,s=1,n=5,m='crystal'):
    for i in range(n):
        a=U(0,tau); l=U(.1,.26)*s*(1.3 if i==0 else .8); r=l*U(.16,.24); t=0 if i==0 else U(.25,.6)
        lathe(m,[(0,0),(r*.8,0),(r,l*.7),(0,l)],(x+cos(a)*.05*s*(i>0),y+sin(a)*.05*s*(i>0),z-.01),(sin(a)*-t,cos(a)*t,a),n=6,sharp=0,smooth=False) if 0 else spike(m,x+cos(a)*.05*s*(i>0),y+sin(a)*.05*s*(i>0),z-.01,r,l,(-sin(a)*t,cos(a)*t,0))
def spike(m,x,y,z,r,l,rot):
    n=6; vs=[(cos(i*tau/n)*r*q,sin(i*tau/n)*r*q,h) for q,h in((.75,0),(1,l*.68)) for i in range(n)]+[(r*.2,0,l)]
    fs=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[(i+n,(i+1)%n+n,2*n) for i in range(n)]; p=R.random()
    for f in fs: emit(m,[vs[q] for q in f],[tuple(range(len(f)))],[[(vs[q][0],vs[q][2]) for q in f]],m=T((x,y,z),rot),tint=U(0,1))
def scroll(c,l,rot,m='paper'):
    cyl(m,c,.028,l,rot,10); cyl('cloth1',c,.031,.03,rot,10)
    # rolled layers at each end, and the rod with its knobs, set aside from R so nothing built after a scroll moves
    p=(c[0]*.37+c[1]*.71+c[2]*.13)%.5; t=(c[0]*.53+c[1]*.29)%1
    with aside(), at(c,rot):
        for s in(-1,1):
            cyl(m,(0,0,s*(l/2+.003)),.02,.006,n=10,pid=p+.31,tint=t)
            cyl('wood2',(0,0,s*(l/2+.017)),.008,.026,n=8,pid=p+.37,tint=t)
            lathe('wood2',[(0,-.012),(.011,-.009),(.013,0),(.011,.009),(0,.012)],(0,0,s*(l/2+.036)),n=8,pid=p+.43,tint=t)
def puff(u,v,w=8): return (max(0,1-abs(2*u-1)**w)*max(0,1-abs(2*v-1)**w))**.35
def cushion(m,c,rot,s=.5,h=.2,tassels=True):
    sx,sy=s if isinstance(s,(tuple,list)) else (s,s)
    X=T(c,rot); pid=.2+(c[1]*.13+c[0]*.07)%.7
    for g in(1,-1): sheet(m,lambda u,v:((u-.5)*sx,(v-.5)*sy,g*h*.5*puff(u,v,3)) if g>0 else ((.5-u)*sx,(v-.5)*sy,-h*.5*puff(u,v,3)),12,12,m=X,pid=pid,tint=.5)
    if tassels:
        R3=X.to_3x3()
        for a in(-1,1):
            for b in(-1,1):
                p0=X@V((a*sx*.49,b*sy*.49,0)); d=(R3@V((a,b,0))).normalized()
                p1=p0+V((d.x*.026,d.y*.026,min(d.z*.01,-.016))); p2=p1+V((d.x*.01,d.y*.01,-.032))
                p1.z=max(.014,p1.z); p2.z=max(.014,p2.z)
                tube('gold',[p0,p1,p2],lambda t:.008+.007*t,6,k=3)
def kettle(c,s=1,rz=0,m='brass'):
    with at(c,(0,0,rz),s):
        lathe(m,[(0,0),(.11,0),(.145,.04),(.14,.1),(.08,.16),(.07,.165),(.075,.18),(.03,.2),(0,.2)],n=28); ball('cork',(0,0,.215),.022,10)
        tube(m,[(.12,0,.07),(.2,0,.1),(.22,0,.17),(.26,0,.19)],lambda t:.028-.014*t,9); tube('wood2',[(-.09,0,.15),(-.08,0,.28),(0,0,.32),(.08,0,.28),(.09,0,.15)],.012,7)
def rug(m,c,w,l,rz,z):
    with at((c[0],c[1],z),(0,0,rz)):
        f=lambda u,v:((u-.5)*w+.015*sin(v*9),(v-.5)*l,.012+.006*sin(u*7+v*11)); sheet(m,f,24,32,pid=U(0,1),tint=.5)
        for e in(-1,1):
            for i in range(int(w/.05)): x=-w/2+.02+i*.05; tube('fringe',[(x,e*l/2,.01),(x+U(-.012,.012),e*(l/2+.1),.006)],.008,4,k=1)
def frond(x,y,z,n,l,m='leafA',sp=.6):
    for i in range(n):
        a=i*2.399+U(-.2,.2); ll=l*U(.7,1.1); s=sp*U(.6,1.2); tip=V((cos(a)*ll*s,sin(a)*ll*s,ll*U(.5,.9)))
        def f(u,v): t=v; w=.11*l*sin(min(1,t*1.02)**.7*pi)*(u-.5)*2; c=V((tip.x*t,tip.y*t,tip.z*(1.6*t-.75*t*t))); return c+V((-sin(a)*w,cos(a)*w,.35*abs(w)))
        sheet(m,f,2,7,uv=lambda u,v:(u,v),m=T((x,y,z)))
def lantern(x,y,z,top,m='glowwarm',s=1):
    tube('iron',[(x,y,z+.3*s),(x,y,top)],.008,5,k=1)
    with at((x,y,z),(0,0,U(0,1)),s):
        lathe('brass',[(0,-.2),(.03,-.17),(.1,-.12),(.12,-.1)],n=12); lathe(m,[(.1,-.1),(.135,0),(.1,.1)],n=12); lathe('brass',[(.13,.1),(.09,.16),(.04,.22),(.03,.28),(0,.3)],n=12); band('brass',.1,.14,.03,(0,0,.1),n=12); band('brass',.1,.14,.03,(0,0,-.1),n=12)
        for i in range(6): a=i*tau/6; tube('brass',[(cos(a)*.11,sin(a)*.11,-.1),(cos(a)*.148,sin(a)*.148,0),(cos(a)*.11,sin(a)*.11,.1)],.009,5)
        tube('gold',[(0,0,-.2),(0,0,-.34)],.016,6,k=1)
def cable(a,b,sag,m='cable1',r=.014): a,b=V(a),V(b); tube(m,[a,a.lerp(b,.25)-V((0,0,sag*.75)),a.lerp(b,.5)-V((0,0,sag)),a.lerp(b,.75)-V((0,0,sag*.75)),b],r,6)
def banner(m,x,y,z,w,h,rz=0,tail=0):
    """a cloth sewn round a pole, pole centre at x,y,z. tail: depth of a swallowtail cut, else it ends in a fringe"""
    with at((x,y,z),(0,0,rz)):
        tube('wood2',[(-w*.62,0,0),(w*.62,0,0)],.016,9,k=1); [ball('brass',(s*w*.63,0,0),.028,10) for s in(-1,1)]
        k=lambda u:1-tail*(1-abs(2*u-1)); f=lambda u,v:((u-.5)*w,-.02-.016*sin(u*9+v*3)*(1-v)-.01*(1-v),-(1-v)*h*k(u))
        sheet(m,f,28,18,uv=lambda u,v:(u,1-(1-v)*k(u)),tint=.5); lathe('cloth1' if not tail else 'flagB',[(.024,-w/2),(.024,w/2)],(0,0,0),(0,H90,0),n=12)
        if not tail: [tube('fringe',[V(f((i+.5)/16,0)),V(f((i+.5)/16,0))+V((0,0,-.09))],.007,4,k=1) for i in range(16)]
        else: [(tube('gold',[V(f(u,0)),V(f(u,0))+V((0,0,-.05))],.006,5,k=1),lathe('fringe',[(.026,-.15),(.02,-.07),(.01,-.05)],f(u,0),n=10)) for u in(0,1)]
def pennants(a,b,sag,n,m=('cloth1','flagB','flagC','flagD','flagE')):
    a,b=V(a),V(b); f=lambda t:a.lerp(b,t)-V((0,0,sag*4*t*(1-t))); tube('cord',[f(i/8) for i in range(9)],.007,5,k=3); d=(b-a).normalized()
    for i in range(n):
        p=f((i+.5)/n); w=.075; tip=p+V((U(-.02,.02),U(-.03,.03),-.2)); emit(m[i%len(m)],[p-d*w,p+d*w,tip],[(0,1,2)],[[(0,0),(1,0),(.5,1)]]); ball('gold',tip+V((0,0,-.008)),.014,7)
def vine(P,n,m='leafA',r=.013):
    Q=smoothpath(P,8); tube('leafB',Q,r,5,k=1)
    for i in range(n):
        q=Q[int(i/n*(len(Q)-1))]; a=U(0,tau); l=U(.08,.15); d=V((cos(a)*.7,sin(a)*.7,U(-1,-.1))).normalized(); sd=d.cross(V((0,0,1))).normalized()
        sheet(R.choice([m,m,'leafB']),lambda u,v:q+d*l*v+sd*(u-.5)*l*.75*sin(v**.75*pi),2,4)
    for i in range(n//7):
        q=Q[R.randrange(len(Q))]; bp=q+V((U(-.03,.03),U(-.03,.03),-.045))
        tube('leafB',[q,bp],.005,4,k=1); ball(R.choice(['shroom','glowpink','gold']),bp,.026,8)
def robot(c,rz):
  """sits against the wall, legs out, hands on its knees. Faces -y"""
  with at(c,(0,0,rz)):
    with at((0,0,.15),(-.1,0,0)):                  # body, leaning back a little
        lathe('botBody',[(0,0),(.13,0),(.19,.05),(.225,.2),(.225,.33),(.19,.43),(.1,.49),(0,.5)],n=32,sharp=50,uvn=1); ring('copper',.208,.016,(0,0,.1),n=32,m=8); lathe('copper',[(.1,.485),(.1,.515),(.075,.525),(0,.525)],n=24)
        for z in(.54,.565,.59): ring('metal2',.055,.016,(0,-.004,z),n=20,m=8)          # neck
        with at((0,-.215,.27),(H90+.05,0,0)): lathe('brass',[(.078,-.02),(.078,.02),(.056,.026)],n=24); lathe('glowpink',[(.056,.02),(.03,.034),(0,.038)],n=20)
        with at((0,-.01,.595),(.3,.05,.16)):       # head: a dome on a jaw
            lathe('enamel',[(0,0),(.1,0),(.135,.03),(.142,.07)],n=32,sharp=60); ring('copper',.146,.012,(0,0,.08),n=32,m=8); lathe('enamel',[(.15,.085),(.16,.15),(.145,.23),(.095,.29),(.04,.315),(0,.32)],n=32,sharp=60)
            for i in range(10): a=i*tau/10; ball('brass',(cos(a)*.152,sin(a)*.152,.08),.009,6)
            ball('glowcyan',(.11,-.10,.22),.015,10)
            for s in(-1,1):
                with at((s*.066,-.142,.165),(H90,0,s*.42)): lathe('brass',[(.054,-.03),(.054,.026),(.041,.03),(.041,.02)],n=24); lathe('glowwarm',[(.041,.022),(.02,.03),(0,.032)],n=20)
                with at((s*.155,0,.165),(0,s*H90,0)): lathe('metal2',[(.05,-.03),(.05,.02),(.035,.035),(0,.035)],n=20)
            for i in(-1,0,1): box('iron',(i*.032,-.136+.004*abs(i),.045),(.012,.016,.03),(0,0,i*.24))
            tube('metal2',[(.05,.02,.3),(.07,.03,.38),(.15,.03,.43)],.008,7); ball('glowpink',(.16,.03,.432),.026,12)
    for s in(-1,1):
        j=lambda x,y,z:V((s*x,y,z)); sh,el,wr=j(.255,.0,.5),j(.4,-.1,.33),j(.25,-.33,.425); hip,kn,an=j(.115,-.1,.17),j(.2,-.41,.335),j(.23,-.69,.11)
        ball('copper',sh,.066,16); limb('metal2',sh,el,.034,.034); ball('copper',el,.046,14); limb('enamel',el.lerp(wr,.1),wr.lerp(el,.04),.044,.056)
        ball('copper',hip,.062,14); limb('metal2',hip,kn,.042,.042); ball('copper',kn,.06,16); limb('enamel',kn.lerp(an,.12),an.lerp(kn,.06),.05,.066)
        ball('copper',an,.046,14)
        with at(an+V((0,-.035,0)),(-.2,0,s*.18)): lathe('enamel2',[(0,-.085),(.074,-.085),(.08,-.06),(.07,-.01),(.045,.03),(0,.045)],n=24,s=(1,1.5,1),sharp=60)
        hd=j(.213,-.39,.425); ball('enamel',hd,.04,12,(1,1.15,.65))
        for i in(-1,0,1): tube('metal2',[hd+V((i*.022,-.03,.002)),hd+V((i*.027,-.066,-.018)),hd+V((i*.028,-.078,-.062))],.0115,7,k=4)
def outside(WC):
    global ground,gz,tree,shroom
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
    ball('o_planet',(14.5,95,15.0),5.2,48); band('o_ring',6.9,9.0,.22,(14.5,95,15.0),(.42,-.32,0),n=80); band('o_ring',9.5,11.6,.22,(14.5,95,15.0),(.42,-.32,0),n=80); ball('o_moon',(-4.5,95,16.5),2.2,28)
