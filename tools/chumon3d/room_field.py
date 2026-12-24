"""野原と店の玄関（sc01・sc02・sc10）。python3 room_field.py OUT [--look 名前 幅 高さ | --bake | --meta]
歩きだしは (0,1.25)。扉の面は y=16。絵は field_tex.py で作る。"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit, random
import numpy as np
from mathutils.geometry import tessellate_polygon
from scipy.interpolate import PchipInterpolator
random.seed(12); rng = np.random.default_rng(12)
L = 16.0
reset()
R90 = Matrix.Rotation(-math.pi / 2, 4, 'X')                      # +Z を +Y（手前）へ倒す
T = lambda x, y, z: Matrix.Translation((x, y, z))
RZ = lambda d: Matrix.Rotation(math.radians(d), 4, 'Z')

# ---------- 質感 ----------
brick = mat('fbrick', 'fd_brick', size=1.36, rough=.85)
stone = mat('fstone', 'fd_stone', size=1.1, rough=.9)
rock = mat('frock', 'fd_stone', size=1.6, rough=.95)
wstone = mat('fwstone', 'fd_brick2', size=1.2, rough=.85)
roof = mat('froof', 'fd_roofmetal', size=1.5, rough=.5)
trimm = mat('ftrim', 'fd_trim', size=.8, rough=.55)              # 赤紫がかった柱・窓わく
green = mat('fgreen', 'fd_greenwood', size=.9, rough=.5)
gold = mat('fbrass', 'm_gold', size=.35, rough=.3)
iron = mat('fbronze', 'm_darkwood', size=.5, rough=.38)
redbr = mat('fredbrick', 'fd_redbrick', size=1.2, rough=.9)
soffit = mat('fsoffit', 'm_creamwood', size=.9, rough=.7)
pathm = mat('fpath', 'fd_path', size=2.3, rough=1)
ground = mat('fground', 'fd_ground', size=2.6, rough=1)
bark = mat('fbark', 'fd_bark', size=.62, rough=.95)
edge = mat('fedge', alpha='fd_edge', rough=1)
glassd = mat('glassdoor', alpha='fd_glass', rough=.08)
lace = mat('lacebay', alpha='lace', rough=.95); INFO['lacebay'].pop('cloth', None)
lampgl = mat('lampglass', color='#ffc163', rough=.3, emit='#ff9a2e', emit_strength=.95, two_sided=True)
globegl = mat('globeglass', color='#ffe28a', rough=.25, emit='#ffc13c', emit_strength=1.05)
flame = mat('bulbflame', color='#fff0c0', emit='#ffe6a0', emit_strength=3.)
hole = mat('hole', color='#120c10', rough=1)
UNLIT = []


def unlit(name, file, alpha=False, cut=False, k=1., repeat=False, order=None):
    """光を受けない1枚絵。cut=ぬき型（深度を書く草木）"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(TEX, file), check_existing=True)
    if not repeat: t.extension = 'EXTEND'
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
    nt.links.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = k
    if alpha or cut: nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    m.use_backface_culling = False; m['size'] = 1.
    d = {'tex': os.path.splitext(file)[0] + '.webp', 'rough': 1, 'repeat': repeat, 'unlit': k, 'two': 1}
    if alpha or cut: d['alpha'] = 1
    if cut: d['cut'] = 1
    if order is not None: d['order'] = order
    INFO[name] = d; kit._mats[name] = m; UNLIT.append(m); return m


# ---------- 小さな道具 ----------
def raw(name, v, f, m, M=I4, sharp=None, smooth=True, uvs=None, recalc=False):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in v]; ul = bm.loops.layers.uv.new('UVMap') if uvs else None
    for q in f:
        fc = bm.faces.new([vs[i] for i in q])
        if uvs:
            for lp, i in zip(fc.loops, q): lp[ul].uv = uvs[i]
    if recalc: bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = kit._obj(name, bm, m, M, smooth=smooth, uv=None if uvs else 'world')
    if sharp: o.data.set_sharp_from_angle(angle=math.radians(sharp))
    return o


def rail(name, pts, prof, m, M=I4, closed=False, sharp=40):
    """XZ 平面の線 pts に沿って、断面 prof [(線の左へ, 手前 +Y へ)...]（ぐるりと閉じた形）を伸ばす"""
    P = [Vector((p[0], 0, p[1])) for p in pts]; n = len(P); k = len(prof); v = []; uv = []; run = 0; size = m.get('size', 1.)
    acc = [0]
    for a, b in zip(prof, prof[1:] + prof[:1]): acc.append(acc[-1] + math.dist(a, b))
    idx = list(range(n)) + ([0] if closed else [])
    for c, i in enumerate(idx):
        a = P[i] - P[i - 1] if (closed or i) else P[1] - P[0]; b = P[(i + 1) % n] - P[i] if (closed or i < n - 1) else P[-1] - P[-2]
        a.normalize(); b.normalize(); na, nb = Vector((-a.z, 0, a.x)), Vector((-b.z, 0, b.x)); q = na + nb; q = q / max(.35, q.dot(na))
        if c: run += (P[i] - P[idx[c - 1]]).length
        for j in range(k + 1): o, y = prof[j % k]; v.append(tuple(P[i] + q * o + Vector((0, y, 0)))); uv.append((acc[j] / size, run / size))
    w = k + 1; f = [(c * w + j, (c + 1) * w + j, (c + 1) * w + j + 1, c * w + j + 1) for c in range(len(idx) - 1) for j in range(k)]
    if not closed: f += [tuple(range(k)), tuple((len(idx) - 1) * w + j for j in range(k))]
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in v]; ul = bm.loops.layers.uv.new('UVMap')
    for q in f:
        fc = bm.faces.new([vs[i] for i in q])
        for lp, i in zip(fc.loops, q): lp[ul].uv = uv[i]
    # 縫い目をとじてから向きをそろえる
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = kit._obj(name, bm, m, M, uv=None); o.data.set_sharp_from_angle(angle=math.radians(sharp)); return o


def plate(name, outer, holes, m, M=I4, y=0.):
    """穴のあいた平らな壁（XZ、+Y が表）"""
    loops = [[Vector((x, z, 0)) for x, z in l] for l in [outer] + holes]; pts = [p for l in loops for p in l]
    v = [(p.x, y, p.y) for p in pts]; f = []
    for t in tessellate_polygon(loops):
        a, b, c = (pts[i] for i in t)
        if abs((b - a).cross(c - a).z) < 1e-9: continue
        f.append(tuple(t) if (b - a).cross(c - a).z < 0 else tuple(t[::-1]))
    o = raw(name, v, f, m, M, smooth=False); return o


def strip(name, line, y0, y1, m, M=I4, flip=False, closed=False):
    """線 line [(x,z)...] を奥行き方向へ伸ばした面（窓や戸口の内のり）"""
    n = len(line); v = [(x, y, z) for x, z in line for y in (y0, y1)]; f = []
    for i in range(n if closed else n - 1): a, b = i * 2, ((i + 1) % n) * 2; f.append((a, b, b + 1, a + 1) if not flip else (a, a + 1, b + 1, b))
    o = raw(name, v, f, m, M); o.data.set_sharp_from_angle(angle=math.radians(35)); return o


def arc(cx, cz, r, a0, a1, n): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def arch_line(cx, w, z0, zs, n=16, d=0.): r = w / 2 + d; return [(cx - r, z0)] + arc(cx, zs, r, 180, 0, n) + [(cx + r, z0)]
HALF = lambda w, d: [(-w / 2, 0), (-w / 2, d * .7), (-w / 4, d), (w / 4, d), (w / 2, d * .7), (w / 2, 0)]


def picture(name, x0, x1, z0, z1, y, m, M=I4, poly=None, uv=(0, 0, 1, 1)):
    """長方形、または形 poly に切りぬいた絵"""
    poly = poly or [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    U = lambda x, z: (uv[0] + (x - x0) / (x1 - x0) * (uv[2] - uv[0]), uv[1] + (z - z0) / (z1 - z0) * (uv[3] - uv[1]))
    v = [(x, y, z) for x, z in poly]; return raw(name, v, [tuple(range(len(v)))[::-1]], m, M, smooth=False, uvs=[U(x, z) for x, z in poly])


def voussoirs(cx, zs, r, w, n, y0, d, m, M, a0=180, a1=0, key=False):
    """アーチの石。1つずつ角を落とす"""
    o = []
    for i in range(n):
        t0, t1 = [math.radians(a0 + (a1 - a0) * (i + u) / n) for u in (.03, .97)]; e = w * (1.35 if key and i == n // 2 else 1.) + (.018 if i % 2 else 0); q = d * (1.4 if key and i == n // 2 else 1.)
        ot = [(cx + rr * math.cos(t), zs + rr * math.sin(t)) for rr, t in ((r, t0), (r + e, t0), (r + e, t1), (r, t1))]
        o.append(extrude('vs', ot, q, m, M @ T(0, y0 + q / 2 - .004, 0), .012, 1))
    return o


def quoins(x, side, z0, z1, w, y0, d, m, M, h=.2):
    """縁の石を長短交互に積む。side=+1 なら x から右へ"""
    o = []; n = max(1, round((z1 - z0) / h)); h = (z1 - z0) / n
    for i in range(n):
        q = w * (1.25 if i % 2 else .95); a, b = sorted((x, x + side * q)); o.append(box('qn%d' % (i % 7), a, b, y0 - .004, y0 + d, z0 + i * h + .005, z0 + (i + 1) * h - .005, m, .012, M, seg=1))
    return o


# ---------- 道と地面 ----------
_px = PchipInterpolator([-14, -8, -3, 0, 1.4, 4.2, 7.0, 10.0, 12.6, 14.2, 17], [2.2, -.8, .5, 0, 0, -.88, -.1, .92, .42, 0, 0]); PX = lambda y: float(_px(y))
_pw = PchipInterpolator([-14, 0, 1.5, 4, 8, 12, 14, 17], [.8, 1.05, 1.0, .82, .80, .86, 1.15, 1.2]); PW = lambda y: float(_pw(y))
ssm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
def terrain(x, y):
    """地面の高さ。道と店のまわりは平ら、左右へゆるくうねる"""
    d = abs(x - PX(max(-14, min(17, y)))); q = ssm(12.5, 15.2, y); far = ssm(2.2, 11, d) * (1 - q) + max(ssm(8.5, 18, abs(x - 2)), ssm(24, 34, y)) * q
    w = .30 * math.sin(x * .23 + 1.1) + .25 * math.sin(y * .19 + x * .11) + .12 * math.sin(x * .61 - y * .37)
    return -.03 - .03 * ssm(14.2, 15.4, y) + far * (.34 + w * .55)


def field_ground():
    o = []; CY, RR = 14., 43.
    def axis(lo, hi, c0, c1, fine, grow):
        a = list(np.arange(c0, c1 + 1e-6, fine)); s = fine; q = c1
        while q < hi: s *= grow; q += s; a.append(min(q, hi))
        s = fine; q = c0
        while q > lo: s *= grow; q -= s; a.insert(0, max(q, lo))
        return a
    xs, ys = axis(-RR, RR, -3.2, 3.2, .4, 1.18), axis(CY - RR, CY + RR, -1, 17, .5, 1.18); v = []; f = []; W = len(ys)
    for x in xs:
        for y in ys:
            r = math.hypot(x, y - CY); k = min(1, RR / max(r, 1e-6)); X, Y = x * k, CY + (y - CY) * k; v.append((X, Y, terrain(X, Y)))
    for i in range(len(xs) - 1):
        for j in range(W - 1):
            if sum(math.hypot(xs[a], ys[b] - CY) >= RR for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))) < 4: f.append((i * W + j, (i + 1) * W + j, (i + 1) * W + j + 1, i * W + j + 1))
    o.append(raw('gr', v, f, ground))
    # 土の道
    Y = np.arange(-13.5, 18.01, .5); v = []; f = []; K = 6
    for y in Y:
        for k in range(K + 1): u = k / K * 2 - 1; v.append((PX(y) + u * PW(y), y, (-.004 + .006 * math.sin(y * 1.7 + u * 2)) * (1 - ssm(13, 14, y)) - .010 * ssm(13, 14, y) - .040 * ssm(14.8, 16.1, y)))
    for i in range(len(Y) - 1):
        for k in range(K): a = i * (K + 1) + k; f.append((a, a + 1, a + K + 2, a + K + 1))
    o.append(raw('path', v, f, pathm))
    # 草が土にかぶさるふち
    def fringe(line, z=.006, w=.42, out=.10):
        n = len(line); v = []; uv = []; run = 0; f = []
        for i, p in enumerate(line):
            p = Vector(p); d = (Vector(line[min(n - 1, i + 1)]) - Vector(line[max(0, i - 1)])).normalized(); q = Vector((-d.y, d.x))
            if i: run += (p - Vector(line[i - 1])).length
            a0 = p - q * (out + .30); a = p - q * out; b = p + q * (w - out); zz = z(p.y) if callable(z) else z; v += [(a0.x, a0.y, terrain(a0.x, a0.y) + .002), (a.x, a.y, zz + .002), (b.x, b.y, zz)]; uv += [(0, 0), (run / 1.68, .01), (run / 1.68, .99)]
        f = [(i * 3 + k, i * 3 + 3 + k, i * 3 + 4 + k, i * 3 + 1 + k) for i in range(n - 1) for k in (0, 1)]
        g = raw('fr', v, f[1::2], edge, uvs=uv); g2 = raw('fr2', v, f[::2], ground)
        for q in (g, g2):
            if q.data.polygons[0].normal.z < 0: q.data.flip_normals()
        return join('fr', [g, g2])
    q = np.arange(-13.5, 17.25, .45); fz = lambda y: .006 - .040 * ssm(14.8, 16.0, y); o.append(fringe([(PX(y) - PW(y), y) for y in q][::-1], fz)); o.append(fringe([(PX(y) + PW(y), y) for y in q], fz))
    # 店のあった所の、かわいた土（店が消えると見える）
    cp = [(2.0 + (6.4 + .5 * math.sin(3 * a) + .3 * math.sin(7 * a + 1)) * math.cos(a), 20.3 + (3.4 + .3 * math.sin(4 * a)) * math.sin(a)) for a in [2 * math.pi * i / 64 for i in range(64)]]
    o.append(raw('clear', [(x, y, -.052) for x, y in cp], [tuple(range(64))], pathm, smooth=False)); i0 = next(i for i, c in enumerate(cp) if c[1] < 18.5 and c[0] > .95 and cp[i - 1][0] <= .95); ln = [c for c in cp[i0:] + cp[:i0]]; ln = [c for c in ln if not (c[1] < 18.5 and -.95 < c[0] < .95)]; o.append(fringe(ln, -.036, .5, .06))
    return o


# ---------- 石 ----------
def boulder(x, y, r, seed, m=rock, sq=.72, z=None, sub=3):
    rs = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); fr = [(Vector((rs.uniform(-1, 1), rs.uniform(-1, 1), rs.uniform(-.6, 1))).normalized(), rs.uniform(.62, .92)) for _ in range(9)]
    for v in bm.verts:
        p = v.co.normalized(); k = 1.
        for n, d in fr:                                          # 平らに欠けた面
            c = p.dot(n)
            if c > .05: k = min(k, d / c * 1.02 + .02)
        k += .025 * math.sin(p.x * 9 + seed) * math.sin(p.y * 8 + p.z * 7); v.co = p * k
    sx, sy = rs.uniform(.9, 1.25), rs.uniform(.75, 1.05)
    o = kit._obj('bd', bm, m, T(x, y, (terrain(x, y) if z is None else z) + r * sq * .42) @ RZ(rs.uniform(0, 360)) @ Matrix.Diagonal((r * sx, r * sy, r * sq, 1))); o.data.set_sharp_from_angle(angle=math.radians(32)); return o


def field_static():
    o = []
    # 絵と同じく、道のわきに大小の石
    for i, (y, s, d, r) in enumerate(((2.3, 1, .34, .20), (3.0, 1, .42, .33), (3.35, 1, .95, .20), (4.9, -1, .28, .24), (5.45, -1, .36, .34), (5.75, -1, .95, .22), (7.6, 1, .30, .22), (7.95, 1, .72, .16), (8.9, -1, .30, .30), (9.5, -1, .28, .15), (11.4, 1, .28, .20), (11.9, -1, .30, .22), (1.0, -1, .50, .18), (-1.6, 1, .5, .3), (-3.2, -1, .4, .24))):
        x = PX(y) + s * (PW(y) + d); o.append(boulder(x, y, r, 31 + i, sub=3 if r > .25 else 2))
    for i, (x, y, r) in enumerate(((.42, 2.55, .075), (-.52, 3.1, .10), (-1.2, 4.3, .06), (-.15, 5.6, .085), (.5, 7.9, .07), (1.35, 9.4, .08), (.35, 10.8, .06), (.75, 12.3, .075))): o.append(boulder(x, y, r, 70 + i, sq=.34, z=-.014, sub=2))
    return o


def low_wall():
    o = []
    # 右手の低い石積み（2段。上の石は横長）
    rs = random.Random(5); wl = PchipInterpolator([1.55, 2.6, 4.5, 7, 10.5], [13.9, 14.25, 14.6, 14.75, 14.9])
    for row, (z, h) in enumerate(((-.06, .23), (.15, .19), (.325, .12))):
        x = 1.55 + row * .07
        while x < 10.4:
            w = rs.uniform(.22, .40) * (1.25 if row == 2 else 1); y = float(wl(x + w / 2)); dy = float(wl(min(10.4, x + w)) - wl(x)); a = math.degrees(math.atan2(dy, w)); d = rs.uniform(.15, .19) + (.02 if row == 2 else 0)
            b = box('ws%d' % rs.randrange(9), -w / 2 + .006, w / 2 - .006, -d, d, 0, h, rock, .045, T(x + w / 2, y, z) @ RZ(a + rs.uniform(-3, 3)) @ Matrix.Rotation(math.radians(rs.uniform(-2.5, 2.5)), 4, 'Y'), seg=1); o.append(b); x += w
    return o


SHRUBS = [(-2.75, 15.2, .95, 0), (-3.35, 15.75, 1.15, 1), (-4.9, 15.9, 1.0, 0), (-6.7, 16.1, 1.5, 1), (-7.6, 16.6, 1.7, 0), (2.72, 15.2, .85, 1), (3.15, 15.55, 1.2, 0), (4.1, 15.7, 1.25, 1), (5.0, 15.35, .9, 0), (8.2, 15.35, .85, 0), (9.0, 15.5, 1.05, 1), (10.2, 15.6, 1.2, 0), (11.4, 16.2, 1.5, 1)]
def shrub(x, y, w, sd):
    """丸く反った板を重ねた、赤い低木"""
    m = kit._mats['shrub']; h = w * .68; o = []
    for a, dy, k in ((0, -.16, 1.), (62, 0, .92), (-58, .0, .9), (8, .22, 1.05)):
        nu, nv = 6, 3; v = []; uv = []; f = []
        for i in range(nu + 1):
            for j in range(nv + 1):
                u, t = i / nu, j / nv; v.append(((u - .5) * w * k, dy * w * .8 + .28 * w * ((u - .5) * 2) ** 2 * .6 + .10 * w * t * t, -.05 + t * h * k)); uv.append(((1 - u) if sd else u, t))
        for i in range(nu):
            for j in range(nv): q = i * (nv + 1) + j; f.append((q, q + nv + 1, q + nv + 2, q + 1))
        o.append(raw('sh', v, f, m, T(x, y, terrain(x, y)) @ RZ(a), uvs=uv))
    return o


# ---------- 草（原型と置き場所） ----------
ATL = {'c': (.0078, .3672, .6016, .9922), 'p': (.6172, .3672, .9922, .9922), 'l': (.0078, .0898, .9922, .3516)}       # 草の絵の中の場所（左下・右上）
def bent(k, w, h, bend, a=0., dx=0., dy=0., flip=False, nv=5):
    m = kit._mats['grass']; u0, v0, u1, v1 = ATL[k]; v = []; uv = []; f = []
    for j in range(nv + 1):
        t = j / nv
        for u in (0, 1): v.append(((u - .5) * w, bend * t ** 1.8, h * (t - .10 * abs(bend) * t * t))); q = 1 - u if flip else u; uv.append((u0 + (u1 - u0) * q, v0 + (v1 - v0) * (.006 + t * .988)))
    for j in range(nv): f.append((j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2))
    return raw('gc', v, f, m, T(dx, dy, 0) @ RZ(a), uvs=uv)


def grass_protos():
    unlit('grass', 'bg_fd_grass.png', cut=True)
    g1 = join('field_grass_1', [bent('c', 1.50, 1.34, .22, 0, 0, -.12), bent('c', 1.45, 1.20, .20, 74, .05, .02, True), bent('l', 1.5, .74, -.16, -40, -.05, .16, nv=3), bent('l', 1.4, .62, .14, 28, .05, -.26, True, nv=3)])
    g2 = join('field_grass_2', [bent('p', 1.0, 1.60, .20, 6, 0, 0), bent('p', .92, 1.42, -.14, 48, .16, .08), bent('p', .98, 1.72, .12, -40, -.18, .06), bent('l', 1.3, .62, .1, 30, 0, .05, nv=3)])
    g3 = join('field_grass_3', [bent('l', .95, .30, .10, 0, 0, 0, nv=2), bent('l', .85, .27, -.08, 66, .04, .05, True, nv=2), bent('l', .8, .24, .08, -55, -.03, .08, nv=2)])
    for i, g in enumerate((g1, g2, g3)): g.location = (-4 + i * 4, 10, -30)
    return [g1, g2, g3]


def grass_list():
    """[x, y, 大きさ, 回転, 種類]。扉への見通しは低く、左右へ行くほど高い"""
    r = random.Random(77); out = []; pts = []
    clear = [(-7.0, 11.2, .5), (-1.95, 14.35, .45)] + [(PX(y) + q * (PW(y) + d), y, e + .22) for y, q, d, e in ((3.0, 1, .42, .33), (5.45, -1, .36, .34), (4.9, -1, .28, .24), (8.9, -1, .30, .30), (2.3, 1, .34, .20))]
    def ok(x, y, pad):
        if y > -14 and y < 16.2 and abs(x - PX(max(-14, min(17, y)))) < PW(max(-14, min(17, y))) + pad: return False
        if y > 13.5 and y < 15.1 and 1.2 < x < 10.8: return y < float(np.interp(x, [1.55, 2.6, 4.5, 7, 10.5], [13.9, 14.25, 14.6, 14.75, 14.9])) - .45
        if y > 14.7 and -6.6 < x < 11.4 and y < 24: return False                      # 店の中と前
        return not any(math.hypot(x - a, y - b) < c for a, b, c in clear)
    def put(x, y, s, k, gap):
        if k != 3 and any(math.hypot(x - a, y - b) < c for a, b, c in clear): return False
        if any((x - a) ** 2 + (y - b) ** 2 < (gap + g) ** 2 / 4 for a, b, g in pts): return False
        pts.append((x, y, gap)); out.append([round(x, 3), round(y, 3), round(s, 3), round(r.uniform(-.55, .55) * (1 if k != 3 else 5), 3), k]); return True
    def high(x, y):                                               # 草の背（m）。目の高さより低く、店の正面は見通せるように
        h = 1.46 - .052 * max(0, y); d = ssm(.9, 2.3, abs(x) - .15 * ssm(4, 10, y)); return max(.42, h * (.62 + .38 * d)) if y < 14.8 else (1.0 if x < 0 else .8)
    # 1) 道のふち: 低い草と、小さめの穂
    for side in (-1, 1):
        y = -6.
        while y < 14.2:
            put(PX(y) + side * (PW(y) + r.uniform(.04, .26)), y, r.uniform(.50, .95), 3, .16); y += r.uniform(.34, .7)
        y = -6.
        while y < 13.9:
            x = PX(y) + side * (PW(y) + r.uniform(.40, .62))
            if ok(x, y, .36): put(x, y, high(x, y) / 1.28 * r.uniform(.8, 1.0), 1, .42)
            y += r.uniform(.34, .5)
    # 2) 手前の大きな穂（絵の左右のすみ）
    for x, y, q in ((-2.25, 3.95, 1.12), (-2.75, 4.75, 1.18), (-2.05, 3.3, 1.02), (-3.3, 5.6, 1.12), (2.0, 3.75, 1.10), (2.6, 4.5, 1.2), (1.75, 3.05, .92), (3.3, 5.3, 1.15), (-1.62, 2.55, .82), (-2.15, 3.05, .98), (-2.75, 3.7, 1.06), (-1.75, 1.75, .80), (1.75, 2.25, .84), (2.25, 2.85, 1.0), (2.9, 3.7, 1.08), (2.2, 1.45, .95), (-2.5, 1.5, 1.0), (3.5, 5.0, 1.08), (-3.5, 5.0, 1.08), (-4.2, 6.4, 1.05), (4.4, 6.6, 1.05)):
        put(x, y, q, 2, .2)
    # 3) 野原いっぱい。まず道の近くをすき間なく、それから遠くを間をあけて
    def fill(n, pick_, gapf, kinds):
        for _ in range(n):
            if len(out) > 900: return
            x, y = pick_()
            if not ok(x, y, .50): continue
            h = high(x, y) * r.uniform(.86, 1.10); k = 2 if (h > .95 and r.random() < kinds) else 1; put(x, y, h / (1.30 if k == 1 else 1.5), k, gapf(x, y) * (1 if k == 1 else .7))
    fill(9000, lambda: (r.uniform(-6.2, 6.6), r.uniform(-1.5, 14.6)), lambda x, y: .56 + .035 * max(0, abs(x) - 2), .16)
    fill(6000, lambda: (r.uniform(-13, 14), r.uniform(-9, 24)), lambda x, y: .86 + .05 * max(0, abs(x) - 6), .16)
    return out


def grass_end():
    """店が消えたあと、店のあった所をかこむ草"""
    r = random.Random(9); o = []
    while len(o) < 175:
        x, y = r.uniform(-7, 12.5), r.uniform(15.2, 28); e = math.hypot((x - 2) / 6.9, (y - 20.3) / 3.8)
        if e < 1.0 or (abs(x) < 1.6 and y < 17) or any((x - q[0]) ** 2 + (y - q[1]) ** 2 < .5 for q in o): continue
        front = y < 17; o.append([round(x, 3), round(y, 3), round(r.uniform(.42, .6) if front else r.uniform(.75, 1.05), 3), round(r.uniform(-.5, .5), 3), 1 if r.random() < .8 or front else 2])
    return o


# ---------- 遠景 ----------
def backdrops():
    o = []; C = (0., 14.); mk = lambda n, f, **k: unlit(n, f, **k)
    def arcband(name, m, r, z0, z1, a0, a1, flip=False, seg=12):
        v = []; uv = []; f = []
        for i in range(seg + 1):
            u = i / seg; a = math.radians(a0 + (a1 - a0) * u)           # a: 正面(+Y)から右回り
            for j, z in enumerate((z0, z1 if not isinstance(z1, tuple) else z1[0] + (z1[1] - z1[0]) * u)): v.append((r * math.sin(a), r * math.cos(a), z)); uv.append((1 - u if flip else u, j))
        for i in range(seg): f.append((i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1))
        g = raw(name, v, f, m, uvs=uv, smooth=False); g.location = (*C, 0); return g
    # 空: 半球を4枚。絵は下から 58 度までに広げ、その上は天頂の色
    for q, hf in enumerate('abba'):                                      # 右半分は左右を返して、つなぎ目を消す
        m = kit._mats.get('backdrop_sky_' + hf) or mk('backdrop_sky_' + hf, f'bg_fd_sky_{hf}.jpg', order=-9); NU, NV = 10, 12; v = []; uv = []; f = []; fl = False
        for i in range(NU + 1):
            for j in range(NV + 1):
                a = math.radians(-90 + q * 90 + 90 * i / NU); e = math.radians(-6 + 96 * j / NV); d = math.degrees(e)
                v.append((44 * math.sin(a) * math.cos(e), 44 * math.cos(a) * math.cos(e), 44 * math.sin(e))); uv.append(((1 - i / NU) if q > 1 else i / NU, min(.997, max(.003, (d - 1) / 62))))
        for i in range(NU):
            for j in range(NV): k = i * (NV + 1) + j; f.append((k, k + NV + 1, k + NV + 2, k + 1))
        g = raw(f'field_sky_{q}', v, f, m, uvs=uv); g.location = (*C, 0); o.append(g)
    far, mid, near = mk('backdrop_far', 'bg_fd_far.png', alpha=True, order=-8), mk('backdrop_mid', 'bg_fd_mid.png', alpha=True, order=-7), mk('backdrop_near', 'bg_fd_near.png', alpha=True, order=-6)
    HF, HM = (15., 16.4, 15.5, 14.5, 15.5, 16.), (12.5, 15.0, 14.5, 11.0, 10.5, 12.0)                 # となりどうしの端の高さをそろえる
    for i in range(6): o.append(arcband(f'field_hill_far{i}', far, 42.5, -1.5, (HF[i], HF[(i + 1) % 6]), -26 + i * 60, 34 + i * 60, i % 2 == 1, 12))
    for i in range(6): o.append(arcband(f'field_hill_mid{i}', mid, 41, -1.5, (HM[i], HM[(i + 1) % 6]), -70 + i * 60, -10 + i * 60, i % 2 == 0, 12))
    for i in range(8): o.append(arcband(f'field_hill_near{i}', near, 39.5, -1.2, 4.4, i * 45 + 6, i * 45 + 51, i % 2 == 1, 9))
    # 遠くの穂の波（草の列の絵）。左右と奥、うしろに何重にも
    band = mk('backdrop_grass', 'bg_fd_band.png', cut=True, order=0); rr = random.Random(3); n = 0
    for r, h, k in ((13.5, 1.05, 9), (17, 1.25, 11), (21, 1.45, 13), (26, 1.75, 15), (32, 2.1, 16), (37.5, 2.5, 17)):
        ph = rr.uniform(0, 20)
        for i in range(k):
            a0, a1 = ph + i * 360 / k, ph + (i + 1) * 360 / k; pts = []; v = []; uv = []; f = []; fl = rr.random() < .5
            for s in range(7):
                a = math.radians(a0 + (a1 - a0) * s / 6 + .6); rad = r + .8 * math.sin(a * 5 + r); x, y = rad * math.sin(a), 8 + rad * math.cos(a); pts.append((x, y))
            if any(14.2 < y < 25 and -8.2 < x < 13 or abs(x) < 3 and -14 < y < 0 and r < 14 for x, y in pts): continue
            for s, (x, y) in enumerate(pts): z = terrain(x, y) - .06; v += [(x, y, z), (x, y, z + h * (1 + .08 * math.sin(s * 2 + r)))]; uv += [((1 - s / 6 if fl else s / 6), .01), ((1 - s / 6 if fl else s / 6), .995)]
            f = [(s * 2, s * 2 + 2, s * 2 + 3, s * 2 + 1) for s in range(6)]; o.append(raw(f'bnd{n}', v, f, band, uvs=uv, smooth=False)); n += 1
    b = [q for q in o if q.name.startswith('bnd')]; o = [q for q in o if not q.name.startswith('bnd')] + [join('field_grass_far', b)]
    return o


# ---------- 店 ----------
MF = Matrix(((1, 0, 0, 0), (0, -1, 0, L), (0, 0, 1, 0), (0, 0, 0, 1)))       # x=右, y=手前, z=上（絵を見る人から）
MW = MF @ T(0, -.70, 0)                                                      # 左右の棟の壁（0.7 奥）
GLOW = []                                                                   # 窓の明かり（べつの部品）


def arch_window(cx, w, z0, zs, M, img, name, bars=2, rows=3, stones=9, uv=(0, 0, 1, 1), sill=True, depth=.13):
    """上が丸い窓。石のふち・木のわく・桟・中の明かり"""
    o = []; r = w / 2
    o += voussoirs(cx, zs, r, .17, stones, 0, .045, wstone, M, key=True) + quoins(cx - r, -1, z0, zs, .17, 0, .040, wstone, M) + quoins(cx + r, 1, z0, zs, .17, 0, .040, wstone, M)
    ln = arch_line(cx, w, z0, zs); o.append(strip('rv', ln, -depth, .03, wstone, M, True))
    f = .05; o.append(rail('wf', [(cx - r + f / 2, z0 + f / 2)] + arc(cx, zs, r - f / 2, 180, 0, 16) + [(cx + r - f / 2, z0 + f / 2)], [(-f / 2, 0), (-f / 2, .035), (-f / 4, .05), (f / 4, .05), (f / 2, .035), (f / 2, 0)], trimm, M @ T(0, -depth, 0), True))
    b = lambda *c: o.append(box('wb%d' % len(o), *c, trimm, .006, M, seg=1))
    for i in range(1, bars): x = cx - r + w * i / bars; b(x - .014, x + .014, -depth, -depth + .034, z0, zs)
    for i in range(1, rows + 1): z = z0 + (zs - z0) * i / rows; k = .022 if i == rows else .013; b(cx - r + .02, cx + r - .02, -depth, -depth + .036, z - k, z + k)
    o.append(rail('wh', arc(cx, zs, r * .42, 180, 0, 10), HALF(.026, .034), trimm, M @ T(0, -depth, 0)))
    for a in (45, 90, 135): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); o.append(rail('wr', [(cx + r * .42 * c, zs + r * .42 * s), (cx + (r - .03) * c, zs + (r - .03) * s)], HALF(.026, .034), trimm, M @ T(0, -depth, 0)))
    if sill: o.append(box('sill', cx - r - .16, cx + r + .16, -.02, .11, z0 - .09, z0, stone, .02, M))
    GLOW.append(picture('glow', cx - r, cx + r, z0, zs + r, -depth - .02, kit._mats[img], M, arch_line(cx, w, z0, zs), uv)); return o


def finial(m, M, s=1.):
    return lathe('fin', [(.0001, .62), (.012, .60), (.030, .52), (.022, .44), (.016, .40), (.055, .36), (.070, .31), (.055, .26), (.026, .23), (.026, .17), (.060, .14), (.075, .10), (.060, .06), (.085, .03), (.11, 0), (.11, -.10)], m, M @ Matrix.Scale(s, 4), 16)


def roofface(poly, eave, m, step=.52, rib=True, name='rf'):
    """板金の屋根の1面。poly は 3D の角、eave=(a,b) は軒の線。軒に直角のはぜを立てる"""
    a, b = Vector(eave[0]), Vector(eave[1]); P = [Vector(p) for p in poly]; u = (b - a).normalized(); n = (P[1] - P[0]).cross(P[2] - P[0]).normalized(); n = n if n.z > 0 else -n; w = n.cross(u); size = m.get('size', 1.)
    if w.z < 0: w = -w
    q = [((p - a).dot(u), (p - a).dot(w)) for p in P]; bm = bmesh.new(); ul = bm.loops.layers.uv.new('UVMap'); vs = [bm.verts.new(p) for p in P]; f = bm.faces.new(vs)
    for lp, c in zip(f.loops, q): lp[ul].uv = (c[0] / size, c[1] / size)
    f.normal_update()
    if f.normal.dot(n) < 0: f.normal_flip()
    o = [kit._obj(name, bm, m, smooth=False, uv=None)]
    if rib:
        lo, hi = min(c[0] for c in q), max(c[0] for c in q); k = max(1, round((hi - lo) / step)); X = Matrix(((*u, 0), (*w, 0), (*n, 0), (0, 0, 0, 1))).transposed(); X.translation = a
        for i in range(1, k):
            s = lo + (hi - lo) * i / k; ys = []
            for c, d in zip(q, q[1:] + q[:1]):
                if (c[0] - s) * (d[0] - s) < 0: ys.append(c[1] + (d[1] - c[1]) * (s - c[0]) / (d[0] - c[0]))
            if len(ys) >= 2 and max(ys) - min(ys) > .1: o.append(box('rib%d' % (i % 5), s - .014, s + .014, min(ys), max(ys), -.005, .036, m, .008, X, 'y', 1))
    return o


def lantern(name, x, z, M=MF, s=1.):
    """六角の壁ランプ。腕に吊り下がる。原点は吊り金具"""
    o = []; K = M @ T(x, 0, z) @ Matrix.Scale(s, 4)
    # 壁の受け板と、くるりと巻いた腕
    pl = [(-.045, -.30), (-.022, -.33), (0, -.375), (.022, -.33), (.045, -.30), (.032, -.24), (.045, -.14), (.055, -.10), (.032, -.06), (.022, .0), (0, .03), (-.022, 0), (-.032, -.06), (-.055, -.10), (-.045, -.14), (-.032, -.24)]
    arm = [extrude('lpl', pl, .022, iron, K @ T(0, .010, 0), .006)]
    arm.append(tube('larm', [(0, .02, -.26), (0, .045, -.20), (0, .05, -.05), (0, .045, .10), (0, .05, .20)] + [(0, .115 - .068 * math.cos(math.radians(t)), .20 + .085 * math.sin(math.radians(t))) for t in range(15, 181, 15)] + [(0, .183, .165)], .0125, iron, K, 8))
    arm.append(tube('lcurl', [(0, .05 + .05 * (1 - t / 14) * math.sin(t * .62), -.115 + .05 * (1 - t / 14) * math.cos(t * .62) + .003 * t) for t in range(13)], .008, iron, K, 6)); arm.append(lathe('lkn', [(.0001, .03), (.014, .022), (.02, .008), (.014, -.006), (.0001, -.016)], iron, K @ T(0, .05, -.275), 12))
    for a, b in ((-.11, 0), (-.29, 0)): arm.append(lathe('lsc', [(.0001, .007), (.007, .005), (.009, 0)], gold, K @ T(0, .021, a) @ R90, 8))
    C = K @ T(0, .183, 0); hx = lambda pr, m, ph=30, n='lh': kit._mats and lathe(n, pr, m, C @ RZ(ph), 6)
    o.append(tube('lring', [(.017 * math.cos(t * math.pi / 5), 0, .148 + .017 * math.sin(t * math.pi / 5)) for t in range(10)], .004, iron, C, 4, True))
    o.append(lathe('ltop', [(.0001, .135), (.010, .130), (.014, .118), (.008, .108), (.020, .100), (.026, .090), (.018, .080), (.018, .070), (.045, .064), (.052, .054), (.044, .046)], iron, C, 16))
    o.append(hx([(.040, .050), (.066, .034), (.098, -.002), (.128, -.022), (.134, -.034), (.126, -.040), (.112, -.040)], iron, n='lcap'))
    o.append(hx([(.110, -.040), (.112, -.052), (.106, -.056)], iron)); g = hx([(.104, -.054), (.066, -.262)], lampgl, n='lgl'); [setattr(p, 'use_smooth', False) for p in g.data.polygons]; o.append(g)
    for i in range(6):
        a = math.radians(60 * i + 30); c, d = math.cos(a), math.sin(a); o.append(tube('lbar', [(.106 * c, .106 * d, -.052), (.068 * c, .068 * d, -.264)], .0062, iron, C, 4))
    o.append(hx([(.060, -.256), (.082, -.260), (.084, -.272), (.070, -.282), (.052, -.292), (.030, -.300), (.0001, -.300)], iron)); o.append(lathe('lbot', [(.022, -.298), (.028, -.310), (.016, -.322), (.024, -.334), (.024, -.344), (.010, -.354), (.0001, -.366)], iron, C, 14))
    o.append(lathe('lfl', [(.0001, -.100), (.010, -.112), (.024, -.150), (.026, -.185), (.016, -.225), (.012, -.262)], flame, C, 12))
    hook = C @ Vector((0, 0, .165)); return arm, join(name, o, hook)


# --- 扉 ---
def leaf_door(side):
    """side=-1 左 / +1 右。蝶番は x=±0.90。絵の扉: 緑の框、金のふち、金の唐草、長い取っ手"""
    X = lambda u: side * (.90 - u); o = []; YC = -.06; t = .05; TOP = 2.392; g = .004; W = .896          # u: 蝶番からの距離
    def B(u0, u1, y0, y1, z0, z1, gr, m=green, bv=.005): a, b = sorted((X(u0), X(u1))); o.append(box('dl%d%d' % (len(o), side), a, b, y0, y1, z0, z1, m, bv, MF, gr))
    y0, y1 = YC - t / 2, YC + t / 2; s0, s1 = .118, .772                                               # ガラスの左右
    B(g, s0, y0, y1, .010, TOP, 'z'); B(s1, W, y0, y1, .010, TOP, 'z')
    for a, b in ((.010, .20), (.605, .745), (2.225, TOP)): B(s0, s1, y0, y1, a, b, 'x')
    B(s0, s1, YC - .010, YC + .010, .19, .62, 'x', bv=0); B(s0 + .045, s1 - .045, YC - .017, YC + .017, .245, .560, 'x', bv=.012)
    rect = lambda u0, u1, z0, z1: [(X(u0), z0), (X(u1), z0), (X(u1), z1), (X(u0), z1)]
    G = [(-.010, -.004), (-.012, .004), (-.006, .009), (-.002, .006), (.004, .012), (.011, .012), (.014, .006), (.014, -.004)]
    for sd in (1, -1):                                             # 金のふち（両面）
        K = MF @ T(0, YC, 0) @ Matrix.Diagonal((1, sd, 1, 1)) @ T(0, t / 2 - .002, 0)
        for r in (rect(s0, s1, .745, 2.225), rect(s0, s1, .20, .605)): o.append(rail('gm', r, G, gold, K, True))
    # 金の唐草: 絵の左の扉（ガラス 288..706 × 25..768 px）から写した線
    PXX = lambda p: (X(s0 + (p[0] - 288) / 418 * (s1 - s0)), 2.225 - (p[1] - 25) / 743 * 1.48)
    def curl(pts, r=.0062, rad=None, sub=3):
        P = [Vector((*PXX(p), 0)) for p in pts]; q = []; n = len(P)
        for i in range(n - 1):
            a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(n - 1, i + 2)]
            for k in range(sub): w = k / sub; q.append(.5 * ((2 * b) + (c - a) * w + (2 * a - 5 * b + 4 * c - d) * w * w + (3 * b - a - 3 * c + d) * w ** 3))
        q.append(P[-1]); m = len(q); ra = [.45 + .75 * math.sin(math.pi * min(1, max(0, i / (m - 1)))) ** .5 for i in range(m)]
        o.append(tube('scr', [(p.x, 0, p.y) for p in q], r, gold, MF @ T(0, YC + .004, 0) @ Matrix.Diagonal((1, .62, 1, 1)), 4, radii=ra))
    S_top = [(402, 196), (394, 208), (378, 206), (372, 192), (382, 178), (402, 182), (410, 200), (396, 216), (366, 214), (345, 196), (346, 170), (372, 151), (410, 148), (452, 158), (500, 176), (552, 198), (602, 209), (640, 198), (655, 174), (640, 154), (616, 154), (606, 172), (618, 188), (632, 180)]
    curl(S_top); curl([(462, 186), (452, 180), (440, 188), (444, 206), (466, 211), (500, 196), (536, 172), (554, 150), (544, 138), (520, 139), (498, 152), (500, 168), (528, 186), (560, 202)], .0052)
    curl([(326, 256), (334, 246), (328, 236), (314, 240), (312, 254), (330, 264), (346, 262), (353, 280), (344, 316), (322, 366), (307, 420), (308, 476), (324, 524), (341, 556), (338, 580), (320, 586), (308, 574), (314, 562), (326, 566)])
    curl([(332, 584), (312, 612), (300, 650), (306, 686), (326, 710), (360, 719), (404, 712), (452, 698), (500, 684), (540, 672), (590, 668), (640, 676), (674, 694), (668, 712), (630, 718), (580, 712), (534, 696), (510, 676), (490, 656), (500, 648), (520, 654), (524, 672), (508, 690), (470, 692), (420, 676), (380, 672), (352, 684), (356, 700), (372, 694)])
    curl([(346, 652), (338, 662), (326, 656), (328, 640), (344, 638), (352, 654), (340, 676), (322, 690)], .005)
    for f_ in (lambda p: p, lambda p: (994 - p[0], p[1])):           # 上のすみの飾り
        curl([f_(p) for p in ((392, 40), (376, 36), (368, 46), (350, 48), (330, 40), (312, 42), (302, 56), (306, 72), (318, 70), (316, 60))], .0052)
        curl([f_(p) for p in ((302, 58), (304, 82), (312, 92), (306, 108), (300, 134))], .0046)
    def petal(cx, cz, a, ln, w):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); P0 = PXX((cx, cz)); pr = [(0, .15), (.35, .55), (.72, 1.), (.92, .7), (1., .12)]
        ot = [(P0[0] + ln * u * c - q * w * s, P0[1] + ln * u * s + q * w * c) for u, q in pr] + [(P0[0] + ln * u * c + q * w * s, P0[1] + ln * u * s - q * w * c) for u, q in pr[::-1]]
        o.append(extrude('pt', ot, .008, gold, MF @ T(0, YC + .004, 0), .0025, 1))
    for a, l in ((90, .098), (62, .090), (118, .090), (32, .076), (148, .076)): petal(497, 104, a, l, .0135)
    for a, l in ((-90, .080), (-62, .066), (-118, .066)): petal(497, 706, a, l, .011)
    # ガラス
    o.append(picture('gls', X(s0), X(s1), .745, 2.225, YC, glassd, MF)); 
    # 取っ手: 長い板と、ふくらんだにぎり（両面）
    hu = .834
    for sd in (1, -1):
        K = MF @ T(X(hu), YC, 0) @ Matrix.Diagonal((1, sd, 1, 1)) @ T(0, t / 2, 0); z = 1.12
        pl = [(-.020, -.20), (-.012, -.215), (0, -.232), (.012, -.215), (.020, -.20), (.027, -.17), (.018, -.13), (.016, 0), (.018, .13), (.027, .17), (.020, .20), (.012, .215), (0, .232), (-.012, .215), (-.020, .20), (-.027, .17), (-.018, .13), (-.016, 0), (-.018, -.13), (-.027, -.17)]
        o.append(extrude('hpl', pl, .008, gold, K @ T(0, .004, z), .003)); 
        o.append(lathe('hgr', [(.0001, -.150), (.010, -.146), (.014, -.136), (.009, -.126), (.012, -.118), (.017, -.108), (.011, -.096), (.012, -.080), (.0165, -.040), (.0195, .010), (.0175, .050), (.012, .088), (.011, .098), (.017, .110), (.012, .120), (.009, .127), (.014, .138), (.010, .147), (.0001, .151)], gold, K @ T(0, .052, z), 14))
        for q in (-.120, .120): o.append(tube('hst', [(0, .004, z + q), (0, .052, z + q)], .0085, gold, K, 8)); o.append(lathe('hrs', [(.016, 0), (.016, .004), (.0001, .010)], gold, K @ T(0, .008, z + q) @ R90, 12))
        for q in (-.205, .205): o.append(lathe('hsc', [(.0001, .0045), (.005, .003), (.006, 0)], gold, K @ T(0, .008, z + q) @ R90, 8))
    for hz in (.25, 1.2, 2.12): o.append(tube('hg', [(X(0), y0 - .004, hz - .055), (X(0), y0 - .004, hz + .055)], .009, gold, MF, 8))
    if side < 0: o.append(box('ast', -.017, .017, y0 - .010, y0 + .001, .012, TOP - .004, green, .004, MF, 'z'))          # 合わせ目の当て木
    d = join('field_door_' + ('L' if side < 0 else 'R'), o, MF @ Vector((side * .90, YC, 0)))
    # 文字（べつの部品、同じ蝶番の原点）
    n = 'L' if side < 0 else 'R'; m = unlit('glasstext_' + n, f'd_fd_text_{n}.png', alpha=True, order=2); m.use_backface_culling = True; INFO['glasstext_' + n].pop('two', None)
    tw = .565; c = (X(s0) + X(s1)) / 2; tx = join('field_text_' + n, [card('tx', tw, tw * 460 / 640, m, MF @ T(c - side * .006, YC + .013, 1.475))], MF @ Vector((side * .90, YC, 0)))
    return d, tx


def silhouette():
    """切妻の曲線（右半分を作って左右対称に）"""
    r = [(3.0, 0), (3.0, 5.0), (2.48, 5.0), (2.48, 5.12)]
    r += [(2.48 - .62 * math.sin(t * math.pi / 2) - .06 * t, 5.12 + .92 * (1 - math.cos(t * math.pi / 2))) for t in [k / 9 for k in range(1, 10)]]   # へこんだ曲線
    r += [(1.80, 6.18), (1.56, 6.18), (1.56, 6.32), (1.40, 6.32)] + [(1.40 * math.cos(t), 6.32 + .80 * math.sin(t)) for t in [math.radians(4 + 86 * k / 12) for k in range(13)]]
    return r


def field_house():
    o = []; cw = kit._mats['winglow']; bw = kit._mats['bayglow']
    R = silhouette(); outl = R + [(-x, z) for x, z in R[::-1][1:]]                       # 右下→頂→左下
    entry = [(-.90, 0)] + [(.90, 0)] + arc(0, 2.46, .90, 0, 180, 20)
    o.append(plate('gable', outl[::-1], [entry[::-1], arc(0, 5.42, .50, 0, 360, 32)[:-1]], brick, MF))
    # 切妻のふち（笠木）: 板金の2段の繰形
    line = [p for p in outl if p[1] > 4.9]; cp = [(-.02, .10), (.045, .13), (.075, .13), (.075, .16), (.105, .16), (.125, .13), (.125, -.52), (-.02, -.52)]
    o.append(rail('coping', line, [(-a, b) for a, b in cp], trimm, MF)); o.append(rail('cop2', line, [(.03, 0), (.03, .05), (.06, .075), (.10, .04), (.10, 0)], wstone, MF))
    for s in (-1, 1): o.append(box('shc%d' % s, s * 2.76 - .32, s * 2.76 + .32, -.52, .17, 5.0, 5.09, trimm, .02, MF)); o.append(box('shd%d' % s, s * 1.68 - .2, s * 1.68 + .2, -.5, .15, 6.18, 6.25, trimm, .015, MF))
    o.append(finial(trimm, MF @ T(0, -.12, 7.24), 1.15))
    for s in (-1, 1):                                                            # 切妻の角と側面
        o += quoins(s * 3.0, -s, .42, 5.0, .30, 0, .035, wstone, MF, .25); a = [(s * 3.0, 0, 0), (s * 3.0, -.72, 0), (s * 3.0, -.72, 5.0), (s * 3.0, 0, 5.0)]; o.append(raw('gs', a, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], brick, MF, smooth=False))
        f = o[-1]; f.data.update()
        if f.data.polygons[0].normal.x * s < 0: f.data.flip_normals()
    # 丸窓: 石の輪、木のわく、花びらの桟
    o += voussoirs(0, 5.42, .50, .15, 16, 0, .05, wstone, MF, 360, 0); o.append(strip('rwr', arc(0, 5.42, .50, 0, 360, 32)[:-1], -.12, .03, wstone, MF, False, True))
    o.append(rail('rwf', arc(0, 5.42, .475, 0, 360, 32)[:-1], HALF(.055, .05), trimm, MF @ T(0, -.12, 0), True)); o.append(rail('rwc', arc(0, 5.42, .12, 0, 360, 16)[:-1], HALF(.03, .036), trimm, MF @ T(0, -.12, 0), True))
    for k in range(8): c, s = math.cos(math.radians(k * 45 + 22.5)), math.sin(math.radians(k * 45 + 22.5)); o.append(rail('rws', [(.12 * c, 5.42 + .12 * s), (.46 * c, 5.42 + .46 * s)], HALF(.024, .034), trimm, MF @ T(0, -.12, 0)))
    GLOW.append(picture('glow', -.5, .5, 4.92, 5.92, -.14, cw, MF, arc(0, 5.42, .5, 0, 360, 32)[:-1], (.30, .60, .74, .90)))
    # 玄関: 石のアーチと、戸わく、扇の欄間
    o += voussoirs(0, 2.46, .97, .24, 13, 0, .06, wstone, MF, key=True) + quoins(-.97, -1, .0, 2.46, .24, 0, .055, wstone, MF, .24) + quoins(.97, 1, .0, 2.46, .24, 0, .055, wstone, MF, .24)
    o.append(rail('df', [(-.935, 0)] + [(-.935, 2.46)] + arc(0, 2.46, .935, 180, 0, 20)[1:] + [(.935, 0)], [(-.036, -.16), (-.036, .02), (-.024, .035), (.0, .035), (.012, .05), (.036, .05), (.036, -.16)], green, MF))
    o.append(rail('dfg', [(-.905, 0), (-.905, 2.405), (.905, 2.405), (.905, 0)], [(-.002, .03), (-.002, .042), (-.012, .044), (-.016, .03)], gold, MF))
    o.append(box('trn', -.90, .90, -.16, .035, 2.40, 2.475, green, .008, MF, 'x')); o.append(box('trn2', -.92, .92, .02, .06, 2.425, 2.455, gold, .006, MF, 'x'))
    fz = 2.475; o.append(rail('fh', arc(0, fz, .34, 180, 0, 12), HALF(.034, .04), trimm, MF @ T(0, -.12, 0)))
    for a in (30, 60, 90, 120, 150): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); o.append(rail('fr', [(.34 * c, fz + .34 * s), (.89 * c, fz + .89 * s)], HALF(.030, .04), trimm, MF @ T(0, -.12, 0)))
    o.append(rail('fo', arc(0, fz, .62, 180, 0, 16), HALF(.022, .036), trimm, MF @ T(0, -.12, 0)))
    GLOW.append(picture('glow', -.9, .9, fz - .02, fz + .9, -.145, cw, MF, [(-.9, fz - .02)] + arc(0, fz, .885, 180, 0, 18) + [(.9, fz - .02)], (.14, .70, .86, .93)))
    o.append(box('sill', -.90, .90, -.17, .10, -.02, .006, stone, .004, MF, 'x'))
    # 左右の棟
    zb = 3.42
    for a, b, holes in ((3.0, 10.6, [arch_line(4.25, .92, .98, 2.22), [(5.55, .80), (5.55, 2.92), (9.35, 2.92), (9.35, .80)]]), (-6.0, -3.0, [arch_line(-4.35, .92, .98, 2.22)])):
        o.append(plate('wing', [(a, 0), (a, zb), (b, zb), (b, 0)], [h if 1 else h for h in holes], brick, MW))
    for cx in (4.25, -4.35): o += arch_window(cx, .92, .98, 2.22, MW, 'winglow', 'w')
    for x, s in ((10.6, 1), (-6.0, -1)):                                        # 棟の側面と角石
        o += quoins(x, -s, .42, zb - .1, .28, 0, .035, wstone, MW, .25)
        g = raw('side', [(x, 0, 0), (x, -6.0, 0), (x, -6.0, zb), (x, 0, zb)], [(0, 1, 2, 3)], brick, MW, smooth=False)
        if g.data.polygons[0].normal.x * s < 0: g.data.flip_normals()
        o.append(g); o += [box('qs%d' % i, *sorted((x, x + s * .035)), -.32 + (.06 if i % 2 else 0), 0, .42 + i * .24, .65 + i * .24, wstone, .012, MW, seg=1) for i in range(12)]
    # 土台の石、軒の持ち送りと繰形
    pl = [(0, -.10), (.075, -.10), (.075, .30), (.055, .345), (0, .36)]
    pth = lambda pts, prof, m, nm: o.append(sweep(nm, prof, pts, m))
    pth([(-6.0, 22.7), (-6.0, 16.7), (-3.0, 16.7), (-3.0, 16.0), (-1.21, 16.0)][::-1], pl, stone, 'pl1'); pth([(1.21, 16.0), (3.0, 16.0), (3.0, 16.7), (5.4, 16.7)][::-1], pl, stone, 'pl2'); pth([(9.5, 16.7), (10.6, 16.7), (10.6, 22.7)][::-1], pl, stone, 'pl3')
    co = [(0, 3.10), (.03, 3.10), (.045, 3.15), (.10, 3.20), (.13, 3.30), (.20, 3.33), (.20, 3.42), (0, 3.42)]
    pth([(-6.0, 22.7), (-6.0, 16.7), (-3.0, 16.7)][::-1], co, wstone, 'co1'); pth([(3.0, 16.7), (10.6, 16.7), (10.6, 22.7)][::-1], co, wstone, 'co2')
    for x in [3.25 + .42 * i for i in range(6)] + [9.5 + .42 * i for i in range(3)] + [-5.8 + .42 * i for i in range(7)]: o.append(box('cb%d' % (int(x * 10) % 9), x - .055, x + .055, 0, .17, 2.98, 3.14, wstone, .02, MW)); o.append(box('cc%d' % (int(x * 10) % 9), x - .04, x + .04, 0, .11, 2.88, 2.99, wstone, .02, MW))
    # 屋根（寄棟）
    ez, x0, x1, y0, y1, rz, ry, ra, rb = 3.42, -6.35, 10.95, 16.34, 23.0, 6.05, 19.6, -3.2, 8.1
    A_, B_, C_, D_, E_, F_ = (x0, y0, ez), (x1, y0, ez), (x1, y1, ez), (x0, y1, ez), (ra, ry, rz), (rb, ry, rz)
    o += roofface([A_, B_, F_, E_], (A_, B_), roof) + roofface([B_, C_, F_], (B_, C_), roof) + roofface([D_, A_, E_], (D_, A_), roof)
    for p, q in ((A_, E_), (B_, F_), (E_, F_)): o.append(tube('hip', [Vector(p) + Vector((0, 0, .02)), Vector(q) + Vector((0, 0, .03))], .055, roof, res=8))
    for p in (E_, F_): o.append(finial(trimm, T(p[0], p[1], p[2] + .08), .95))
    ev = [(0, -.10), (.035, -.10), (.05, -.05), (.05, .02), (.02, .035), (-.02, .035)]; o.append(sweep('eave', [(a, ez + b) for a, b in ev], [(x0, y1), (x0, y0), (x1, y0), (x1, y1)][::-1], trimm)); o.append(raw('eunder', [(x0, y0, ez - .07), (x1, y0, ez - .07), (x1, 16.75, ez - .07), (x0, 16.75, ez - .07)], [(3, 2, 1, 0)], soffit, smooth=False)); o.append(raw('eunder2', [(10.55, 16.3, ez - .07), (x1, 16.3, ez - .07), (x1, y1, ez - .07), (10.55, y1, ez - .07)], [(3, 2, 1, 0)], soffit, smooth=False))
    P0, P1, P2 = (0, 16.5, 6.35), (0, 20.0, 6.35), 2.75                         # 切妻のうしろの屋根
    for s in (-1, 1): o += roofface([(s * P2, 16.5, 4.35), P0, P1, (s * P2, 20.0, 4.35)], ((s * P2, 16.5, 4.35), (s * P2, 20.0, 4.35)), roof)
    # 屋根窓
    for cx in (5.0, 7.55):
        fy = 17.55; rz_ = lambda y: ez + (y - y0) * (rz - ez) / (ry - y0); zb0 = rz_(fy); MD = MF @ T(0, -(fy - L), 0); w = .78; zs = zb0 + .74; r = w / 2 + .17
        o.append(plate('dmf', arch_line(cx, w, zb0 - .1, zs, 14, .17), [arch_line(cx, w, zb0 + .10, zs)], wstone, MD)); o += arch_window(cx, w, zb0 + .10, zs, MD, 'winglow', 'd', rows=2, stones=7, uv=(.2, .35, .8, .9), sill=True, depth=.10)
        n = 14; ln = arch_line(cx, w, zb0 - .1, zs, n, .23); V = []; F = []; uv = []
        for (x, z) in ln: V += [(x, .06, z), (x, -(y0 + (max(z, zb0) - ez) / ((rz - ez) / (ry - y0)) - fy) - .15, z)]
        for i in range(len(ln)): uv += [(V[2 * i][1] / 1.5, i * .09), (V[2 * i + 1][1] / 1.5, i * .09)]
        F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(ln) - 1)]; q = raw('dmr', V, F, roof, MD, uvs=uv)
        if q.data.polygons[len(F) // 2].normal.z < 0: q.data.flip_normals()
        o.append(q); o.append(rail('dme', ln, [(-.03, .02), (-.03, .09), (.0, .11), (.05, .10), (.05, .02)], roof, MD))
    # 煙突
    ch = lambda a, b, z0, z1, m=redbr, bv=.012: o.append(box('ch%d' % len(o), 8.95 - a, 8.95 + a, 19.9 - b, 19.9 + b, z0, z1, m, bv)); ch(.34, .30, 4.6, 6.85); ch(.39, .35, 6.62, 6.70); ch(.42, .38, 6.85, 6.97); ch(.37, .33, 6.97, 7.06); ch(.30, .26, 7.06, 7.16, hole)
    # 出窓
    BX = [(5.35, 0), (5.95, .88), (8.95, .88), (9.55, 0)]; yy = lambda p: (p[0], 16.7 - p[1]); base = [yy(p) for p in BX]
    fc = lambda z0, z1, off, m, nm, prof=None: o.append(sweep(nm, prof or [(0, z0), (off, z0), (off, z1), (0, z1)], base[::-1], m))
    fc(0, .80, .0, brick, 'bb'); o[-1].data.transform(I4)
    fc(0, 0, 0, stone, 'bpl', pl); fc(0, 0, 0, stone, 'bsl', [(-.05, .80), (.06, .80), (.075, .82), (.075, .87), (.05, .89), (-.05, .89)])
    fc(0, 0, 0, trimm, 'btp', [(-.04, 2.74), (.05, 2.74), (.06, 2.78), (.10, 2.82), (.10, 2.90), (-.04, 2.90)]); fc(0, 0, 0, trimm, 'bbt', [(-.03, .89), (.035, .89), (.035, .95), (-.03, .95)]); fc(0, 0, 0, trimm, 'btr', [(-.02, 2.27), (.03, 2.27), (.03, 2.32), (-.02, 2.32)])
    for (a, b), n in zip(zip(BX, BX[1:]), (1, 4, 1)):
        d = math.dist(a, b); W = Wall((a[0], 16.7 - a[1]), (b[0], 16.7 - b[1]), 3)
        for i in range(n + 1): x = d * i / n; w = .045 if i in (0, n) else .032; o.append(box('bm%d' % (i % 4), x - w, x + w, -.03, .035, .92, 2.76, trimm, .007, W.M, 'z', 1))
        for i in range(n):
            for k in range(1, 3): x = d * (i + k / 3) / n; o.append(box('bt%d' % k, x - .011, x + .011, -.012, .020, 2.30, 2.76, trimm, .004, W.M, 'z', 1))
            q = d / n; xm = d * (i + .5) / n                                       # レースを左右にしぼる
            for s in (-1, 1):
                def fn(u, v, s=s, xm=xm, q=q):
                    t = 1 - v; e = .47 * q * (1 - .60 * math.sin(min(1, t * 1.25) * math.pi / 2) ** 1.6 + .20 * max(0, t - .72)); x = xm + s * (.47 * q - (1 - u) * e); return (x, -.10 + .018 * math.sin(u * 16 + 2 * t) * (.4 + t), .93 + 1.36 * v)
                o.append(surface('lcs', fn, 10, 8, lace, W.M, (.9 * q / .5, 1.36 / .5)))
    bz = lambda p, z, k=0.: (p[0] + (7.45 - p[0]) * k * .1, 16.7 - p[1], z)
    e = [(5.18, 16.62), (5.86, 15.68), (9.04, 15.68), (9.72, 16.62)]; t = [(5.75, 16.68), (6.25, 16.68), (8.65, 16.68), (9.15, 16.68)]
    for i in range(3): p, q, r_, s_ = (*e[i], 2.90), (*e[i + 1], 2.90), (*t[i + 1], 3.36), (*t[i], 3.36); o += roofface([p, q, r_, s_], (p, q), roof, .40)
    for i in range(1, 3): o.append(tube('bhp', [(*e[i], 2.93), (*t[i], 3.39)], .03, roof, res=6))
    o.append(sweep('bev', [(-.05, 2.83), (.02, 2.83), (.03, 2.90), (-.05, 2.92)], e[::-1], trimm))
    GLOW.append(picture('glow', 5.0, 9.9, .80, 2.92, -.42, bw, MW, None, (.04, .06, .96, 1))); 
    for s, x in ((1, 5.0), (-1, 9.9)):
        g = raw('glow', [(x, -.42, .8), (x + s * .66, .16, .8), (x + s * .66, .16, 2.92), (x, -.42, 2.92)], [(0, 1, 2, 3)], kit._mats['bayglow'], MW, smooth=False, uvs=[(.04, .06), (.0, .06), (.0, 1), (.04, 1)]); GLOW.append(g)
    # 小卓のランプ（窓ぎわ）
    for x in (6.32, 7.08, 7.83, 8.58):
        K = MW @ T(x, .42, .92); o.append(lathe('tcl', [(.24, .0), (.245, .10), (.235, .115), (.0001, .118)], mat('fcloth', 'm_linen', size=.5, rough=.9), K, 20)); o.append(lathe('tst', [(.05, .118), (.052, .128), (.014, .145), (.018, .19), (.010, .22), (.010, .30)], gold, K, 12)); o.append(lathe('tsh', [(.045, .40), (.075, .365), (.115, .285), (.118, .272)], mat('shadeglow', color='#ffd97a', rough=.5, emit='#ffb63c', emit_strength=1.05, two_sided=True), K, 20))
    return o


def canopy():
    """玄関の丸屋根: 半分のだ円。ひだ、樋、天井、柱と持ち送り"""
    o = []; a, b, zr, h = 2.52, 2.10, 3.66, 1.02; Q = lambda t: (a * math.cos(t), -b * math.sin(t)); n = 40
    P = lambda t, s: (lambda k: (Q(t)[0] * k, L + Q(t)[1] * k - .0, zr + .06 + h * (1 - (1 - s) ** 2) ** .62))(1 - s ** 1.15 * .985)
    v = []; f = []; uv = []; m = 12
    for i in range(n + 1):
        for j in range(m + 1): v.append(P(math.pi * i / n, j / m)); uv.append((i / n * 4.2, j / m * 1.6))
    for i in range(n):
        for j in range(m): k = i * (m + 1) + j; f.append((k, k + 1, k + m + 2, k + m + 1))
    g = raw('dome', v, f, roof, uvs=uv)
    if g.data.polygons[len(f) // 2].normal.z < 0: g.data.flip_normals()
    o.append(g)
    for i in range(0, 11): t = math.pi * i / 10; o.append(tube('drb', [Vector(P(t, j / 12)) + Vector((0, 0, .008)) for j in range(13)], .017, roof, res=6))
    pth = [(Q(math.pi * i / 36)[0], L + Q(math.pi * i / 36)[1]) for i in range(37)]                # 右→手前→左
    fas = [(-.10, zr - .13), (-.10, zr - .10), (.0, zr - .13), (.018, zr - .115), (.018, zr - .02), (.045, zr), (.075, zr + .02), (.085, zr + .06), (.06, zr + .085), (.0, zr + .10)]
    o.append(sweep('fas', fas, pth[::-1] if 0 else pth, trimm)); 
    so = [(x * .99, y + (L - y) * .01, zr - .105) for x, y in pth]; o.append(raw('sof', so, [tuple(range(len(so)))], soffit, smooth=False))
    if o[-1].data.polygons[0].normal.z > 0: o[-1].data.flip_normals()
    for i in range(1, 8): t = math.pi * i / 8; q = Q(t); e = Vector((q[0] * .96, L + q[1] * .96, 0)); c = Vector((q[0] * .12, L - .02 + q[1] * .12, 0)); d = (e - c); X = T(*c) @ Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z'); o.append(box('bem%d' % i, 0, d.length, -.03, .03, zr - .17, zr - .10, trimm, .008, X, 'x'))
    o.append(lathe('ros', [(.0001, zr - .20), (.05, zr - .195), (.09, zr - .17), (.17, zr - .155), (.19, zr - .13), (.19, zr - .10)], trimm, T(0, 15.0, 0), 28))
    for s in (-1, 1):
        x, y = s * 1.98, 14.92; K = T(x, y, 0)
        # 石の台
        for w, z0, z1, bv in ((.30, -.08, .14, .02), (.245, .14, .66, .016), (.275, .66, .70, .012), (.30, .70, .79, .022)): o.append(box('ped%d%d' % (s, int(z0 * 100)), -w, w, -w, w, z0, z1, wstone if z0 == .14 else stone, bv, K))
        c = [(.0001, .79), (.15, .79), (.155, .83), (.135, .86), (.115, .88), (.125, .92), (.105, .95), (.088, .99), (.082, 1.30), (.092, 1.33), (.092, 1.37), (.080, 1.40), (.070, 2.70), (.066, 2.74), (.086, 2.77), (.086, 2.81), (.068, 2.84), (.074, 2.92), (.110, 3.00), (.125, 3.04), (.125, 3.09)]
        o.append(lathe('post', c, trimm, K, 24, ripple=lambda th, t: 1 - (.045 * abs(math.sin(th * 6)) if .50 < t < .66 else 0))); o.append(box('cap%d' % s, -.15, .15, -.15, .15, 3.08, 3.14, trimm, .012, K)); o.append(box('capp%d' % s, -.085, .085, -.085, .085, 3.12, zr - .10, trimm, .01, K, 'z'))
        # 曲がった持ち送り3方
        for ang, ln in ((0 if s < 0 else 180, .95), (90, .92), (180 if s < 0 else 0, .34), (-90, .52)):
            ln2 = ln; br = [(.07, 2.86)] + [(.07 + (ln2 - .07) * (1 - math.cos(t)), 2.86 + (zr - .13 - 2.86) * math.sin(t)) for t in [k * math.pi / 2 / 9 for k in range(1, 10)]]
            bo = [(q[0] - .0, q[1]) for q in br]; inn = [(.07 + (ln2 - .16) * (1 - math.cos(t)) , 3.02 + (zr - .13 - 3.02) * math.sin(t)) for t in [k * math.pi / 2 / 9 for k in range(10)]]
            o.append(extrude('brk', bo + inn[::-1], .055, trimm, K @ RZ(ang), .008, 1))
    return o


def porch():
    """玄関の敷石（道と同じ高さ）と、左右の低い縁石"""
    o = []; rs = random.Random(4); y = 14.02
    for r, dy in enumerate((.46, .52, .50, .46)):
        x = -1.30
        while x < 1.28:
            w = min(rs.uniform(.46, .78), 1.30 - x); w = 1.30 - x if 1.30 - x - w < .25 else w; o.append(box('fl%d%d' % (r, int(x * 10)), x + .006, x + w - .006, y + .006, y + dy - .006, -.06, .004 + rs.uniform(-.002, .002), stone, .014)); x += w
        y += dy
    for s in (-1, 1):
        for i in range(3): o.append(box('kb%d%d' % (s, i), *sorted((s * 1.34, s * 2.40)), 15.18 + i * .275, 15.445 + i * .275, -.08, .13, stone, .022)); 
    return o


def sign():
    """看板: 丸屋根の先から鎖で下がる"""
    w, h, z1 = 1.26, .84, 3.44; y = 13.98; K = MF @ T(0, L - y, z1 - h / 2); o = [box('sb', -w / 2 - .01, w / 2 + .01, -.022, .022, -h / 2 - .01, h / 2 + .01, iron, .006, K, 'x')]
    o.append(card('sc', w, h, img_mat('signboard', 'n_board.jpg', .6), K @ T(0, .0235, 0)))
    r = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]; o.append(rail('sf', r, [(-.03, -.03), (-.036, .016), (-.024, .036), (-.006, .040), (.004, .030), (.012, .034), (.018, .022), (.018, -.03)], gold, K, True))
    for s in (-1, 1):
        for i in range(5): z = h / 2 + .045 + i * .026; q = [(.009 * math.cos(t * math.pi / 4), 0, z + .018 * math.sin(t * math.pi / 4)) for t in range(8)]; o.append(tube('chn', [(s * .5 + (p[0] if i % 2 else 0), 0 if i % 2 else p[0], p[2]) for p in q], .0036, gold, K, 4, True))
    return join('field_sign', o, (0, y, z1 + .16))


def globe():
    K = T(0, 15.0, 0); zt = 3.47; GR_ = .19; o = [tube('gst', [(0, 0, zt), (0, 0, 2.97)], .010, iron, K, 6), lathe('gcp', [(.0001, 3.03), (.022, 3.02), (.030, 2.99), (.060, 2.965), (.085, 2.94), (.088, 2.915), (.075, 2.91)], iron, K, 20)]
    o.append(lathe('ggl', [(.070, 2.915)] + [(GR_ * math.cos(math.radians(t)), 2.765 + GR_ * math.sin(math.radians(t))) for t in range(60, -91, -10)], globegl, K, 28)); o.append(lathe('gfn', [(.03, 2.587), (.022, 2.573), (.010, 2.563), (.016, 2.551), (.0001, 2.537)], iron, K, 12))
    o.append(rail('ggr', arc(0, 0, GR_ + .003, 0, 360, 28)[:-1], [(-.004, -.006), (.004, -.006), (.004, .006), (-.004, .006)], iron, K @ T(0, 0, 2.765) @ Matrix.Rotation(math.pi / 2, 4, 'X'), True))
    return join('field_globe', o, (0, 15.0, zt))


# ---------- 枯れ木 ----------
def tree(name, seed, x, y, rot, mirror=1, branch=None, fine=1.):
    """sc10 の枯れ木: ななめの太い幹と、右へのびる枝。branch = 上着を掛ける枝の点"""
    r = random.Random(seed); o = []; M = T(x, y, 0) @ RZ(rot) @ Matrix.Diagonal((mirror, 1, 1, 1))
    def limb(pts, r0, r1, res=10, gnarl=.10):
        P = [Vector(p) for p in pts]; q = []; n = len(P)
        for i in range(n - 1):
            a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(n - 1, i + 2)]; sub = max(1 if r0 < .02 else 2, int((c - b).length / max(.10, r0 * 1.25)))
            for k in range(sub): w = k / sub; q.append(.5 * ((2 * b) + (c - a) * w + (2 * a - 5 * b + 4 * c - d) * w * w + (3 * b - a - 3 * c + d) * w ** 3))
        q.append(P[-1]); m = len(q); L_ = [0]; size = bark.get('size'); v = []; uv = []; f = []
        for a, b in zip(q, q[1:]): L_.append(L_[-1] + (b - a).length)
        up = Vector((.13, .97, .2)); ph = r.uniform(0, 6); wr = max(1, round(2 * math.pi * r0 / size)) if r0 > .05 else max(.35, 2 * math.pi * r0 / size)
        for i, p in enumerate(q):
            t = (q[min(m - 1, i + 1)] - q[max(0, i - 1)]).normalized(); s = t.cross(up).normalized(); up = s.cross(t); u = i / (m - 1); R = r0 + (r1 - r0) * u ** .85
            for k in range(res + 1): a = 2 * math.pi * k / res; g = 1 + gnarl * (math.sin(3 * a + ph + L_[i] * 3) * .6 + math.sin(5 * a - L_[i] * 7) * .4); v.append(tuple(p + (s * math.cos(a) + up * math.sin(a)) * R * g)); uv.append((k / res * wr, L_[i] / size))
        w = res + 1; f = [(i * w + k, i * w + k + 1, (i + 1) * w + k + 1, (i + 1) * w + k) for i in range(m - 1) for k in range(res)] + [tuple((m - 1) * w + k for k in range(res))]
        o.append(raw('lb', v, f, bark, M, uvs=uv, recalc=True)); return q
    def twigs(p, d, ln, rad, depth):
        """先へ行くほど細かく分かれる小枝"""
        d = Vector(d).normalized(); pts = [Vector(p)]; n = 3
        for i in range(n): d = (d + Vector((r.uniform(-.34, .34), r.uniform(-.28, .28), r.uniform(-.16, .30)))).normalized(); pts.append(pts[-1] + d * ln / n)
        limb(pts, rad, rad * .35, 5 if rad > .02 else 3, .06)
        if depth:
            for i in range(1, n + 1):
                for _ in range(1 if i < n else 2):
                    s = Vector((r.uniform(-1, 1), r.uniform(-.8, .8), r.uniform(-.25, .9))).normalized(); twigs(pts[i], d * .75 + s * .85, ln * r.uniform(.45, .68), rad * (.60 - .06 * i), depth - 1) if depth > 1 or r.random() < .62 * fine else None
    tr = limb([(0, 0, -.12), (.02, 0, .10), (.10, 0, .75), (.26, .02, 1.45), (.42, 0, 2.15), (.50, .05, 2.85), (.50, .05, 3.5), (.62, 0, 4.2)], .235, .085, 16, .11)
    for a in range(5): t = a * 72 + 20; c, s = math.cos(math.radians(t)), math.sin(math.radians(t)); limb([(.05, 0, .42), (.17 * c + .02, .17 * s, .15), (.36 * c, .36 * s, -.01), (.60 * c, .60 * s, -.10)], .10, .03, 8, .12)
    # 右へのびる太い枝（上着を掛ける）
    bp = branch or [(.33, 0, 1.75), (.70, -.02, 1.98), (1.15, -.05, 2.10), (1.65, -.06, 2.16), (2.2, -.02, 2.42), (2.8, .06, 2.58), (3.4, .1, 2.86)]
    limb(bp, .105, .030, 12, .10)
    for i, (dx, dz, l) in ((3, (.5, .8, .8)), (4, (.7, -.35, .7)), (4, (.4, 1., 1.0)), (5, (.8, .6, .9)), (6, (1., .2, .8)), (6, (.6, .9, .7))): twigs(bp[i], (dx, r.uniform(-.4, .4), dz), l, .026, 2)
    limb([(.46, .02, 2.5), (.15, .1, 2.95), (-.2, .15, 3.25), (-.62, .1, 3.75)], .085, .035, 10); [twigs(p, d, l, .030, 2) for p, d, l in (((-.2, .15, 3.25), (-.8, .2, .3), .9), ((-.62, .1, 3.75), (-.5, 0, 1), .9), ((-.62, .1, 3.75), (-1, .3, .4), .8))]
    limb([(.50, .05, 3.2), (.95, .1, 3.55), (1.45, .05, 3.75), (2.1, .15, 4.15)], .070, .028, 9); [twigs(p, d, l, .026, 2) for p, d, l in (((1.45, .05, 3.75), (.9, .2, -.1), .9), ((2.1, .15, 4.15), (1, 0, .5), .9), ((2.1, .15, 4.15), (.3, .3, 1), .8), ((.95, .1, 3.55), (.2, -.4, 1), .8))]
    [twigs((.62, 0, 4.2), d, l, .038, 2) for d, l in (((.3, .1, 1), 1.), ((-.6, -.2, .8), .9), ((.9, .1, .6), 1.))]
    return join(name, o, (x, y, 0)), [M @ Vector(p) for p in bp]


# ---------- おわりの持ち物（sc10） ----------
def end_coat(bp):
    """枝に掛かったツイードの上着。二つ折りで、すそと袖がたれる"""
    tw = mat('fcoat', 'fd_tweed', size=.46, rough=.95, two_sided=True); li = mat('fcoatin', 'm_linen', color='#8a6a4a', size=.4, rough=.9); bt = mat('fbutton', color='#4d3428', rough=.4); a, b = Vector(bp[2]), Vector(bp[3]); d = (b - a); d.z *= 1; ln = d.length; ux = d.normalized(); uy = Vector((0, 0, 1)).cross(ux).normalized(); uz = ux.cross(uy); c = a.lerp(b, .5)
    X = Matrix(((*ux, 0), (*uy, 0), (*uz, 0), (0, 0, 0, 1))).transposed(); X.translation = c; o = []; dn = X.to_3x3().inverted() @ Vector((0, 0, -1))
    def drape(u0, u1, front, back, rad, folds, amp, ph, w1=1., nv=34, nu=30, th=.010, nm='cd', hem=.0):
        """front/back: 枝から下がる長さ（-Y が手前）"""
        tot = front + back + math.pi * rad
        def fn(u, v):
            s = v * tot; sh = 1.; 
            if s < front: y, z, k = -rad, -(front - s), (front - s) / front; sd = -1
            elif s < front + math.pi * rad: t = (s - front) / rad; y, z, k = -rad * math.cos(t), rad * math.sin(t), 0; sd = 0
            else: q = s - front - math.pi * rad; y, z, k = rad, -q, q / back; sd = 1
            wd = 1 + (w1 - 1) * k; x = (u0 + u1) / 2 + ((u - .5) * (u1 - u0)) * wd; f_ = math.sin(u * folds * 2 * math.pi + ph + .8 * k) + .35 * math.sin(u * folds * 4.7 + ph * 2)
            y += amp * f_ * (.25 + .9 * k ** .7) + sd * .02 * k; z += .018 * math.sin(u * 7 + ph) * k + hem * (u - .5) * k; return (x, y, z + .012 * f_ * (1 - k))
        g = surface(nm, fn, nu, nv, tw, X, ((u1 - u0) / .34, tot / .34), th); return g
    R_ = .125
    o.append(drape(-.30, .27, .66, .50, R_, 2.6, .026, .4, 1.10, 22, 18, hem=.10)); o.append(drape(-.20, .22, .80, .30, R_ + .030, 2.1, .022, 2.1, .84, 22, 16, hem=-.08))
    def sleeve(x0, ph, ln_, lean, front=True):                                         # 袖: つぶれた筒、口は開く
        nu, nv = 14, 12; s = -1 if front else 1
        def fn(u, v):
            t = 1 - v; a_ = 2 * math.pi * u; w = .078 + .016 * t; h = .030 + .018 * t; k = 1 + .10 * math.sin(3 * a_ + ph + t * 4) + .05 * math.sin(7 * a_ - t * 9)
            return (x0 + lean * t + w * k * math.cos(a_) + .012 * math.sin(t * 7 + ph), s * (R_ + .075 + .02 * math.sin(t * 5)) + h * k * math.sin(a_), .02 - ln_ * t)
        g = surface('slv', fn, nu, nv, tw, X, (.5 / .34, ln_ / .34), .010); o.append(g)
        for i in range(3): p = fn(.80 if front else .3, .20 - i * .055) ; p = (p[0] + .030, p[1] - s * -.004, p[2]); o.append(lathe('btn', [(.0001, .007), (.008, .0075), (.0125, .005), (.013, 0)], bt, X @ T(*p) @ (R90.inverted() if front else R90), 12))
    sleeve(.17, .3, .60, .05); sleeve(-.02, 1.7, .74, -.05)
    # えりの返し
    def lap(u, v): t = 1 - v; return (-.24 + .10 * u + .10 * t * (1 - u), -(R_ + .052 + .012 * math.sin(u * 3)) - .02 * t, .05 - .42 * t)
    o.append(surface('lap', lap, 6, 14, tw, X, (.3, 1.2), .010)); g = join('end_coat', o, a.lerp(b, .5)); return g


def end_hat(x, y, z, rot):
    """中折れ帽。つばが少し波うち、赤茶のリボン"""
    fe = mat('fhat', 'fd_felt', size=.35, rough=.95, two_sided=True); rb = mat('fhatband', color='#6e2c3a', rough=.6); K = T(x, y, z) @ RZ(rot) @ Matrix.Rotation(math.radians(4), 4, 'X'); o = []; n = 64
    pr = [(.158, .012), (.112, .010), (.104, .016), (.101, .030), (.098, .060), (.093, .090), (.086, .108), (.074, .120), (.055, .124), (.030, .122), (.0001, .120)]; prb = [(.170, .010), (.171, .006), (.166, .003), (.112, .001), (.100, .004), (.096, .030), (.080, .100)]
    def pt(a, r, zz, brim):
        cx, cy = math.cos(a), math.sin(a); X_, Y_ = r * 1.0 * cx, r * 1.16 * cy; Z = zz
        if brim > 0: Z += brim * (.030 * cx * cx - .012 * cy) + .004 * math.sin(3 * a) * brim
        if zz > .055: k = (zz - .055) / .07; Z -= .046 * k * math.exp(-(X_ / .030) ** 2) * (1 if Y_ < .06 else .75); X_ *= 1 - .30 * k * math.exp(-((Y_ + .085) / .050) ** 2)
        return X_, Y_, Z
    for prf, fl in ((pr, 0), (prb, 1)):
        v = []; f = []
        for i in range(n):
            for r, zz in prf: v.append(pt(2 * math.pi * i / n, r, zz, max(0, (r - .108) / .06)))
        m = len(prf)
        for i in range(n):
            for j in range(m - 1): q = (i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + j + 1, i * m + j + 1); f.append(q if not fl else q[::-1])
        o.append(raw('ht', v, f, fe, K))
    v = []; m = 4
    for i in range(n):
        for r, zz in ((.1035, .013), (.1058, .016), (.1030, .044), (.1000, .046)): v.append(pt(2 * math.pi * i / n, r + .0015, zz, 0))
    o.append(raw('hb', v, [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + j + 1, i * m + j + 1) for i in range(n) for j in range(3)], rb, K))
    for s in (-1, 1): o.append(raw('hbow', [(.1055, s * .003, .018), (.112, s * .020, .014), (.110, s * .040, .012), (.106, s * .040, .046), (.110, s * .020, .044), (.1035, s * .003, .042)], [(0, 1, 4, 5), (1, 2, 3, 4)] if s > 0 else [(5, 4, 1, 0), (4, 3, 2, 1)], mat('fhatbow', color='#7d3444', rough=.6, two_sided=True), K))
    return join('end_hat', o, (x, y, z))


def end_shoe(side, x, y, z, rot, roll=0.):
    """茶の革靴（内羽根・つま先かざり・ひも）。つま先は -Y"""
    from skimage import measure
    A = np.array; le = mat('fshoe', 'fd_shoe', size=.35, rough=.35); so = mat('fsole', 'm_darkwood', size=.4, rough=.7); lc = mat('flace', color='#4a2618', rough=.8); ins = mat('fshoein', 'm_linen', color='#c9a27a', size=.3, rough=.9)
    K = T(x, y, z) @ RZ(rot) @ Matrix.Rotation(math.radians(roll), 4, 'Y') @ Matrix.Diagonal((side, 1, 1, 1))
    sm = lambda a, b, k: (lambda h: b * (1 - h) + a * h - k * h * (1 - h))(np.clip(.5 + .5 * (b - a) / k, 0, 1)); smx = lambda a, b, k: -sm(-a, -b, k)
    def el(p, c, r): q = (p - A(c)) / A(r); k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / A(r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    def outer(p):
        d = sm(el(p, (0, .098, .050), (.036, .046, .058)), el(p, (.002, .045, .046), (.036, .070, .062)), .03); d = sm(d, el(p, (.004, -.045, .034), (.047, .085, .042)), .035); return sm(d, el(p, (.002, -.105, .026), (.040, .052, .032)), .03)
    def f(p):
        d = outer(p); d = np.maximum(d, .012 - p[..., 2]); hol = el(p, (0, .070, .115), (.027, .064, .070)); inn = outer(p) + .0045; cut = np.maximum(p[..., 2] - (.088 - .10 * np.clip(-(p[..., 1] - .03), 0, .2) + .25 * np.clip(p[..., 1] - .10, 0, .05)), -1)
        d = np.maximum(d, -np.maximum(inn, -(p[..., 2] - .022)) * 1.) if 0 else d
        d = smx(d, -hol, .006); d = smx(d, cut, .006); y_ = p[..., 1]; d = d - .0016 * np.exp(-((y_ + .098 + 6 * p[..., 0] ** 2) / .0032) ** 2) * (p[..., 2] > .014) - .0012 * np.exp(-((y_ + .090 + 6 * p[..., 0] ** 2) / .0022) ** 2); return d
    o = []; h = .0040; lo, hi = A((-.062, -.172, .004)), A((.062, .160, .125)); ax = [np.arange(l, u + h, h) for l, u in zip(lo, hi)]; Gd = np.stack(np.meshgrid(*ax, indexing='ij'), -1); v, t, _, _ = measure.marching_cubes(f(Gd), 0, spacing=(h,) * 3); v = v + lo
    g = raw('up', v.tolist(), [tuple(q) for q in t.tolist()], le, K, recalc=True); d_ = g.modifiers.new('d', 'DECIMATE'); d_.ratio = .17; kit.apply(g); kit.uv_world(g, .35); [setattr(p, 'use_smooth', True) for p in g.data.polygons]; o.append(g)
    ot = [(.036 * math.sin(a) * 1.0 + 0, .1 - .0) for a in (0,)]; S = []
    for i in range(40):
        a = 2 * math.pi * i / 40; c, s = math.cos(a), math.sin(a); yy = -.005 + .150 * s; w = .0405 + .011 * math.exp(-((yy + .065) / .06) ** 2) - .003 * math.exp(-((yy - .02) / .04) ** 2); S.append((w * math.copysign(abs(c) ** .72, c) + .003 * (yy < 0), -yy * 1.02))
    FL = K @ Matrix.Rotation(math.pi / 2, 4, 'X')                                          # 輪郭 (x,-y) を床に寝かせる
    o.append(extrude('sole', S, .010, so, FL @ T(0, -.010, 0), .003)); heel = [(p[0] * .97, p[1]) for p in S if p[1] < -.052]; heel = heel + [(heel[-1][0], -.052), (heel[0][0], -.052)]; o.append(extrude('heel', heel, .016, so, FL @ T(0, .002, 0), .002)); 
    o.append(raw('insl', [(.024 * math.cos(a), .068 + .056 * math.sin(a), .0465) for a in [k * math.pi / 8 for k in range(16)]], [tuple(range(16))], ins, K))
    top = lambda xx, yy: (lambda zz: float(zz))(next((zq for zq in np.arange(.115, .02, -.0008) if f(A([[xx, yy, zq]]))[0] < 0), .05))
    for i in range(4): yy = .004 - i * .0135; pts = [(xx, yy + .004 * (xx / .014), top(xx, yy) + .0022) for xx in np.linspace(-.0145, .0145, 7)]; o.append(tube('lc', pts, .0019, lc, K, 4)); [o.append(lathe('ey', [(.0035, 0), (.0035, .0012), (.0016, .0012)], gold, K @ T(s * .0165, yy, top(s * .0165, yy) + .0006), 8)) for s in (-1, 1)]
    zz = top(0, .008) + .004
    for s in (-1, 1): o.append(tube('bw', [(s * .030 * math.sin(math.pi * u) * (1.1 - .3 * u), .012 + .020 * math.sin(2 * math.pi * u) - .004, zz + .010 * math.sin(math.pi * u) - .008 * math.sin(math.pi * u) ** 2) for u in [k / 12 for k in range(13)]], .0018, lc, K, 4)); o.append(tube('le', [(s * .004, .008, zz), (s * .024, .0, zz + .002), (s * .044, -.012, zz - .022), (s * (.056), -.02, .030), (s * .068, -.040, .006), (s * .085, -.062, .005), (s * .080, -.09, .005)], .0018, lc, K, 4))
    return join('end_shoe_' + ('L' if side < 0 else 'R'), o, (x, y, z))


def end_wallet(x, y, z, rot):
    re = mat('fwallet', 'fd_redleather', size=.22, rough=.42); st = mat('fstitch', color='#e6c79a', rough=.8); K = T(x, y, z) @ RZ(rot); o = []; w, d = .125, .095
    o.append(box('wl', -w / 2, w / 2, -d / 2, d / 2, .002, .010, re, .004, K)); o.append(box('wm', -w / 2 + .004, w / 2 - .003, -d / 2 + .004, d / 2 - .003, .009, .015, mat('fpaper', 'paper', size=.3, rough=.9), .002, K)); o.append(box('wu', -w / 2, w / 2, -d / 2, d / 2, .016, .024, re, .004, K @ Matrix.Rotation(math.radians(-3), 4, 'Y')))
    o.append(tube('ws', [(-w / 2, -d / 2 + .004 + (d - .008) * k / 8, .013) for k in range(9)], .0105, re, K, 8))
    T2 = K @ Matrix.Rotation(math.radians(-3), 4, 'Y'); q = .007
    for a, b in (((-w / 2 + q, -d / 2 + q), (w / 2 - q, -d / 2 + q)), ((w / 2 - q, -d / 2 + q), (w / 2 - q, d / 2 - q)), ((w / 2 - q, d / 2 - q), (-w / 2 + q, d / 2 - q))):
        n = 13
        for i in range(n): p0, p1 = [tuple(a[c] + (b[c] - a[c]) * (i + e) / n for c in (0, 1)) for e in (.2, .75)]; o.append(tube('stc', [(*p0, .0243), (*p1, .0243)], .0008, st, T2, 4))
    o.append(box('tab', w / 2 - .038, w / 2 + .010, -.013, .013, .024, .0285, re, .003, T2)); o.append(box('tab2', w / 2 + .005, w / 2 + .010, -.013, .013, .003, .027, re, .002, T2)); o.append(lathe('sn', [(.0001, .0036), (.005, .003), (.0068, .001), (.0068, 0)], gold, T2 @ T(w / 2 - .022, 0, .0285), 14))
    return join('end_wallet', o, (x, y, z))


def end_ruins():
    """店のあとに残る石（sc10 の奥）"""
    r = random.Random(21); o = []
    for x, y, s in ((-2.6, 18.6, .34), (-.6, 18.9, .32), (3.6, 19.6, .30), (5.6, 18.7, .36), (2.6, 17.9, .24), (-3.9, 20.2, .26), (6.8, 20.8, .28)):
        w, d, h = s * r.uniform(.9, 1.3), s * r.uniform(.8, 1.0), s * r.uniform(.8, 1.25); s *= 1.0; w, d, h = w * 1.3, d * 1.25, h * 1.35; g = box('rk%d' % r.randrange(9), -w, w, -d, d, -.1, h, rock, .05, T(x, y, -.05) @ RZ(r.uniform(-25, 25)) @ Matrix.Rotation(math.radians(r.uniform(-7, 7)), 4, 'Y')); o.append(g)
        for _ in range(5): a = r.uniform(0, 6.3); q = r.uniform(1.4, 3.0) * s; o.append(boulder(x + q * math.cos(a), y + q * math.sin(a), r.uniform(.07, .17), r.randrange(999), z=-.05, sub=2 if _ == 0 else 1))
    return join('end_ruins', o)


# ---------- 組み立て ----------
unlit('winglow', 'bg_fd_curtain.jpg', k=1.0); unlit('bayglow', 'bg_fd_window.jpg', k=1.0); unlit('shrub', 'fd_shrub.png', cut=True)
GR = field_ground(); ST = field_static(); HS = field_house() + canopy() + low_wall(); PO = porch()
door_L, text_L = leaf_door(-1); door_R, text_R = leaf_door(1)
armL, lan_L = lantern('field_lantern_L', -1.62, 2.02, s=1.22); armR, lan_R = lantern('field_lantern_R', 1.62, 2.02, s=1.22); HS += armL + armR
for x, M in ((-5.75, MW), (10.3, MW), (-2.62, MF), (2.62, MF)) if 0 else ((-5.72, MW), (10.18, MW)): a_, l_ = lantern('lx', x, 2.12, M, 1.2); HS += a_ + [l_]
sgn, glb = sign(), globe()
trA, _ = tree('field_tree', 8, -7.0, 11.2, 10, -1, fine=.45); trE, bpE = tree('end_tree', 8, -1.95, 14.35, 10)
ends = [trE, end_coat(bpE), end_hat(.02, 14.15, .012, 205), end_shoe(1, 1.02, 14.05, -.012, 18), end_shoe(-1, 1.42, 14.42, -.012, 62), end_wallet(.52, 13.82, -.012, 24), end_ruins()]
SHR = join('field_shrubs', [q for s in SHRUBS for q in shrub(*s)])
protos = grass_protos(); GL = grass_list(); GE = grass_end(); BD = backdrops()
print('grass', len(GL), {k: sum(q[4] == k for q in GL) for k in (1, 2, 3)}, 'end', len(GE))

# 光: 夕空（全方位）と、見る人のうしろ左の低い日
sun = light_sun((.50, .72, -.36), 2.3, (1, .80, .68), 9)
day_world = ((.78, .72, 1.0), .86)
world(*day_world)
lampsL = [light_point(0, 15.0, 2.765, 40, (1, .70, .34), .16)] + [light_point(s * 1.62, 15.78, 1.86, 20, (1, .66, .30), .05) for s in (-1, 1)] + [light_point(x, 16.45, 1.95, 14, (1, .66, .30), .05) for x in (-5.72, 10.18)]
lampsL += [light_point(7.45, 16.45, 2.45, 12, (1, .70, .38), .15), light_area((7.45, 15.72, 1.7), (0, -1, -.12), 3.2, 1.5, 42, (1, .66, .34)), light_area((4.25, 16.56, 1.8), (0, -1, -.1), .8, 1.4, 10, (1, .66, .34)), light_area((-4.35, 16.56, 1.8), (0, -1, -.1), .8, 1.4, 10, (1, .66, .34)), light_area((0, 15.9, 1.4), (0, -1, -.25), 1.3, 1.5, 16, (1, .74, .50))]
for q in (lan_L, lan_R, glb): q.visible_shadow = False
for q in protos + BD + [SHR] + GLOW: q.visible_shadow = q.visible_diffuse = False
for q in ends + [door_L, door_R, text_L, text_R, sgn]: q.visible_shadow = q.visible_diffuse = False


def scatter(lst, shadow=True):
    """見本の絵と影のために、草を実際に並べる（書き出さない）"""
    out = []
    for x, y, s, r, k in lst:
        o = bpy.data.objects.new('gi', protos[k - 1].data); o.location = (x, y, terrain(x, y)); o.rotation_euler = (0, 0, r); o.scale = (s,) * 3; bpy.context.scene.collection.objects.link(o); o.visible_shadow = shadow; o.visible_diffuse = False; out.append(o)
    return out


POLY_Y = [.3, 1.0, 2.0, 3.0, 4.2, 5.5, 7.0, 8.5, 10.0, 11.3, 12.6, 14.0, 16.0]; _c = lambda y: .68 * PX(y); _h = lambda y: 1.25 if y < 1.5 else 1.10 if y < 2.5 else .90
POLY = [[round(_c(y) + _h(y), 3), y] for y in POLY_Y] + [[round(_c(y) - _h(y), 3), y] for y in POLY_Y[::-1]]
v3 = lambda o, dz=0.: [round(c, 3) for c in (o.location.x, o.location.y, o.location.z + dz)]
SPOTS = {'start': [0, 1.25], 'gent_start': [.62, 2.35], 'sign': [0, 13.95, 3.02], 'sign_stop': [0, 9.6], 'gent_sign': [.80, 10.4], 'porch_stop': [0, 13.6], 'gent_porch': [.78, 14.6], 'door_stop': [0, 14.9], 'door': [0, 16.06, 1.12],
         'handle_L': [-.066, 15.98, 1.12], 'handle_R': [.066, 15.98, 1.12], 'text_L': [-.455, 16.05, 1.475], 'text_R': [.455, 16.05, 1.475], 'lantern_L': [-1.62, 15.82, 1.86], 'lantern_R': [1.62, 15.82, 1.86], 'globe': [0, 15.0, 2.765],
         'path': [[round(_c(y), 3), y] for y in POLY_Y[1:]], 'tree': [-7.0, 11.2, 0], 'end_stop': [.35, 11.6], 'gent_end': [1.45, 12.6], 'end_look': [.1, 15.2, 1.05], 'end_tree': [-1.95, 14.35, 0], 'end_coat': v3(ends[1], -.35), 'end_hat': v3(ends[2], .08), 'end_shoe_L': v3(ends[4], .05), 'end_shoe_R': v3(ends[3], .05), 'end_wallet': v3(ends[5], .02),
         'end_smoke': [[-.6, 19.0, .1], [2.4, 18.9, .05], [4.2, 19.9, .1]]}
META = {'mats': INFO, 'poly': POLY, 'len': L, 'eye': 1.57, 'entry': {'pos': [0, 1.25], 'yaw': 1, 'pitch': 4}, 'boxes': [], 'door': {'x': 0, 'y': 16, 'w': 1.8, 'h': 2.4}, 'lampPos': [0, 15.0, 2.765], 'spots': SPOTS, 'grass': GL, 'grassEnd': GE, 'grassZ': -.03}


def island_scale(o, dens):
    """lightmap の島ごとに、歩く道からの遠さで大きさを変える"""
    me = o.data; uv = me.uv_layers['LM'].data; n = len(me.loops); U = np.empty(n * 2, np.float32); uv.foreach_get('uv', U); U = U.reshape(-1, 2); par = list(range(len(me.polygons)))
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    ed = {}
    for p in me.polygons:
        li = list(p.loop_indices)
        for a, b in zip(li, li[1:] + li[:1]):
            va, vb = me.loops[a].vertex_index, me.loops[b].vertex_index; k = (va, vb) if va < vb else (vb, va); ua, ub = (U[a], U[b]) if va < vb else (U[b], U[a])
            for q, x, y in ed.setdefault(k, []):
                if abs(x - ua).max() < 1e-5 and abs(y - ub).max() < 1e-5: par[find(p.index)] = find(q)
            ed[k].append((p.index, ua, ub))
    g = {}
    for p in me.polygons: g.setdefault(find(p.index), []).append(p.index)
    mw = o.matrix_world
    for f in g.values():
        ps = [me.polygons[i] for i in f]; A_ = sum(p.area for p in ps) + 1e-12; c = mw @ (sum((p.center * p.area for p in ps), Vector()) / A_); k = dens(c, A_, me.materials[ps[0].material_index].name); L_ = [l for p in ps for l in p.loop_indices]; m = U[L_].mean(0); U[L_] = m + (U[L_] - m) * k
    uv.foreach_set('uv', U.ravel())


def two_pass(objs, gnd, gone, png, size, samples):
    """地面だけは、店をどけた光で焼く（店が消えたあとに黒い跡が残らないように）。2枚を1枚に合わせる"""
    from PIL import Image
    masks = []; sp = kit._spread
    def spread(img, size, px=8): a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a); masks.append(a.reshape(size, size, 4)[::-1, :, 3] > .5); sp(img, size, px)
    kit._spread = spread; r1 = bake([o for o in objs if o not in gnd], png + '1.png', size, samples, unwrap=False)
    for o in gone: o.hide_render = True
    r2 = bake(gnd, png + '2.png', size, samples, unwrap=False)
    for o in gone: o.hide_render = False
    kit._spread = sp; d = lambda f, r: (lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4) * r)(np.asarray(Image.open(f)).astype(np.float32) / 255); a, b = d(png + '1.png', r1), d(png + '2.png', r2)
    m = np.where(masks[1][..., None], b, np.where(masks[0][..., None], a, np.maximum(a, b))); r = max(r1, r2); v = np.clip(m / r, 0, 1); v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055); Image.fromarray((v * 255 + .5).astype(np.uint8)).save(png); os.remove(png + '1.png'); os.remove(png + '2.png'); return r


def bake_field(objs, gnd, gone, out, sizeA=2048, sizeB=1024, samples=(32, 40)):
    """bake2 と同じ2枚の焼き込み。近い所を細かく、遠い地面や屋根を粗く割りつける"""
    solid_decals(True)
    for o in objs:
        me = o.data; me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); l = me.uv_layers.get('LM') or me.uv_layers.new(name='LM'); me.uv_layers.active = l
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=.2); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    def dens(c, a, m):
        d = min(math.dist(c, (c.x * 0 + max(-.8, min(.8, c.x)), y, 1.2)) for y in (1.3, 3, 5, 7, 9, 11, 13, 14.8)); k = min(1., max(.10, 2.6 / max(d, .1)))
        if m in ('froof', 'fsoffit'): k *= .6
        if m == 'fground': k = max(.045, k * .16)
        if m in ('fpath', 'fedge'): k *= .34
        if m in ('fbark', 'frock'): k *= .5
        return k * (1.5 if a < .003 else 1.)
    for o in objs: island_scale(o, dens)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin_method='FRACTION', margin=2.2 / sizeA, rotate=True); bpy.ops.object.mode_set(mode='OBJECT'); print('packed', flush=True)
    for l in lampsL: l.hide_render = True
    world(*day_world); ra = two_pass(objs, gnd, gone, out + '/lmA.png', sizeA, samples[0])
    for l in lampsL: l.hide_render = False
    sun.hide_render = True; world((0, 0, 0), 0); rb = bake(objs, out + '/lmB.png', sizeB, samples[1], unwrap=False); sun.hide_render = False; world(*day_world); solid_decals(False); return {'rangeA': ra, 'rangeB': rb}


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    poses = {'ref': ((0, 1.25, 1.57), (.45, 16, 2.55), 62), 'port': ((0, 1.25, 1.57), (.1, 16, 2.6), 75), 'mid': ((0, 8.5, 1.57), (0, 16, 2.6), 62), 'porch': ((0, 12.6, 1.57), (0, 16, 1.75), 62), 'door': ((0, 14.55, 1.5), (0, 16, 1.32), 75),
             'bay': ((2.5, 9.5, 1.57), (7, 16.5, 1.9), 55), 'back': ((0, 14, 1.57), (0, 0, 1.6), 70), 'end': ((.35, 11.3, 1.57), (.2, 15.4, .95), 62), 'props': ((.6, 12.9, 1.35), (.7, 14.3, 0), 50), 'coat': ((-.7, 12.4, 1.6), (-.65, 14.3, 1.7), 50), 'lan': ((-1.2, 14.7, 1.8), (-1.6, 16, 1.9), 45), 'line': ((1.5, 14.6, 1.6), (1.5, 17.2, 0), 60), 'top': ((2, -2, 14), (2, 13, 0), 60)}
    if '--count' in sys.argv:
        tri = lambda q: sum(len(p.vertices) - 2 for o in q for p in o.data.polygons)
        for n, q in dict(house=HS + PO, glow=GLOW, ground=GR, static=ST, doors=[door_L, door_R], lamps=[lan_L, lan_R, sgn, glb], tree=[trA, trE], ends=ends[1:], shrubs=[SHR], bd=BD, protos=protos).items(): print(n, tri(q))
        big = {}
        for q in HS: k = q.name.split('.')[0]; big[k] = big.get(k, 0) + tri([q])
        print(sorted(big.items(), key=lambda q: -q[1])[:16]); [print(q.name, tri([q])) for q in ends + protos]
    if '--look' in sys.argv:
        i = sys.argv.index('--look'); inst = scatter(GL); insE = None; bpy.context.scene.cycles.transparent_max_bounces = 40
        for p in sys.argv[i + 1].split(','):
            e = p in ('line', 'end', 'props', 'coat')
            if e and insE is None: insE = scatter(GE)
            for q in ends + (insE or []): q.hide_render = not e
            for q in HS + PO + [SHR] + GLOW + [door_L, door_R, text_L, text_R, lan_L, lan_R, sgn, glb]: q.hide_render = e
            render(f'{out}/look_{p}.png', *poses[p][:2], int(sys.argv[i + 2]), int(sys.argv[i + 3]), poses[p][2], int(sys.argv[i + 4]) if len(sys.argv) > i + 4 else 16)

    if '--meta' in sys.argv:
        r = json.load(open(out + '/room.json')); r.update(META); json.dump(r, open(out + '/room.json', 'w'))
    if '--bake' in sys.argv:
        t0 = time.time(); sc = bpy.context.scene
        keepf = [q for q in HS if q.name.split('.')[0] in ('gable', 'wing', 'dmf', 'gs', 'side', 'bb')]; house = join('field_house', [q for q in HS if q not in keepf]); gnd = join('field_ground', GR[:1]); pth_ = join('field_path', GR[1:]); pth_.visible_shadow = pth_.visible_diffuse = False; por = join('field_porch', PO); por.visible_shadow = por.visible_diffuse = False; stat = join('field_static', ST); glow = join('field_winlight', GLOW)
        away = BD + protos + [SHR, trE] + ends[1:]                              # 見え方の計算からはずす
        for q in away: sc.collection.objects.unlink(q)
        cull([house], [(x, y, h) for h in (1.0, 1.65) for y in (1.2, 4, 7, 10, 12.5, 14.2, 15.4) for x in (-.85, 0, .85)] + [(x, 9.5, 1.6) for x in (-1.2, 1.4)] + [(.55, 15.2, 1.6), (-.55, 15.2, 1.6), (0, 13, 1.6)])
        for q in away: sc.collection.objects.link(q)
        house = join('field_house', [house] + keepf)
        lit = [house, por, gnd, pth_, stat, trA, door_L, door_R, lan_L, lan_R, sgn, glb] + ends
        inst = scatter(GL)
        for q in inst: q.visible_diffuse = True                                 # 草の根もとの影
        sc.cycles.transparent_max_bounces = 6
        r = bake_field(lit, [gnd, pth_] + ends, [house, por, door_L, door_R, lan_L, lan_R, sgn, glb], out, *((1024, 512, (6, 8)) if 'FAST' in os.environ else ()))
        for q in inst: bpy.data.objects.remove(q)
        r.update(id='field', **META); r = json.loads(json.dumps(r))
        for q in {o.data for o in lit + BD + [SHR, glow]}:                      # 端数を丸めて、圧縮をききやすくする
            a = np.empty(len(q.vertices) * 3, np.float32); q.vertices.foreach_get('co', a); q.vertices.foreach_set('co', np.round(a * 4096) / 4096)
            u = q.uv_layers['UVMap'].data; a = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', a); u.foreach_set('uv', np.round(a * 2048) / 2048)
        export(lit + [text_L, text_R, glow, SHR] + BD + protos, out + '/room.glb'); json.dump(r, open(out + '/room.json', 'w')); print('total', round(time.time() - t0), 's', {k: r[k] for k in ('rangeA', 'rangeB')})
