"""Tiny modelling kit: every primitive is appended to a per-material bucket, in world space.
Vertex colour: r = random part id (the shader inks where it changes), g = tint jitter, b = baked AO, a = free.
_RIG, on the buckets that hold anything built inside `with rig(...)`: what moves, and how much (site/cats.js)."""
import bpy, math, random
from math import pi, sin, cos, tau
from mathutils import Vector as V, Matrix, Euler, noise
R = random.Random(7)
B = {}
class Bucket:
    def __init__(s): s.v=[]; s.f=[]; s.uv=[]; s.col=[]; s.sm=[]; s.rig=None
def T(loc=(0,0,0), rot=(0,0,0), s=1):
    sc = Matrix.Diagonal((s,s,s,1)) if isinstance(s,(int,float)) else Matrix.Diagonal((*s,1))
    return Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ sc
STACK=[Matrix()]
class aside:
    """with aside(): build details without moving R, so nothing built after them changes (lathe draws R even when given pid)"""
    def __enter__(s): s.st=R.getstate()
    def __exit__(s,*a): R.setstate(s.st)
RIG=[None]
class rig:
    """with rig(f): what is built inside can move (the cats: site/cats.js moves them in the vertex shader).
    f(point in the world) -> (part, head, breath, tail): part a whole number 1..31 naming the cat and which of its parts,
    head and breath how much the head's turn and the breath carry the point (0..1), tail how far along the tail it is (0..1).
    Kept on every corner as _RIG = (part/31, head, breath, tail). Draco keeps it to 8 bits, so it holds no positions"""
    def __init__(s,f): s.f=f
    def __enter__(s): RIG.append(s.f)
    def __exit__(s,*a): RIG.pop()
class at:
    """with at(loc,rot,scale): nested transforms"""
    def __init__(s,*a,**k): s.m=T(*a,**k)
    def __enter__(s): STACK.append(STACK[-1]@s.m)
    def __exit__(s,*a): STACK.pop()
def emit(mat, verts, faces, uvs, smooth=False, m=None, pid=None, tint=None):
    """uvs: per face list of (u,v) per corner"""
    b=B.setdefault(mat,Bucket()); o=len(b.v); X=STACK[-1]@m if m else STACK[-1]
    flip = X.determinant()<0
    W=[X@V(p) for p in verts]; b.v += [tuple(w) for w in W]
    c=(R.random() if pid is None else pid, R.random() if tint is None else tint,1,1)
    g=RIG[-1]; rg=[(r[0]/31,*r[1:]) for r in map(g,W)] if g else None
    if rg and b.rig is None: b.rig=[(0,0,0,0)]*len(b.col)
    for i,f in enumerate(faces):
        u=uvs[i]
        if b.rig is not None: b.rig += [rg[j] for j in f] if rg else [(0,0,0,0)]*len(f)
        f=[o+j for j in f]
        if flip: f=f[::-1]; u=u[::-1]
        b.f.append(f); b.uv += u; b.col += [c]*len(f); b.sm.append(smooth if isinstance(smooth,bool) else smooth[i])
def box(mat,c,s,rot=(0,0,0),j=0.0,taper=1.0,**k):
    """UVs in metres, u along the longest side. j: hand-made corner wobble"""
    hx,hy,hz=s[0]/2,s[1]/2,s[2]/2; vs=[]
    for z in(-1,1):
        for y in(-1,1):
            for x in(-1,1):
                t=taper if z>0 else 1
                vs.append((x*hx*t+R.uniform(-j,j),y*hy*t+R.uniform(-j,j),z*hz+R.uniform(-j,j)))
    F=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
    L=max(range(3),key=lambda i:s[i]); ou=R.random()*9; ov=R.random()*9; U=[]
    for f in F:
        ax=[i for i in range(3) if max(vs[q][i] for q in f)-min(vs[q][i] for q in f)>min(s)*.5+1e-6 or False]
        ax=sorted(range(3),key=lambda i:-(max(vs[q][i] for q in f)-min(vs[q][i] for q in f)))[:2]
        a,b=(L,[i for i in ax if i!=L][0]) if L in ax else ax
        U.append([(vs[q][a]+ou,vs[q][b]+ov) for q in f])
    emit(mat,vs,F,U,m=T(c,rot),**k)
def lathe(mat,prof,c=(0,0,0),rot=(0,0,0),n=28,s=1,sharp=32,wob=0,a0=0,a1=tau,uvn=None,rf=None,**k):
    """prof: [(r,z)...] bottom to top. rf(angle,z): lobes and other departures from round. Splits where the profile turns sharply, so ink lines land there"""
    runs=[[prof[0]]]
    for i in range(1,len(prof)):
        runs[-1].append(prof[i])
        if i<len(prof)-1:
            a=V((prof[i][0]-prof[i-1][0],prof[i][1]-prof[i-1][1])); b=V((prof[i+1][0]-prof[i][0],prof[i+1][1]-prof[i][1]))
            if a.length>1e-6 and b.length>1e-6 and math.degrees(a.angle(b))>sharp: runs.append([prof[i]])
    pid=k.pop('pid',R.random()); tint=k.pop('tint',R.random()); rr=max(p[0] for p in prof); acc=0
    for ru in runs:
        vs=[];fs=[];us=[]; L=[acc]
        for p,q in zip(ru,ru[1:]): L.append(L[-1]+math.dist(p,q))
        for r,z in ru:
            for i in range(n+1):
                a=a0+(a1-a0)*i/n; w=1+(wob*noise.noise(V((cos(a)*2,sin(a)*2,z*4+pid*50))) if wob else 0)
                if rf: w*=rf(a,z)
                vs.append((cos(a)*r*w,sin(a)*r*w,z))
        for j in range(len(ru)-1):
            for i in range(n):
                q=[j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i]
                U=(lambda i,j:(i/n*(uvn or tau*rr),L[j])); u=[U(i,j),U(i+1,j),U(i+1,j+1),U(i,j+1)]
                if ru[j][0]<1e-6: q=q[1:] if 0 else [q[0],q[2],q[3]]; u=[u[0],u[2],u[3]]
                elif ru[j+1][0]<1e-6: q=[q[0],q[1],q[2]]; u=u[:3]
                fs.append(q);us.append(u)
        acc=L[-1]; emit(mat,vs,fs,us,True,m=T(c,rot,s),pid=pid,tint=tint,**k)
def cyl(mat,c,r,h,rot=(0,0,0),n=20,r2=None,**k):
    r2=r if r2 is None else r2; lathe(mat,[(0,-h/2),(r,-h/2),(r2,h/2),(0,h/2)],c,rot,n,**k)
def ball(mat,c,r,n=18,s=(1,1,1),rot=(0,0,0),lump=0,freq=2,**k):
    m=max(6,n//2); vs=[];fs=[];us=[]; sd=R.random()*99
    for j in range(m+1):
        for i in range(n+1):
            p=V((sin(pi*j/m)*cos(tau*i/n),sin(pi*j/m)*sin(tau*i/n),-cos(pi*j/m)))
            vs.append(p*r*(1+(lump*noise.noise(p*freq+V((sd,0,0))) if lump else 0)))
    for j in range(m):
        for i in range(n):
            q=[j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i]; u=[(a/n*tau*r,b/m*pi*r) for a,b in((i,j),(i+1,j),(i+1,j+1),(i,j+1))]
            if j==0: q=[q[0],q[2],q[3]];u=[u[0],u[2],u[3]]
            elif j==m-1: q=q[:3];u=u[:3]
            fs.append(q);us.append(u)
    emit(mat,vs,fs,us,True,m=T(c,rot,s),**k)
def smoothpath(P,k=6):
    P=[V(p) for p in P]; out=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
        for t in (j/k for j in range(k)): out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return out+[P[-1]]
def tube(mat,P,r,n=8,k=6,closed=False,smooth=True,cap=True,af=None,**kw):
    """r: number or f(t 0..1). af(angle, length): factor for ridges and knots"""
    P=smoothpath(P,k) if k>1 else [V(p) for p in P]
    if closed: P=P[:-1] if (P[0]-P[-1]).length<1e-5 else P
    N=len(P); rf=r if callable(r) else (lambda t:r); up=None; vs=[];fs=[];us=[];L=0;Ls=[]
    for i,p in enumerate(P):
        d=((P[(i+1)%N]-P[i-1]) if closed else (P[min(i+1,N-1)]-P[max(i-1,0)])).normalized()
        if up is None: up=d.orthogonal().normalized()
        up=(up-d*up.dot(d)).normalized(); side=d.cross(up); L+=(p-P[i-1]).length if i else 0; Ls.append(L); rr=rf(i/max(1,N-1))
        vs += [p+(up*cos(tau*j/n)+side*sin(tau*j/n))*rr*(af(tau*j/n,L) if af else 1) for j in range(n)]
    for i in range(N if closed else N-1):
        for j in range(n):
            a,b=i*n,((i+1)%N)*n; l1=Ls[i+1] if i+1<N else L+.05
            fs.append((a+j,a+(j+1)%n,b+(j+1)%n,b+j)); w=tau*rf(0)/n; us.append([(Ls[i],j*w),(Ls[i],(j+1)*w),(l1,(j+1)*w),(l1,j*w)])
    sm=[smooth]*len(fs)
    if cap and not closed: 
        for f in (tuple(range(n))[::-1],tuple(range((N-1)*n,N*n))): fs.append(f);us.append([(0,0)]*n);sm.append(False)
    emit(mat,vs,fs,us,sm,**kw)
def elbows(P,rads,k=7):
    """a polyline with its corners rounded to the given radii (one, or one per corner), as pipes are bent. For tube(..., k=1)"""
    P=[V(p) for p in P]; rads=rads if isinstance(rads,(list,tuple)) else [rads]*(len(P)-2); out=[P[0]]
    for a,b,c,r in zip(P,P[1:],P[2:],rads):
        d,e=(a-b).normalized(),(c-b).normalized(); h=d.angle(e)/2; t=r/math.tan(h); o=b+(d+e).normalized()*(r/sin(h)); p,q=b+d*t-o,b+e*t-o; w=p.angle(q)
        out+=[o+(p*sin(w*(1-i/k))+q*sin(w*i/k))/sin(w) for i in range(k+1)]
    return out+[P[-1]]
def limb(mat,a,b,r0,r1,n=16,**k):
    """a tapered rod with rounded ends from a to b"""
    a,b=V(a),V(b); d=b-a; l=d.length; e=.35
    lathe(mat,[(0,0),(r0*.7,r0*e*.3),(r0,r0*e),(r1,l-r1*e),(r1*.7,l-r1*e*.3),(0,l)],a,d.to_track_quat('Z','Y').to_euler(),n,sharp=80,**k)
def ring(mat,R,r,c=(0,0,0),rot=(0,0,0),n=40,m=10,rf=None,tf=None,s=1,**k):
    """a round torus; rf(a): radius factor, tf(t): thickness factor"""
    X=T(c,rot,s); tube(mat,[X@V((cos(i*tau/n)*R*(rf(i*tau/n) if rf else 1),sin(i*tau/n)*R*(rf(i*tau/n) if rf else 1),0)) for i in range(n)],(lambda t:r*tf(t)) if tf else r,m,k=1,closed=True,**k)
def band(mat,r0,r1,d,c=(0,0,0),rot=(0,0,0),a0=0,a1=tau,n=64,uvn=None,**k):
    """flat ring / arc with thickness d, axis z. uvn: texture repeats along the arc (v 0..1 across)"""
    vs=[];fs=[];us=[];sm=[]
    for i in range(n+1):
        a=a0+(a1-a0)*i/n
        vs += [(cos(a)*r,sin(a)*r,z) for r,z in((r0,-d/2),(r1,-d/2),(r1,d/2),(r0,d/2))]
    rm=(r0+r1)/2*(a1-a0)
    for i in range(n):
        for e in range(4):
            p,q=i*4+e,i*4+(e+1)%4; fs.append((p,p+4,q+4,q)); u0,u1=[(x/n*(uvn or rm)) for x in(i,i+1)]; w=1 if uvn else r1-r0
            us.append([(u0,0),(u1,0),(u1,w),(u0,w)] if e!=2 else [(u0,w),(u1,w),(u1,0),(u0,0)]); sm.append(e in(1,3))
    if abs(a1-a0-tau)>1e-4: fs+= [(0,1,2,3),(n*4+3,n*4+2,n*4+1,n*4)]; us+=[[(0,0),(.1,0),(.1,.1),(0,.1)]]*2; sm+=[False]*2
    emit(mat,vs,fs,us,sm,m=T(c,rot),**k)
def prism(mat,poly,d,c=(0,0,0),rot=(0,0,0),s=1,**k):
    """2D polygon (ccw) extruded along z by d"""
    n=len(poly); vs=[(x,y,-d/2) for x,y in poly]+[(x,y,d/2) for x,y in poly]
    fs=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    us=[[poly[i%n] for i in f] for f in fs[:2]]+[[(i*.1,0),(i*.1+.1,0),(i*.1+.1,d),(i*.1,d)] for i in range(n)]
    emit(mat,vs,fs,us,m=T(c,rot,s),**k)
def sheet(mat,fn,nu,nv,uv=None,smooth=True,**k):
    vs=[fn(i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)]; uv=uv or (lambda u,v:(u,v)); fs=[];us=[]
    for j in range(nv):
        for i in range(nu):
            a=j*(nu+1)+i; fs.append((a,a+1,a+nu+2,a+nu+1)); us.append([uv(i/nu,j/nv),uv((i+1)/nu,j/nv),uv((i+1)/nu,(j+1)/nv),uv(i/nu,(j+1)/nv)])
    emit(mat,vs,fs,us,smooth,**k)
def build(skip_ao=(),samples=24,ao=True,fine=None):
    """fine: the material that gets 512 samples instead (walls.py)"""
    S=bpy.context.scene; objs=[]
    for name,b in B.items():
        me=bpy.data.meshes.new(name); me.from_pydata(b.v,[],b.f); me.polygons.foreach_set('use_smooth',b.sm)
        me.uv_layers.new(name='uv').data.foreach_set('uv',[x for u in b.uv for x in u])
        a=me.color_attributes.new('col','FLOAT_COLOR','CORNER'); a.data.foreach_set('color',[x for c in b.col for x in c])
        if b.rig is not None: me.attributes.new('_RIG','FLOAT_COLOR','CORNER').data.foreach_set('color',[x for c in b.rig for x in c])
        me.materials.append(bpy.data.materials.new(name)); me.update()
        o=bpy.data.objects.new(name,me); S.collection.objects.link(o); objs.append(o)
    if ao:
        import numpy as np
        S.render.engine='CYCLES'; S.cycles.samples=samples; S.cycles.use_denoising=False; S.render.bake.target='VERTEX_COLORS'
        S.world=S.world or bpy.data.worlds.new('w'); S.world.light_settings.distance=.7
        for o in objs:
            if o.name in skip_ao: continue
            S.cycles.samples=512 if o.name==fine else samples
            me=o.data; me.materials[0].use_nodes=True; t=me.color_attributes.new('ao','FLOAT_COLOR','CORNER'); me.color_attributes.active_color=t
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
            bpy.ops.object.bake(type='AO')
            n=len(me.loops)*4; x=np.empty(n,'f'); y=np.empty(n,'f'); me.color_attributes['ao'].data.foreach_get('color',x); me.color_attributes['col'].data.foreach_get('color',y)
            y[2::4]=x[0::4]; me.color_attributes['col'].data.foreach_set('color',y); me.color_attributes.remove(me.color_attributes['ao'])
    for o in objs: o.data.color_attributes.active_color=o.data.color_attributes['col']; o.data.color_attributes.render_color_index=0
    return objs
