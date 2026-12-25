"""Bakes the night lamps' light, with the shadows they cast, into the vertices as `_LAMP` (linear r,g,b).
The lamps come from site/lamps.js, and the sum is the one `nightTone` in site/shaders.js used to do for every pixel."""
import json, os, subprocess, time
import bpy, bmesh
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
SITE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','site')
LONG=.22                                       # metres: flat faces are split until no edge is longer
SOFT=.13                                       # radius of a lamp's flame: how soft its shadows are
LEAK=.32                                       # how much light still reaches a place in shadow, off the walls
FINE=('fringe','cord','cord2','cable1','cable2','cable3','herb','gold','paper')  # too thin or small to cast a readable shadow

def lamps_and_materials():
    js=("import {NIGHT} from '%s/lamps.js'; import {MATS} from '%s/materials.js'; console.log(JSON.stringify([NIGHT,MATS]))"%((('file://'+os.path.abspath(SITE)),)*2))
    return json.loads(subprocess.run(['node','--input-type=module','-e',js],check=True,capture_output=True,text=True).stdout)

def split_long_faces(me):
    """more vertices on big flat faces, so there is somewhere to keep a shadow. Smooth faces are left alone: their normals would change"""
    bm=bmesh.new(); bm.from_mesh(me)
    for _ in range(6):
        es=[e for e in bm.edges if e.calc_length()>LONG and e.link_faces and not any(f.smooth for f in e.link_faces)]
        if not es: break
        bmesh.ops.subdivide_edges(bm,edges=es,cuts=1,use_grid_fill=True)
    bm.to_mesh(me); bm.free()

def bake(objs):
    t0=time.time(); lamps,mats=lamps_and_materials(); rays=0
    glows=lambda n: mats[n][1] in(6,10,12); outside=lambda n: n.startswith('o_')
    inside=[o for o in objs if not outside(o.name) and not glows(o.name)]
    for o in inside:
        if o.name!='dark': split_long_faces(o.data)   # nobody sees the backing
    vs=[];fs=[]
    for o in inside:
        if o.name in FINE: continue
        k=len(vs); vs+=[v.co.copy() for v in o.data.vertices]; fs+=[[k+i for i in p.vertices] for p in o.data.polygons]
    tree=BVHTree.FromPolygons(vs,fs); hit=tree.ray_cast
    g=[V((x,y,z)).normalized() for x in(-1,1) for y in(-1,1) for z in(-1,1)]   # points on the flame
    for o in inside:
        me=o.data; n=len(me.loops); nor=np.empty(n*3,'f'); me.corner_normals.foreach_get('vector',nor); nor=nor.reshape(-1,3)
        vi=np.empty(n,'i'); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',co); pos=co.reshape(-1,3)[vi]
        key,back=np.unique(np.round(np.hstack([pos,nor]),3),axis=0,return_inverse=True); back=back.ravel(); P=key[:,:3].astype('d'); N=key[:,3:].astype('d')
        _,kind,*opt=mats[o.name]; two=bool(kind==4 or (opt and opt[0].get('two'))); out=np.zeros((len(key),3))
        for at,colour,reach in lamps:
            L=np.array(at)-P; d=np.linalg.norm(L,axis=1); cs=(L*N).sum(1)/np.maximum(d,1e-6); side=np.where(two&(cs<0),-1.,1.); cs=cs*side
            f=1/(1+d*d/(reach*reach)); w=np.clip(cs*.75+.25,0,1)*f*f*2.4; vis=np.ones(len(P)); stop=.26 if at[2]>2 else .12
            for i in np.nonzero(w>.012)[0]:
                p=V(P[i]+N[i]*side[i]*.015); s=0
                for q in g:
                    e=V((at[0]+q[0]*SOFT,at[1]+q[1]*SOFT,at[2]+q[2]*SOFT))-p; l=e.length; rays+=1
                    s+= l<=stop or hit(p,e,l-stop)[0] is None
                vis[i]=LEAK+(1-LEAK)*s/len(g)
            out+=(w*vis)[:,None]*np.array(colour)
        a=me.attributes.new('_LAMP','FLOAT_VECTOR','CORNER'); a.data.foreach_set('vector',np.minimum(out,4)[back].astype('f').ravel())
    print('LAMPLIGHT',rays,'rays',round(time.time()-t0),'s')
