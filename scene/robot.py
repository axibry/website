"""The old robot dozing by the bookcase: a wanderer at rest. Ribs, spine and cables round a glowing core, and over them a woven cape."""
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
def cape(u,v):
    """u from its left edge in front, round the back, to its right edge; v from the neck to the hem"""
    g=math.radians(13+33*v**.8); a=-H90+g+u*(tau-2*g); s=abs(cos(a))**1.35; (r0,z0),(r1,z1)=_SIDE(v),(_BACK if sin(a)>0 else _CHEST)(v)
    k=v**1.4; r=r1+(r0-r1)*s+k*(.013*sin(a*12+.6)+.008*sin(a*19+2)); z=z1+(z0-z1)*s-k*.010*cos(a*12+.6)
    return V((cos(a)*r,sin(a)*r,z))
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

def robot(c,rz):
  """sits by the wall, legs out, hands on its knees. Faces -y"""
  with at(c,(0,0,rz)):
    # folded blankets to sit on
    for i,(m,hx,hy,x,y,t) in enumerate((('flagD',.205,.150,.004,.022,.03),('flagC',.200,.146,-.006,.018,-.04),('cloth1',.196,.140,.003,.022,.02))):
        h=.0175; out=[(hy-h+cos(q)*h,sin(q)*h) for q in(-H90+pi*k/6 for k in range(7))]+[(-hy+h+cos(q)*h,sin(q)*h) for q in(H90+pi*k/6 for k in range(7))]
        with at((x,y,h+i*.035),(0,0,t)):
            prism(m,out,hx*2,rot=(H90,0,H90)); prism('paper' if i!=1 else 'flagB',[(p*1.004,q*1.03) for p,q in out],.022,(hx-.045,0,0),(H90,0,H90)); prism('paper' if i!=1 else 'flagB',[(p*1.004,q*1.03) for p,q in out],.022,(-hx+.045,0,0),(H90,0,H90))
            if i==2:
                for s in(-1,1): [tube('fringe',[(s*(hx-.004),-hy+.016+k*.0112,.006),(s*(hx+.012),-hy+.016+k*.0112+.002*(k%3-1),.002),(s*(hx+.019),-hy+.016+k*.0112+.003*(k%3-1),-.012),(s*(hx+.021),-hy+.016+k*.0112+.004*(k%4-1.5),-.036-.003*(k%3))],lambda t:.0030+.0014*t,5,k=1) for k in range(23)]
    # hips
    lathe('metal2',[(0,.104),(.082,.104),(.104,.116),(.106,.140),(.090,.160),(.050,.172),(0,.172)],(0,.012,0),n=30); ring('brass',.1065,.0065,(0,.012,.128),n=30,m=7); cyl('iron',(0,-.012,.142),.030,.236,(0,H90,0),16)
    with at((0,0,.15),(-.1,0,0)):                  # body, leaning back a little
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
        for m,P_,r in(('cable2',[C(.004,.004,-.066),(.024,-.010,.150),(.050,.004,.095),(.040,.020,.040),(.030,.020,.010)],.0085),('cable3',[C(-.008,.008,-.064),(-.036,.002,.145),(-.030,.030,.095),(-.052,.020,.045),(-.045,.015,.010)],.0085),
                      ('cable1',[C(.012,.024,-.060),(.056,.016,.170),(.086,-.040,.116),(.083,-.112,.048),(.062,-.146,.002),(.040,-.130,-.022),(.031,-.092,-.022)],.0085),
                      ('cable3',[C(.012,.010,.064),(.036,.016,.375),(.036,.020,.440),(.020,.004,.520)],.0075),('cable2',[C(-.012,.012,.064),(-.032,.026,.375),(-.040,.016,.440),(-.022,.000,.520)],.0075)): tube(m,P_,r,8)
        with at((.032,-.098,-.022),(H90,0,.10)): cyl('brass',(0,0,0),.0135,.022,n=14); ring('iron',.0135,.0035,(0,0,-.010),n=14,m=6)
        # the pack his charger plugs into
        box('copper',(-.062,.066,.088),(.104,.070,.104),j=.002); box('brass',(-.062,.066,.143),(.090,.056,.012)); [box('iron',(-.062,.029,.062+i*.018),(.074,.006,.007)) for i in range(4)]; ball('glowcyan',(-.028,.029,.128),.0065,8)
        # collarbones
        for s in(-1,1): tube('metal2',[(0,-.060,.420),(s*.070,-.064,.424),(s*.150,-.050,.406),(s*.212,-.031,.362)],.0125,10); tube('metal2',[(0,.090,.415),(s*.090,.075,.412),(s*.165,.030,.396),(s*.212,-.022,.364)],.0115,9)
        # the cape, its fringe, and the scarf over it
        sheet('cape',lambda u,v:cape(1-u,v),84,18,uv=lambda u,v:(1-u,1-v),pid=.27,tint=.5)   # turned so that the light is baked for its outside
        for e in(0,1): tube('cloth1',[cape(e,k/14) for k in range(15)],.0062,7,k=1)
        tube('cloth1',[cape(k/84,1) for k in range(85)],.0058,6,k=1)
        for i in range(96): q=cape((i+.5)/96,1); o=V((q.x,q.y,0)).normalized(); w=V((-o.y,o.x,0))*.003*((i*7)%5-2); tube('fringe',[q,q+o*.005+V((0,0,-.016))+w*.4,q+o*(.005+.003*((i*5)%3-1))+w+V((0,0,-.034-.003*((i*3)%4)))],lambda t:.0033+.0016*t,5,k=1)
        for R_,r,z,t in((.074,.026,.484,(.10,.05,0)),(.069,.025,.516,(-.09,-.07,1.2)),(.066,.021,.545,(.05,.10,2.0))): ring('scarf',R_,r,(0,-.004,z),t,n=30,m=10,rf=lambda a,t=t:1+.05*sin(a*3+t[2]),tf=lambda q:1+.16*sin(q*tau*2+1)+.10*sin(q*tau*5))
        tail=smoothpath([(-.034,-.074,.505),(-.046,-.106,.480),(-.056,-.124,.430),(-.063,-.146,.360),(-.070,-.150,.290),(-.074,-.144,.235)],5)
        tl=lambda u,v:(lambda q:q+V(((u-.5)*(.050+.022*v),.010*sin(u*7+v*5)*v-.006*sin(u*pi),0)))(tail[round(v*(len(tail)-1))]); sheet('scarf2',lambda u,v:tl(1-u,v),6,len(tail)-1,uv=lambda u,v:(1-u,1-v),pid=.71,tint=.5)
        for i in range(11): q=tl((i+.5)/11,1); tube('fringe',[q,q+V((.002*(i%3-1),-.001,-.032-.003*(i%2)))],lambda t:.0031+.0014*t,5,k=1)
        with at((.004,-.096,.474),(H90+.5,0,0)): lathe('brass',[(0,-.010),(.034,-.010),(.036,.0),(.027,.008),(.022,.006)],n=26,sharp=40); lathe('glowcyan',[(.022,.004),(.015,.013),(0,.016)],n=18); [ball('copper',(cos(i*tau/8)*.030,sin(i*tau/8)*.030,.005),.0048,6) for i in range(8)]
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
        j=lambda x,y,z:V((s*x,y,z)); sh,el,wr=j(.215,.005,.508),j(.4,-.1,.33),j(.25,-.33,.425); hip,kn,an=j(.128,-.012,.142),j(.2,-.41,.335),j(.23,-.69,.11)
        up=(el-sh).cross(wr-el).normalized()
        axle(sh,sh+V((0,.1,0)),el,.036,.058); strut(sh,el,.0165,up.cross(el-sh)*-1); axle(el,sh,wr,.034,.056); bones(el,wr,.0125,up,.019); wrap(el,wr,.42,.90,.035,.030,4,'cloth1',(s*.8,-.45,0)); axle(wr,el,j(.213,-.39,.425)+V((0,0,-.05)),.021,.040)
        hd=j(.213,-.39,.425); ball('metal2',hd,.036,14,(1.05,1.15,.56)); lathe('copper',[(0,0),(.017,0),(.013,.006),(0,.007)],hd+V((0,.004,.019)),(-.1,0,0),n=14)
        for i in(-1,0,1):
            f=[hd+V((i*.023,-.030,.002)),hd+V((i*.029,-.066,-.010)),hd+V((i*.031,-.080,-.046)),hd+V((i*.031,-.076,-.072))]
            for a,b in zip(f,f[1:]): limb('enamel',a,b,.0098,.0082,8)
            for q in f[:3]: ball('copper',q,.0115,8)
        f=[hd+V((-s*.032,-.004,0)),hd+V((-s*.054,-.026,-.016)),hd+V((-s*.056,-.044,-.046))]; [limb('enamel',a,b,.0098,.0082,8) for a,b in zip(f,f[1:])]; [ball('copper',q,.0115,8) for q in f[:2]]
        # leg: rod and piston, two bones in wrappings, a soft boot with a curled toe
        out=(kn-hip).cross(an-kn).normalized(); axle(hip,hip+V((0,.1,0)),kn,.040,.056); strut(hip,kn,.0215,out.cross(kn-hip)); axle(kn,hip,an,.045,.074); bones(kn,an,.0155,out,.023); wrap(kn,an,.20,.64,.045,.041,5,'wraps',(s*.75,-.65,0))
        d=(an-kn).normalized(); q=kn.lerp(an,.60)
        with at(q,facing(q,an+d*.02)): L=(an-q).length; lathe('boot',[(0,0),(.046,0),(.049,.030),(.045,L*.72),(.047,L+.006),(.030,L+.022)],n=20,sharp=60); lathe('cloth1',[(.044,-.010),(.054,-.006),(.057,.022),(.050,.030)],n=20,sharp=60); [ball('gold',(cos(i*tau/9)*.0565,sin(i*tau/9)*.0565,.009),.0055,6) for i in range(9)]
        with at((an.x,an.y-.010,0),(0,0,s*.18)):
            ball('boot',(0,-.026,.046),.047,20,(.90,1.72,.98)); T_=[(cos(t)*(.046 if sin(t)<0 else .041),(-.074 if sin(t)<0 else .034)+sin(t)*(.048 if sin(t)<0 else .044)) for t in(i*tau/20 for i in range(20))]; prism('trim',T_,.014,(0,0,.007))
            tube('boot',[(0,-.078,.040),(0,-.112,.044),(0,-.134,.062),(0,-.136,.084),(0,-.122,.094)],lambda t:.027*(1-t)**.8+.0065,10); ball('gold',(0,-.118,.095),.0095,8); tube('cloth1',[(-.040,-.050,.048),(-.026,-.058,.080),(0,-.062,.090),(.026,-.058,.080),(.040,-.050,.048)],.0062,6)
    # his satchel
    with at((.335,.130,0),(0,0,.35)):
        box('boot',(0,0,.066),(.170,.076,.130),j=.004,taper=.92); prism('cork',[(-.090,.130),(-.092,.060),(-.060,.040),(0,.034),(.060,.040),(.092,.060),(.090,.130)],.010,(0,-.043,0),(H90,0,0)); box('cork',(0,0,.133),(.176,.090,.010),j=.002)
        box('brass',(0,-.051,.060),(.030,.010,.032)); box('iron',(0,-.057,.058),(.008,.006,.022)); tube('cork',[(-.082,0,.110),(-.110,-.020,.060),(-.118,-.060,.010),(-.050,-.118,.008),(.050,-.116,.008),(.112,-.060,.010),(.106,-.014,.060),(.082,0,.110)],.0085,7)
