"""The old robot dozing by the bookcase: a wanderer at rest. Ribs, spine and cables round a glowing core, over them a woven cape and a scarf, and on his feet soft boots."""
from math import atan2
from props import *

def facing(a,b): return (V(b)-V(a)).to_track_quat('Z','Y').to_euler()
def curve(P):
    """a smooth line through (x, y) points, read from 0 to 1"""
    Q=smoothpath([(x,y,0) for x,y in P],6)
    def f(t): i=max(0,min(1,t))*(len(Q)-1); k=min(len(Q)-2,int(i)); q=Q[k].lerp(Q[k+1],i-k); return q.x,q.y
    return f
# ---- the cape: how far out and how high it lies from the neck to the hem, over the shoulders, down the chest and down the back
_SIDE=curve([(.070,.484),(.130,.474),(.200,.452),(.258,.414),(.300,.366),(.340,.318),(.372,.276)])
_CHEST=curve([(.070,.484),(.108,.462),(.140,.420),(.160,.360),(.172,.300),(.182,.240),(.190,.180)])
_BACK=curve([(.070,.484),(.128,.470),(.178,.436),(.206,.380),(.222,.312),(.232,.240),(.240,.166)])
_fold=lambda a,v: v**1.4*(.013*sin(a*12+.6)+.008*sin(a*19+2))
def _hang(a,v,out,sag=0):
    s=abs(cos(a))**1.35; (r0,z0),(r1,z1)=_SIDE(v),(_BACK if sin(a)>0 else _CHEST)(v); r=r1+(r0-r1)*s+out
    return V((cos(a)*r,sin(a)*r,z1+(z0-z1)*s-sag))
def cape(u,v):
    """u from its left edge in front, round the back, to its right edge; v from the neck to the hem"""
    g=math.radians(13+33*v**.8); a=-H90+g+u*(tau-2*g); return _hang(a,v,_fold(a,v),v**1.4*.010*cos(a*12+.6))
def laid(mid,half,v0,v1,lift):
    """a strip of cloth lying on the cape, from v0 down to v1: mid(t) the angle its middle keeps, half(t) half its width, lift(u,t) how far off the cape.
    Across its width it goes over the crests of the cape's folds, as cloth does, so the two never cut through each other"""
    def f(u,t):
        v=v0+(v1-v0)*t; c=mid(t); w=half(t); r=_hang(c,v,0).xy.length; a=c+(2*u-1)*w/r; e=max(_fold(c+k*w/r/3,v) for k in range(-3,4)); q=lambda a,v:_hang(a,v,e)
        return q(a,v)+(q(a,v+.02)-q(a,v-.02)).cross(q(a+.02,v)-q(a-.02,v)).normalized()*lift(u,t)
    return f
BODY=T((0,0,.15),(-.1,0,0))
# ---- limbs
def axle(p,a,b,r,w,m='copper'):
    """a round joint, its axle square to both limbs"""
    x=(V(p)-V(a)).cross(V(b)-V(p)).normalized()
    with at(p,x.to_track_quat('Z','Y').to_euler()):
        lathe(m,[(0,-w/2),(r*.82,-w/2),(r,-w/2+.007),(r,w/2-.007),(r*.82,w/2),(0,w/2)],n=20); lathe('iron',[(r*1.02,-w*.16),(r*1.07,-w*.13),(r*1.07,w*.13),(r*1.02,w*.16)],n=20)
        for s in(-1,1): lathe('brass',[(0,-.004),(r*.46,-.004),(r*.40,.006),(0,.008)],(0,0,s*w/2),(0 if s>0 else pi,0,0),n=12)
def strut(a,b,r,side,m='metal2'):
    """a rod and, beside it, the piston that moves it"""
    a,b,o=V(a),V(b),V(side).normalized()*(r+.016); limb(m,a,b,r,r*.92,12); p,q=a.lerp(b,.12)+o,a.lerp(b,.90)+o*.9
    tube('iron',[p,p.lerp(q,.55)],r*.62,8,k=1); tube('brass',[p.lerp(q,.5),q],r*.36,7,k=1)
    for t,c in((.12,p),(.90,q)): tube('iron',[a.lerp(b,t),c+(c-a.lerp(b,t))*.12],.0065,6,k=1)
def bones(a,b,r,side,gap,m='enamel'):
    """two slim bones side by side, nearer to each other at the far end"""
    a,b,o=V(a),V(b),V(side).normalized()*gap
    for s in(-1,1): limb(m,a+o*s,b+o*s*.45,r,r*.82,10)
def wrap(a,b,t0,t1,r0,r1,n,m,tails=None):
    """a strip of cloth wound round a limb, each lap over the last. tails: which way its knot sits"""
    a,b=V(a),V(b); L=(b-a).length; h=L*(t1-t0)/(n+1)
    def lap(u,v):
        j=round(v*(3*n+3)); q=u*tau; i,k=divmod(min(max(j-1,0),3*n+1),3); t=i+u
        r=(r0+(r1-r0)*t/n)*(.92,1.10,1.02)[k]*(1+.035*sin(t*tau*2+1)+.02*sin(t*5)) if 0<j<3*n+3 else 0; return (cos(q)*r,sin(q)*r,L*t0+h*(t+(0,.14,.98)[k]+.13*sin(t*2.6+r0*90)))
    with at(a,facing(a,b)): sheet(m,lap,24,3*n+3,smooth=False)
    if tails:
        p=a.lerp(b,t1-.10)+V(tails).normalized()*(r1+.005); ball(m,p,.0105,10,(1.25,1.0,.95))
        for e,l in((.42,.052),(-.30,.066)): prism(m,[(-.0055,0),(-.0095,-l),(0,-l*.82),(.0095,-l),(.0055,0)],.0035,p,(H90,e,atan2(tails[1],tails[0])+H90))

# a soft boot, from the shin to the toe: how far forward of the ankle, how high, which way it heads there (degrees), half its height and half its width
_BOOT=((-.117,.204,-39,.046,.046),(-.078,.173,-39,.044,.043),(-.045,.144,-39,.045,.041),(-.020,.102,-39,.054,.042),(-.004,.066,-37,.066,.044),(.030,.054,-22,.047,.046),(.070,.045,-8,.037,.047),(.108,.040,6,.031,.043),(.138,.044,28,.024,.032),(.160,.062,60,.017,.020),(.165,.084,96,.0115,.013),(.156,.101,142,.0085,.009),(.144,.106,178,.005,.005))
_AT,_BY=smoothpath([(f,z,h/50) for f,z,h,_,_ in _BOOT],3),smoothpath([(h,w,0) for *_,h,w in _BOOT],3)
def skin(q,v,off=0):
    """the boot's outside at the angle q round it (a quarter turn is the top), v from the cuff to the toe"""
    k=v*(len(_AT)-1); i=min(int(k),len(_AT)-2); c,b=_AT[i].lerp(_AT[i+1],k-i),_BY[i].lerp(_BY[i+1],k-i); h=math.radians(c.z*50); up=b.x+off; p=sin(q)*up
    return V((cos(q)*(b.y+off),-c.x+sin(h)*p,max(.012-off,c.y+cos(h)*p)))
def boot():
    n=len(_AT)-1; sheet('boots',lambda u,v:skin(u*tau,v),22,n,uv=lambda u,v:(u,1-v),pid=.43,tint=.5); ball('gold',skin(H90,1)+V((0,.004,.002)),.0085,10)
    side=smoothpath([(.0,.056,0),(.022,.047,0),(.034,.026,0),(.038,-.002,0),(.041,-.040,0),(.046,-.078,0),(.042,-.112,0),(.027,-.138,0),(0,-.147,0)],3); prism('trim',[(-p.x,p.y) for p in side]+[(p.x,p.y) for p in side[::-1]][1:-1],.012,(0,0,.006))
    tube('cork',[(p.x*1.02,p.y*1.01,.0135) for p in side]+[(-p.x*1.02,p.y*1.01,.0135) for p in side[::-1]][1:-1],.0034,6,k=1,closed=True)
    for v,w in((.485,.0060),(.40,.0052)): tube('cloth1',[skin(q,v+.05*sin(q),.0025) for q in(-.10*pi+1.2*pi*i/16 for i in range(17))],w,7,k=1)
    c=V((0,-_AT[0].x,_AT[0].y)); d=V((0,-_AT[2].x,_AT[2].y))-c
    with at(c,facing((0,0,0),d)): lathe('cloth1',[(.044,-.010),(.054,-.006),(.057,.022),(.050,.030)],n=22,sharp=60); [ball('gold',(cos(i*tau/9)*.0565,sin(i*tau/9)*.0565,.009),.0055,6) for i in range(9)]

def robot(c,rz):
  """sits by the wall, legs out, hands on its knees. Faces -y. Returns its own frame and its head's, for site/robot.js, and where its charging cable leaves the plug (z points out of it)"""
  with at(c,(0,0,rz)):
    FRAME=STACK[-1].copy()
    # folded blankets to sit on
    for i,(m,hx,hy,x,y,t) in enumerate((('flagD',.205,.150,.004,.022,.03),('flagC',.200,.146,-.006,.018,-.04),('cloth1',.196,.140,.003,.022,.02))):
        h=.0175; out=[(hy-h+cos(q)*h,sin(q)*h) for q in(-H90+pi*k/6 for k in range(7))]+[(-hy+h+cos(q)*h,sin(q)*h) for q in(H90+pi*k/6 for k in range(7))]
        with at((x,y,h+i*.035),(0,0,t)):
            prism(m,out,hx*2,rot=(H90,0,H90)); prism('paper' if i!=1 else 'flagB',[(p*1.004,q*1.03) for p,q in out],.022,(hx-.045,0,0),(H90,0,H90)); prism('paper' if i!=1 else 'flagB',[(p*1.004,q*1.03) for p,q in out],.022,(-hx+.045,0,0),(H90,0,H90))
            if i==2:
                for s in(-1,1): [tube('fringe',[(s*(hx-.004),-hy+.016+k*.0112,.006),(s*(hx+.012),-hy+.016+k*.0112+.002*(k%3-1),.002),(s*(hx+.019),-hy+.016+k*.0112+.003*(k%3-1),-.012),(s*(hx+.021),-hy+.016+k*.0112+.004*(k%4-1.5),-.036-.003*(k%3))],lambda t:.0030+.0014*t,5,k=1) for k in range(23)]
    # hips
    lathe('metal2',[(0,.104),(.082,.104),(.104,.116),(.106,.140),(.090,.160),(.050,.172),(0,.172)],(0,.012,0),n=30); ring('brass',.1065,.0065,(0,.012,.128),n=30,m=7); cyl('iron',(0,-.012,.142),.030,.236,(0,H90,0),16)
    with at((0,0,.15),(-.1,0,0)):                  # body, leaning back a little (BODY)
        # spine
        S_=smoothpath([(0,.030,.010),(0,.075,.075),(0,.112,.150),(0,.133,.230),(0,.136,.295),(0,.122,.360),(0,.084,.420),(0,.036,.474),(0,-.002,.535),(0,-.006,.602)],5)
        tube('iron',S_,.0145,10,k=1); n=len(S_)
        for i in range(17):
            k=(i+.6)/17*(n-2); j=int(k); p=S_[j].lerp(S_[j+1],k-j); d=(S_[j+1]-S_[j]).normalized(); w=.0285-.0045*abs(i-6)/6 if i<12 else .0265
            with at(p,facing(p,p+d)): lathe('enamel' if i<13 else 'metal2',[(0,-.0115),(w*.80,-.0115),(w,-.006),(w,.006),(w*.80,.0115),(0,.0115)],n=14)
            if i<12: b=V((0,d.z,-d.y))*1.0; limb('enamel',p+b*.018,p+b*.050-V((0,0,.008)),.0078,.0048,8)
        # ribs, and the breastbone they meet at
        RIBS=((.402,.108,.092,.018,-79),(.358,.146,.116,.026,-81),(.306,.163,.127,.030,-57),(.252,.161,.125,.030,-50),(.200,.142,.112,.028,-38),(.152,.108,.092,.022,-18)); tips=[]
        for z,rx,ry,dr,e in RIBS:
            for s in(-1,1):
                pts=[]
                for i in range(12): t=i/11; q=math.radians(86+(e-86)*t); pts.append((s*cos(q)*rx,.014+sin(q)*ry,z-dr*t**1.5+.012*sin(t*pi)))
                tube('enamel',pts,lambda t:.0112-.0030*t,8,k=2); ball('brass',pts[-1],.0112,8)
                if s>0: tips.append(V(pts[-1]))
        st=[V((0,q.y-.006,q.z)) for q in tips[:2]]; tube('copper',[st[0]+V((0,.004,.028))]+st+[st[-1]+V((0,.004,-.022))],lambda t:.0118-.005*max(0,t-.7)/.3,10,af=lambda a,l:1+.25*abs(cos(a)))
        for q in st: 
            with at(q+V((0,-.004,0)),(H90,0,0)): lathe('copper',[(0,-.006),(.0205,-.006),(.0205,.004),(.014,.009),(0,.010)],n=16)
        # what glows in there, in its cage
        O=V((0,-.014,.262)); ball('glowpink',O,.052,22)
        for k in range(3): ring('brass',.0625,.0046,O,(H90,0,(k+.5)*pi/3),n=32,m=6)
        ring('brass',.0625,.0046,O,n=32,m=6); [lathe('brass',[(0,-.012),(.017,-.008),(.017,.002),(.010,.010),(0,.013)],O+V((0,0,s*.0615)),(0 if s>0 else pi,0,0),n=14) for s in(-1,1)]
        for z0,z1,r in((0,.262,.0085),(.026,.298,.0058),(-.026,.226,.0058)): tube('brass',[O+V((0,(.0625**2-z0*z0)**.5-.002,z0)),(0,.118,z1)],r,8,k=1)
        # cables: from the core down to the hips and up to the head, one with a loop hanging out
        C=lambda x,y,z:O+V((x,y,z))
        for m,P_,r in(('cable2',[C(.004,.004,-.066),(.024,-.010,.150),(.050,.004,.095),(.040,.020,.040),(.030,.020,.010)],.0085),('cable3',[C(-.008,.008,-.064),(-.038,-.002,.145),(-.034,.004,.098),(-.052,.006,.048),(-.044,.012,.010)],.0085),
                      ('cable1',[C(.012,.024,-.060),(.056,.016,.170),(.086,-.040,.116),(.083,-.112,.048),(.062,-.146,.002),(.040,-.130,-.022),(.031,-.092,-.022)],.0085),
                      ('cable3',[C(.012,.010,.064),(.036,.016,.375),(.036,.020,.440),(.020,.004,.520)],.0075),('cable2',[C(-.012,.012,.064),(-.032,.026,.375),(-.040,.016,.440),(-.022,.000,.520)],.0075)): tube(m,P_,r,8)
        with at((.032,-.098,-.022),(H90,0,.10)): cyl('brass',(0,0,0),.0135,.022,n=14); ring('iron',.0135,.0035,(0,0,-.010),n=14,m=6)
        # the pack beside his spine, held to it by two brackets, and the socket on its side with the charger's plug in it. build.py brings the cable to the plug
        box('copper',(-.086,.066,.080),(.104,.070,.092),j=.002); box('brass',(-.086,.066,.129),(.090,.056,.010)); [box('iron',(-.086,.029,.056+i*.016),(.074,.006,.0065)) for i in range(4)]; ball('glowcyan',(-.052,.029,.116),.0065,8)
        for y,z in((.070,.058),(.086,.104)): tube('iron',[(-.040,y,z),(-.004,y,z)],.0065,8,k=1)
        with at((-.138,.066,.076),(0,-H90,0)):
            lathe('brass',[(0,-.006),(.029,-.006),(.029,.004),(.025,.008),(0,.008)],n=20,sharp=40); lathe('iron',[(0,.006),(.0205,.006),(.0205,.030),(.0165,.037),(.0165,.052),(0,.052)],n=16,sharp=40); [ring('brass',.0207,.0024,(0,0,z),n=16,m=6) for z in(.014,.022)]
            PORT=STACK[-1]@T((0,0,.046))
        # collarbones
        for s in(-1,1): tube('metal2',[(0,-.060,.420),(s*.070,-.064,.424),(s*.150,-.050,.406),(s*.212,-.031,.362)],.0125,10); tube('metal2',[(0,.090,.415),(s*.090,.075,.412),(s*.165,.030,.396),(s*.212,-.022,.364)],.0115,9)
        # the cape, its fringe, and the scarf over it
        sheet('cape',lambda u,v:cape(1-u,v),84,18,uv=lambda u,v:(1-u,1-v),pid=.27,tint=.5)   # turned so that the light is baked for its outside
        for e in(0,1): tube('cloth1',[cape(e,k/14) for k in range(15)],.0062,7,k=1)
        tube('cloth1',[cape(k/84,1) for k in range(85)],.0058,6,k=1)
        arms=[(BODY.inverted()@sh,BODY.inverted()@el) for sh,el in((V((s*.215,.005,.508)),V((s*.4,-.1,.33))) for s in(-1,1))]
        for i in range(96):
            q=cape((i+.5)/96,1); o=V((q.x,q.y,0)).normalized(); w=V((-o.y,o.x,0))*.003*((i*7)%5-2)
            for l in(1,.7,.45,.25):                    # where the arm comes out from under it, only as long as there is room for
                P_=[q,q+o*.005+V((0,0,-.016*l))+w*.4,q+o*(.005+.003*((i*5)%3-1))+w+V((0,0,(-.034-.003*((i*3)%4))*l))]
                if all((e-a-(b-a)*max(0,min(1,(e-a).dot(b-a)/(b-a).length_squared))).length>.046 for a,b in arms for e in P_[1:]): break
            tube('fringe',P_,lambda t:.0033+.0016*t,5,k=1)
        for R_,r,z,t in((.073,.026,.475,(.06,.03,0)),(.070,.0255,.508,(-.07,-.06,1.2)),(.066,.0225,.539,(.12,.08,2.0)),(.060,.018,.564,(.20,-.04,.6))): ring('scarf',R_,r,(0,-.004,z),t,n=30,m=10,rf=lambda a,t=t:1+.05*sin(a*3+t[2]),tf=lambda q:1+.14*sin(q*tau*2+1)+.09*sin(q*tau*5))
        lathe('scarf',[(.050,.462),(.053,.500),(.050,.572)],(0,-.004,0),n=20)   # so that nothing shows between them
        # its two ends come out of a knot over his right breast and lie on the cape, the short one under the long one
        deg=math.radians; mix=lambda a,b,t:a+(b-a)*t; soft=lambda t:t*t*(3-2*t)
        for m,mid,half,v0,v1,lift,pid in(('scarf2',lambda t:deg(-126-26*t),lambda t:mix(.010,.024,soft(min(1,max(0,t-.08)*2.3))),.17,.52,.004,.55),('scarf2',lambda t:deg(-128-13*soft(t)),lambda t:mix(.011,.0275,soft(min(1,max(0,t-.05)*2.5))),.17,.80,.0115,.71)):
            f=laid(mid,half,v0,v1,lambda u,t,lift=lift:lift+.0035*(1-(2*u-1)**4)+.0035*(1-t)**3*cos(u*tau*2)+.0015*sin(t*11+u*3))
            L=sum((f(.5,(k+1)/20)-f(.5,k/20)).length for k in range(20))/(half(1)*2)/6.5; sheet(m,lambda u,v,f=f:f(1-u,v),8,22,uv=lambda u,v,L=L:(1-u,(1-v)*L),pid=pid,tint=.5)
            for i in range(11):
                q=f((i+.5)/11,1); d=(q-f((i+.5)/11,.93)).normalized(); o=V((q.x,q.y,0)).normalized(); tube('fringe',[q,q+d*.012+o*.003,q+d*.018+o*.003+V((.002*(i%3-1),0,-.014-.003*(i%2)))],lambda t:.0029+.0014*t,5,k=1)
        k0,k1=_hang(deg(-127),.115,.014),_hang(deg(-127),.25,.012)
        for t,r,e in((.18,.0190,.16),(.72,.0165,-.10)):        # the knot: two laps of the scarf round them
            with at(k0.lerp(k1,t),facing(k0,k1)): ring('scarf',r-.002,.0105,(0,0,0),(e,.12,0),n=22,m=9,rf=lambda a:1+.07*sin(a*2+.8),tf=lambda q:1+.13*sin(q*tau*3+2))
        with at((0,-.112,.462),(H90+.16,0,0)): lathe('brass',[(0,-.010),(.034,-.010),(.036,.0),(.027,.008),(.022,.006)],n=26,sharp=40); lathe('glowcyan',[(.022,.004),(.015,.013),(0,.016)],n=18); [ball('copper',(cos(i*tau/8)*.030,sin(i*tau/8)*.030,.005),.0048,6) for i in range(8)]
        with at((0,-.01,.595),(.3,.05,.16)):       # head: a dome on a jaw. site/robot.js turns all of it, and knows its size, its eyes and its antenna
            HEAD=STACK[-1].copy()
            lathe('enamel',[(0,0),(.1,0),(.135,.03),(.142,.07)],n=32,sharp=60); ring('copper',.146,.012,(0,0,.08),n=32,m=8); lathe('enamel',[(.15,.085),(.16,.15),(.145,.23),(.095,.29),(.04,.315),(0,.32)],n=32,sharp=60)
            for i in range(10): a=i*tau/10; ball('brass',(cos(a)*.152,sin(a)*.152,.08),.009,6)
            ball('glowcyan',(.11,-.10,.22),.015,10)
            for s in(-1,1):
                with at((s*.066,-.142,.165),(H90,0,s*.42)): lathe('brass',[(.054,-.03),(.054,.026),(.041,.03),(.041,.02)],n=24); lathe('glowwarm',[(.041,.022),(.02,.03),(0,.032)],n=20)
                with at((s*.155,0,.165),(0,s*H90,0)): lathe('metal2',[(.05,-.03),(.05,.02),(.035,.035),(0,.035)],n=20)
            for i in(-1,0,1): box('iron',(i*.032,-.136+.004*abs(i),.045),(.012,.016,.03),(0,0,i*.24))
            tube('metal2',[(.05,.02,.3),(.07,.03,.38),(.15,.03,.43)],.008,7); ball('glowpink',(.16,.03,.432),.026,12)
    for s in(-1,1):
        j=lambda x,y,z:V((s*x,y,z)); sh,el,wr=j(.215,.005,.508),j(.4,-.1,.33),j(.25,-.33,.404); hip,kn,an=j(.128,-.012,.142),j(.2,-.41,.335),j(.23,-.69,.11)
        up=(el-sh).cross(wr-el).normalized()
        axle(sh,sh+V((0,.1,0)),el,.036,.058); strut(sh,el,.0165,up.cross(el-sh)*-1); axle(el,sh,wr,.034,.056); bones(el,wr,.0125,up,.019); wrap(el,wr,.42,.90,.035,.030,4,'cloth1',(s*.8,-.45,0)); axle(wr,el,j(.213,-.39,.402)+V((0,0,-.05)),.021,.040)
        hd=j(.213,-.39,.402); ball('metal2',hd,.036,14,(1.05,1.15,.56)); lathe('copper',[(0,0),(.017,0),(.013,.006),(0,.007)],hd+V((0,.004,.019)),(-.1,0,0),n=14)
        for i in(-1,0,1):
            f=[hd+V((i*.023,-.030,.002)),hd+V((i*.029,-.066,-.010)),hd+V((i*.031,-.080,-.046)),hd+V((i*.031,-.076,-.072))]
            for a,b in zip(f,f[1:]): limb('enamel',a,b,.0098,.0082,8)
            for q in f[:3]: ball('copper',q,.0115,8)
        f=[hd+V((-s*.032,-.004,0)),hd+V((-s*.054,-.026,-.016)),hd+V((-s*.056,-.044,-.046))]; [limb('enamel',a,b,.0098,.0082,8) for a,b in zip(f,f[1:])]; [ball('copper',q,.0115,8) for q in f[:2]]
        # leg: rod and piston, two bones in wrappings, a soft boot with a curled toe
        out=(kn-hip).cross(an-kn).normalized(); axle(hip,hip+V((0,.1,0)),kn,.040,.056); strut(hip,kn,.0215,out.cross(kn-hip)); axle(kn,hip,an,.045,.074); bones(kn,an,.0155,out,.023); wrap(kn,an,.20,.64,.045,.041,5,'wraps')
        with at((an.x,an.y,0),(0,0,s*atan2(.03,.28))): boot()
    # his satchel
    with at((.335,.130,0),(0,0,.35)):
        box('leather',(0,0,.066),(.170,.076,.130),j=.004,taper=.92); prism('cork',[(-.090,.130),(-.092,.060),(-.060,.040),(0,.034),(.060,.040),(.092,.060),(.090,.130)],.010,(0,-.043,0),(H90,0,0)); box('cork',(0,0,.133),(.176,.090,.010),j=.002)
        box('brass',(0,-.051,.060),(.030,.010,.032)); box('iron',(0,-.057,.058),(.008,.006,.022)); tube('cork',[(-.082,0,.110),(-.110,-.020,.060),(-.118,-.060,.010),(-.050,-.118,.008),(.050,-.116,.008),(.112,-.060,.010),(.106,-.014,.060),(.082,0,.110)],.0085,7)
  return dict(frame=FRAME,head=HEAD),PORT
