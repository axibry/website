"""Tidies the light baked into the plaster. The walls are broad and plain, so the four flat tones (`frag` in site/shaders.js) turn any
unevenness in it into a ragged edge. build.py bakes them on a fine grid, with many samples. Then, here:
  1. what was baked is averaged over the wall nearby, so that a shadow has one smooth edge;
  2. only the points the light needs are kept: many along the edges of shadows, few where a wall is evenly lit or hidden.
The page draws the plaster twice (it is one of the OCCLUDERS in site/stage.js), so its triangles are worth saving."""
import time
import numpy as np
from mathutils import Vector as V, kdtree
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt
EVEN='plaster'                                 # the material this is for
NEAR=.08                                       # metres: how far the light is averaged
HIDDEN=.04                                     # shade below this: behind a beam or a board, where nobody sees it
OFF=np.array([.012]+[.08]*3+[.025]+[.06]*3)    # how far off the thinned wall may be: place (metres), normal, shade, lamplight. Smaller: more triangles
RIM=.001,.006                                  # and its outline, where that shows and where it is hidden (metres)
FIT=.05                                        # how firmly a point holds on to its own values when they are fitted to the points round it

def points(x):
    """the rows of x that differ (to the millimetre), and which of them each row is"""
    k,back=np.unique(np.round(x,3),axis=0,return_inverse=True); return k,back.ravel()
def mean(back,x):
    s=np.zeros((back.max()+1,x.shape[1])); np.add.at(s,back,x); return s/np.bincount(back)[:,None]

def average(D):
    """each corner's shade and lamplight, averaged over the wall within about NEAR that faces the same way"""
    key,back=points(D[:,:6]); m=mean(back,D[:,8:13]); N=key[:,3:]; out=m.copy(); near=[]; t=kdtree.KDTree(len(key))
    for i,k in enumerate(key): t.insert(k[:3],i)
    t.balance()
    for i,k in enumerate(key):
        r=t.find_range(k[:3],3*NEAR); j=np.array([x[1] for x in r]); d=np.array([x[2] for x in r])
        w=np.exp(-d*d/(2*NEAR*NEAR))*(N[j]@N[i]>.85); near.append((j,w)); out[i,0]=w@m[j,0]/w.sum()
    lit=out[:,0]>=HIDDEN                       # the pitch dark behind a beam would pull down the lamplight beside it
    for i,(j,w) in enumerate(near):
        w=w*lit[j]
        if w.sum()>1e-6: out[i,2:]=w@m[j,2:]/w.sum()
    D[:,8:13]=out[back]

def inside(q,loops):
    """which of the points q lie within the closed lines"""
    r=np.zeros(len(q),bool)
    for a in loops:
        for (x0,y0),(x1,y1) in zip(a,np.roll(a,-1,0)):
            if y0!=y1: r^=((y0>q[:,1])!=(y1>q[:,1]))&(q[:,0]<(x1-x0)*(q[:,1]-y0)/(y1-y0)+x0)
    return r
def outline(q,l,hid):
    """which points the closed line l needs to keep its shape. Turns l so that it starts at a corner"""
    far=lambda i: int(((q[l]-q[l[i]])**2).sum(1).argmax())
    s=far(0); l[:]=l[s:]+l[:s]; h=far(0); keep={l[0],l[h]}; todo=[(0,h),(h,len(l))]
    while todo:
        i,j=todo.pop()
        if j-i<2: continue
        a=q[l[i]]; d=q[l[j%len(l)]]-a; r=q[l[i+1:j]]-a
        e=np.abs(r[:,0]*d[1]-r[:,1]*d[0])/np.hypot(*d)/np.where(hid[l[i+1:j]],RIM[1],RIM[0]); k=i+1+int(e.argmax())
        if e.max()>1: keep.add(l[k]); todo+=[(i,k),(k,j)]
    return keep
def thin(A,faces,hid):
    """one flat wall with fewer triangles. It starts from the outline, and adds the worst point of each triangle until nothing that shows is further off than OFF"""
    ax=int(np.argmin(np.ptp(A[:,:3],axis=0))); q=np.delete(A[:,:3],ax,1); cols=[ax,3,4,5,8,10,11,12]; val=A[:,cols]/OFF
    cross=lambda u,v: u[:,0]*v[:,1]-u[:,1]*v[:,0]
    half={(a,b) for f in faces for a,b in zip(f,f[1:]+f[:1])}; rim=[(a,b) for a,b in sorted(half) if (b,a) not in half]; nxt=dict(rim); loops=[]
    assert len(nxt)==len(rim),'a plaster wall whose outline touches itself'
    while nxt:
        a=min(nxt); loops.append([])
        while a in nxt: loops[-1].append(a); a=nxt.pop(a)
    keep=set().union(*(outline(q,l,hid) for l in loops))
    while True:
        ks=sorted(keep); at={k:i for i,k in enumerate(ks)}; rims=[[k for k in l if k in at] for l in loops]
        _,_,T,ids,_,_=delaunay_2d_cdt([V(q[k]) for k in ks],[(at[a],at[b]) for r in rims for a,b in zip(r,r[1:]+r[:1])],[],0,1e-6)
        T=np.array([ks[i[0]] for i in ids])[np.array(T)]; T=T[inside(q[T].mean(1),[q[r] for r in rims])]
        tree=BVHTree.FromPolygons([(*p,0) for p in q],T.tolist()); t=T[np.array([tree.find_nearest((*p,0))[2] for p in q])]     # the triangle each point is in,
        a,b,c=(q[t[:,i]] for i in range(3)); v=cross(q-a,c-a)/cross(b-a,c-a); w=cross(b-a,q-a)/cross(b-a,c-a)
        w=np.clip(np.stack([1-v-w,v,w],1),0,1); w/=w.sum(1)[:,None]                                                             # how much of each of its corners
        e=np.abs((val[t]*w[:,:,None]).sum(1)-val).max(1); e[hid]=0; e[ks]=0
        if e.max()<=1: break
        first={}
        for i in np.argsort(-e,kind='stable'): first.setdefault(tuple(t[i]),int(i))
        keep|={i for i in first.values() if e[i]>max(1,e.max()/2)}
    # then the points that are left get the values that best fit all the points they stand for, not only their own
    n=len(ks); at=np.zeros(len(A),int); at[ks]=range(n); K=at[t]; w[hid]=0; G=np.eye(n)*FIT; r=val[ks]*FIT
    for i in range(3):
        np.add.at(r,K[:,i],w[:,[i]]*val)
        for j in range(3): np.add.at(G,(K[:,i],K[:,j]),w[:,i]*w[:,j])
    A=A.copy(); A[np.ix_(ks,cols)]=np.linalg.solve(G,r)*OFF; A[ks,3:6]/=np.linalg.norm(A[ks,3:6],axis=1)[:,None]; A[ks,8]=A[ks,8].clip(0,1); A[ks,10:13]=A[ks,10:13].clip(0)
    x,y,z=(A[T[:,i],:3] for i in range(3)); wrong=np.cross(y-x,z-x)[:,ax]*A[:,3+ax].sum()<0; T[wrong]=T[wrong][:,::-1]; return A[T]

def tidy(objs):
    """after the shade and the lamplight are baked. Rebuilds the plaster's mesh"""
    t0=time.time(); me=next(o.data for o in objs if o.name==EVEN); out=[]
    def get(c,a,k,t='f'): x=np.empty(len(c)*k,t); c.foreach_get(a,x); return x.reshape(-1,k)
    vi=get(me.loops,'vertex_index',1,'i')[:,0]; F=[np.array(p.vertices) for p in me.polygons]; L=[p.loop_indices for p in me.polygons]
    # a row for each corner of each face: place 0-2, normal 3-5, colour 6-9 (the shade is 8), lamplight 10-12, uv 13-14
    D=np.hstack([get(me.vertices,'co',3)[vi],get(me.corner_normals,'vector',3),get(me.color_attributes['col'].data,'color',4),
                 get(me.attributes['_LAMP'].data,'vector',3),get(me.uv_layers[0].data,'uv',2)]).astype('d')
    shows=D[:,[8]]>=HIDDEN; average(D)
    wall=np.arange(len(me.vertices)); was=None  # which wall each point is part of: the lowest number of any point joined to it
    while was is None or (was!=wall).any():
        was=wall.copy()
        for f in F: wall[f]=wall[f].min()
    for w in np.unique(wall[vi]):
        fs=[l for f,l in zip(F,L) if wall[f[0]]==w]; ls=np.concatenate(fs); _,back=points(D[ls,:3]); A=mean(back,D[ls]); A[:,3:6]/=np.linalg.norm(A[:,3:6],axis=1)[:,None]
        at=dict(zip(ls.tolist(),back.tolist())); faces=[[at[i] for i in l] for l in fs]; faces=[[a for a,b in zip(f,f[-1:]+f[:-1]) if a!=b] for f in faces]
        if len(A)<250: X=A[[(f[0],f[i],f[i+1]) for f in faces for i in range(1,len(f)-1)]]     # the small pieces round the bedside niche stay as they are
        else:
            s=mean(back,shows[ls])[:,0]>0; hid=np.ones(len(A),bool)
            for f in faces: hid[f]&=~s[f].any()   # hidden, and so is everything next to it
            X=thin(A,faces,hid)
        out.append(X.reshape(-1,15))
    D=np.concatenate(out); co,back=np.unique(D[:,:3],axis=0,return_inverse=True)
    me.clear_geometry(); me.from_pydata(co.tolist(),[],back.reshape(-1,3).tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    def put(layer,a,x): layer.data.foreach_set(a,x.astype('f').ravel())
    put(me.uv_layers.new(name='uv'),'uv',D[:,13:]); put(me.color_attributes.new('col','FLOAT_COLOR','CORNER'),'color',D[:,6:10]); put(me.attributes.new('_LAMP','FLOAT_VECTOR','CORNER'),'vector',D[:,10:13])
    me.update(); me.normals_split_custom_set(D[:,3:6].tolist()); me.color_attributes.active_color=me.color_attributes['col']; me.color_attributes.render_color_index=0
    print('WALLS',sum(len(f)-2 for f in F),'triangles thinned to',len(me.polygons),round(time.time()-t0),'s')
