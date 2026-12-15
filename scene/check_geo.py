"""Fast geometry & winding sanity check for scene/build.py (runs in ~5 s, no Cycles bake or disk writes).

Run: .venv-blender/bin/python scene/check_geo.py

Checks:
  1. Every prism() outline is counter-clockwise (signed 2D area > 0).
  2. Every closed manifold primitive (and multi-part (mat, pid) solid) has consistent half-edge
     orientation and positive signed volume (outward normals).
  3. Every emitted material name exists in site/materials.js.
  4. Multi-camera BVH raycast from home and all station cameras flags any single-sided face
     whose first-hit normal faces away from the camera (backface visible).
"""
import collections
import math
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

import bpy
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon
import geo


def parse_materials():
    text = open(os.path.join(ROOT, "site/materials.js"), encoding="utf-8").read()
    mats = {}
    for m in re.finditer(r"(\w+)\s*:\s*\[\s*\"[^\"]+\"\s*,\s*(\d+)\s*(?:,\s*\{([^}]*)\})?\s*\]", text):
        name, kind, opts = m.group(1), int(m.group(2)), m.group(3) or ""
        two = kind == 4 or bool(re.search(r"\btwo\s*:\s*1\b", opts))
        mats[name] = (kind, two)
    return mats


def parse_cameras():
    text = open(os.path.join(ROOT, "site/stations.js"), encoding="utf-8").read()
    cams = {"home": (V((-0.1, -5.0, 1.75)), V((0.12, 0.0, 1.62)), 50.0)}
    num = r"[-+]?(?:\d+\.?\d*|\.\d+)"
    vec = rf"\[\s*({num})\s*,\s*({num})\s*,\s*({num})\s*\]"
    pat = rf"(\w+)\s*:\s*\{{[^}}]*eye\s*:\s*{vec}[^}}]*at\s*:\s*{vec}"
    for m in re.finditer(pat, text):
        eye = V((float(m.group(2)), float(m.group(3)), float(m.group(4))))
        at = V((float(m.group(5)), float(m.group(6)), float(m.group(7))))
        cams[m.group(1)] = (eye, at, 52.0)
    return cams


def caller_loc():
    parts = []
    fr = sys._getframe(2)
    while fr is not None:
        fn = os.path.basename(fr.f_code.co_filename)
        if fn in ("props.py", "build.py"):
            parts.append(f"{fn}:{fr.f_lineno}")
            if fn == "build.py":
                break
        fr = fr.f_back
    return " <- ".join(parts) or "unknown"


def face_tris(verts, f):
    """Return list of (i0, i1, i2) triangles for face f, using ear-clipping for concave n-gons."""
    n = len(f)
    if n < 3:
        return ()
    if n == 3:
        return ((f[0], f[1], f[2]),)
    if n == 4:
        return ((f[0], f[1], f[2]), (f[0], f[2], f[3]))
    # Properly tessellate n-gons (handles concave polygons like shelf brackets and wrench)
    pts = [V(verts[i]) for i in f]
    tris = tessellate_polygon([pts])
    if not tris:
        return tuple((f[0], f[i], f[i + 1]) for i in range(1, n - 1))
    # Ensure tessellated triangles match polygon's Newell normal
    nn = V((0.0, 0.0, 0.0))
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        nn.x += (a.y - b.y) * (a.z + b.z)
        nn.y += (a.z - b.z) * (a.x + b.x)
        nn.z += (a.x - b.x) * (a.y + b.y)
    out = []
    for t in tris:
        a, b, c = pts[t[0]], pts[t[1]], pts[t[2]]
        tn = (b - a).cross(c - a)
        if tn.dot(nn) < 0:
            out.append((f[t[0]], f[t[2]], f[t[1]]))
        else:
            out.append((f[t[0]], f[t[1]], f[t[2]]))
    return out


def check_manifold(verts, faces):
    """Weld seam vertices by 1e-5 m; return (status, vol) where status is 'open', 'non_orientable', or 'closed'."""
    vmap = {}
    wverts = []
    remap = []
    for p in verts:
        key = (round(p[0] * 1e5), round(p[1] * 1e5), round(p[2] * 1e5))
        idx = vmap.get(key)
        if idx is None:
            idx = len(wverts)
            vmap[key] = idx
            wverts.append((float(p[0]), float(p[1]), float(p[2])))
        remap.append(idx)

    edges = collections.Counter()
    wfaces = []
    for f in faces:
        wf = []
        for i in f:
            ri = remap[i]
            if not wf or wf[-1] != ri:
                wf.append(ri)
        if len(wf) > 1 and wf[0] == wf[-1]:
            wf.pop()
        if len(wf) < 3:
            continue
        wfaces.append(wf)
        n = len(wf)
        for i in range(n):
            a, b = wf[i], wf[(i + 1) % n]
            if a != b:
                edges[(a, b)] += 1

    if not wfaces:
        return "open", 0.0

    bad_orient = False
    for (a, b), c in edges.items():
        opp = edges.get((b, a), 0)
        if c + opp != 2:
            return "open", 0.0
        if c != 1 or opp != 1:
            bad_orient = True
    if bad_orient:
        return "non_orientable", 0.0

    # Compute signed volume in float64 relative to wverts[0] to avoid precision loss on mm-scale parts
    ox, oy, oz = wverts[0]
    vol = 0.0
    for wf in wfaces:
        for i0, i1, i2 in face_tris(wverts, wf):
            ax, ay, az = wverts[i0][0] - ox, wverts[i0][1] - oy, wverts[i0][2] - oz
            bx, by, bz = wverts[i1][0] - ox, wverts[i1][1] - oy, wverts[i1][2] - oz
            cx, cy, cz = wverts[i2][0] - ox, wverts[i2][1] - oy, wverts[i2][2] - oz
            vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6.0
    return "closed", vol


# Known intentional open-shell backfaces visible from some angles (e.g. inside mouth of open ceramic pots)
ALLOW_BACKFACE = {
    ("potA", "props.py:20"),
    ("potB", "props.py:20"),
    ("potC", "props.py:20"),
}


def main():
    t0 = time.time()
    mats = parse_materials()
    cams = parse_cameras()
    issues = []

    emitted = []       # list of (mat, pid, loc, world_verts, local_faces)
    prism_issues = []

    orig_prism = geo.prism
    orig_emit = geo.emit

    def hooked_prism(mat, poly, *a, **kw):
        area = sum(
            poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1]
            for i in range(len(poly))
        ) / 2.0
        if area < -1e-9:
            prism_issues.append((mat, area, caller_loc()))
        return orig_prism(mat, poly, *a, **kw)

    def hooked_emit(mat, verts, faces, uvs, smooth=False, m=None, pid=None, tint=None):
        b = geo.B.setdefault(mat, geo.Bucket())
        v0 = len(b.v)
        f0 = len(b.f)
        loc = caller_loc()
        res = orig_emit(mat, verts, faces, uvs, smooth=smooth, m=m, pid=pid, tint=tint)
        wverts = b.v[v0:]
        lfaces = [[idx - v0 for idx in f] for f in b.f[f0:]]
        col_pid = b.col[len(b.col) - 1][0] if b.col else None
        emitted.append((mat, col_pid, loc, wverts, lfaces))
        return res

    geo.prism = hooked_prism
    geo.emit = hooked_emit
    geo.build = lambda *a, **k: []

    build_path = os.path.join(HERE, "build.py")
    src = open(build_path, encoding="utf-8").read().split("objs=build(")[0]
    sys.argv = [build_path, "--no-ao"]
    exec(compile(src, build_path, "exec"), {"__file__": build_path, "__name__": "__main__"})

    # 1. prism() CCW check
    for mat, area, loc in sorted(set(prism_issues)):
        issues.append(f"PRISM_CW       {mat:10s} area={area:+.6f}  at {loc}")

    # 2. Unknown material names
    for mat in sorted(geo.B):
        if mat not in mats:
            issues.append(f"UNKNOWN_MAT    {mat}")

    # 3. Closed-solid signed volume & orientation (per-emit AND grouped by (mat, pid))
    bad_solids = set()
    groups = collections.defaultdict(lambda: ([], [], None))
    for mat, pid, loc, wverts, lfaces in emitted:
        status, vol = check_manifold(wverts, lfaces)
        if status == "non_orientable":
            bad_solids.add(f"NON_ORIENTABLE {mat:10s} at {loc}")
        elif status == "closed":
            if vol < -1e-12:
                bad_solids.add(f"INVERTED_SOLID {mat:10s} vol={vol:+.9f}  at {loc}")
        elif pid is not None:
            gv, gf, gloc = groups[(mat, pid)]
            off = len(gv)
            gv.extend(wverts)
            gf.extend([[i + off for i in f] for f in lfaces])
            if gloc is None:
                groups[(mat, pid)] = (gv, gf, loc)

    for (mat, pid), (gv, gf, gloc) in groups.items():
        if len(gf) < 4:
            continue
        status, vol = check_manifold(gv, gf)
        if status == "non_orientable":
            bad_solids.add(f"NON_ORIENTABLE {mat:10s} (grouped) at {gloc}")
        elif status == "closed" and vol < -1e-12:
            bad_solids.add(f"INVERTED_SOLID {mat:10s} (grouped) vol={vol:+.9f}  at {gloc}")

    issues.extend(sorted(bad_solids))

    # 4. Multi-camera single-sided backface BVH raycast
    all_verts = []
    all_tris = []
    tri_meta = []  # (mat, normal, loc)
    for mat, pid, loc, wverts, lfaces in emitted:
        off = len(all_verts)
        all_verts.extend(wverts)
        for f in lfaces:
            for i0, i1, i2 in face_tris(wverts, f):
                v0, v1, v2 = V(wverts[i0]), V(wverts[i1]), V(wverts[i2])
                n = (v1 - v0).cross(v2 - v0)
                if n.length_squared < 1e-14:
                    continue
                n.normalize()
                all_tris.append((off + i0, off + i1, off + i2))
                tri_meta.append((mat, n, loc))

    bvh = BVHTree.FromPolygons(all_verts, all_tris)
    bf_hits = collections.defaultdict(lambda: [0, None, set()])
    W_RAYS, H_RAYS = 96, 54
    aspect = 16.0 / 9.0
    for cname, (eye, at, fov_deg) in cams.items():
        fwd = (at - eye).normalized()
        right = fwd.cross(V((0.0, 0.0, 1.0))).normalized()
        up = right.cross(fwd).normalized()
        half_h = math.tan(math.radians(fov_deg) * 0.5)
        half_w = half_h * aspect
        for iy in range(H_RAYS):
            sy = (1.0 - 2.0 * (iy + 0.5) / H_RAYS) * half_h
            for ix in range(W_RAYS):
                sx = (2.0 * (ix + 0.5) / W_RAYS - 1.0) * half_w
                d = (fwd + right * sx + up * sy).normalized()
                hit, _hn, idx, dist = bvh.ray_cast(eye, d, 40.0)
                if idx is None:
                    continue
                mat, n, loc = tri_meta[idx]
                _, two = mats.get(mat, (0, False))
                if two:
                    continue
                if n.dot(d) > 0.02:
                    head = loc.split(" <- ")[0]
                    if (mat, head) in ALLOW_BACKFACE:
                        continue
                    rec = bf_hits[(mat, loc)]
                    rec[0] += 1
                    if rec[1] is None:
                        rec[1] = (round(hit.x, 3), round(hit.y, 3), round(hit.z, 3))
                    rec[2].add(cname)

    for (mat, loc), (cnt, pt, cset) in sorted(bf_hits.items(), key=lambda kv: -kv[1][0]):
        issues.append(f"BACKFACE_RAY   {mat:10s} hits={cnt:4d}  cams={','.join(sorted(cset))}  at {loc}  sample={pt}")

    dt = time.time() - t0
    print(f"CHECKED {len(emitted)} emits, {len(all_tris)} tris across {len(cams)} cameras in {dt:.2f}s")
    if issues:
        for line in issues:
            print("  FAIL ", line)
        print(f"{len(issues)} issue(s) found")
        sys.exit(1)
    print("all ok")


if __name__ == "__main__":
    main()
