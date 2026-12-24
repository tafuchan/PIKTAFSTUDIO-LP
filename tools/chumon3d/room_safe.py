"""金庫の食堂（sc06）とクリームの間（sc07）。python3 room_safe.py OUT [--look 名前 幅 高さ | --bake]
専用の質感は safe_tex.py で作る。"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit, random
from ornate import _mesh, leaf, rose, picture_frame
random.seed(7)
YD, YA, L, H, HA = 5.0, 5.2, 8.2, 3.6, 3.4
DIN = [(-1.5, 0), (2.6, 0), (2.6, YD), (-1.5, YD)]
ALC = [(-1.5, YA), (1.9, YA), (1.9, L), (-1.5, L)]
AX0, AX1, AH = -.80, 1.00, 2.42                       # 奥の間への口
PTS = [(-1.5, 0), (2.6, 0), (2.6, YD), (AX1, YD), (AX1, YA), (1.9, YA), (1.9, L), (-1.5, L), (-1.5, YA), (AX0, YA), (AX0, YD), (-1.5, YD)]
reset()
T, Rz, Rx, Ry = Matrix.Translation, *[(lambda ax: lambda a: Matrix.Rotation(a, 4, ax))(x) for x in 'ZXY']
sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians
wp = mat('wall', 'safe_wall', size=1.4, rough=.88)
wp2 = mat('wall2', 'safe_wall2', size=1.15, rough=.8)
mh = mat('mahog', 'safe_mahog', size=.8, rough=.38)
cw = mat('cream', 'm_creamwood', size=.9, rough=.48)
lq = mat('lacquer', 'gun_lacquer', size=.9, rough=.13); INFO['lacquer']['env'] = 2.4; le = mat('lacquer_edge', 'gun_lacquer_edge', size=.7, rough=.3)      # room_gun.py の黒い扉と同じ
pl = mat('plaster', 'm_ceiling', size=1.9, rough=.95)
br = mat('brass', 'm_gold', size=.35, rough=.3)
fl = mat('floor', 'floor_plum', size=.80, rough=.3)
fb = mat('boards', 'safe_boards', size=.66, rough=.2)
rs = mat('rosecloth', 'safe_rose', size=.55, rough=.85)
vl = mat('velvet', 'safe_velvet', size=.35, rough=.95)
vd = mat('velvetdark', 'safe_velvet', color='#ffffff', size=.35, rough=1)
bk = mat('black', 'safe_black', size=.8, rough=.32)
ed = mat('worn', 'safe_edge', size=.42, rough=.35)
li = mat('lining', 'safe_lining', size=.7, rough=.8)
bw = mat('bent', 'safe_bent', size=.42, rough=.25)
wh = mat('white', 'safe_white', size=.8, rough=.55)
cr = mat('whip', 'safe_cream', size=.4, rough=.42)
bd = mat('board', 'safe_board', size=1.4, rough=.95)
ln = mat('linen', 'safe_linen', size=.6, rough=.95)
lace = mat('lace', alpha='lace', rough=.95)
lace2 = mat('laceB', alpha='lace', rough=.95)
clo = mat('clothlace', alpha='safe_cloth', rough=.95)
frg = mat('fringe', alpha='safe_fringe', rough=.6)
gls = mat('glassbowl', alpha='safe_glass', rough=.06)
grm = mat('glassrim', alpha='safe_glassrim', rough=.06)
frost = mat('glassfrost', color='#cdbdd0', rough=.4)
glass = mat('shade', color='#ffe9c2', rough=.35, emit='#ffcf8e', emit_strength=.42, two_sided=True)
pinkr = mat('shaderim', color='#e58a80', rough=.4, emit='#ff9a7a', emit_strength=.18, two_sided=True)
bulb = mat('bulb', color='#fff4dc', emit='#fff0cf', emit_strength=5)
hole = mat('hole', color='#120c10', rough=1)
petalp = mat('petal', color='#f0809a', rough=.8); petal2 = mat('petal2', color='#f8b4c8', rough=.85)
green = mat('leafgreen', color='#5e8a48', rough=.8)
leather = mat('wallet', 'm_leather', size=.3, rough=.5)
silver = mat('silver', color='#e8e4e6', rough=.18)
pearl = mat('pearl', color='#f4ece6', rough=.15); ruby = mat('ruby', color='#c81e46', rough=.08)
pushp = img_mat('plate_push', 'p_push.jpg', .3); pullp = img_mat('plate_pull', 'p_pull.jpg', .3)
S = []


def flat(o, su, sv, faces):
    """光の絵を切れ目なく焼くための展開（PG）を持たせる。faces: 面ごとの (u,v) の並び"""
    l = o.data.uv_layers.new(name='PG')
    for p, q in zip(o.data.polygons, faces):
        for li, (u, v) in zip(p.loop_indices, q): l.data[li].uv = (u * su + 1e-4, v * sv + 1e-4)
    o.data.uv_layers.active_index = 0


def lathe(name, profile, material, M=I4, steps=32, ripple=None):
    """kit の lathe と同じ形。口のあいた形でも面が必ず外を向き、絵と光が継ぎ目なく巻きつく"""
    n = len(profile); ac = [0.]; [ac.append(ac[-1] + math.hypot(b[0] - a[0], b[1] - a[1])) for a, b in zip(profile, profile[1:])]
    R = max(p[0] for p in profile); W = 2 * math.pi * R; bm = bmesh.new(); g = []
    for s in range(steps):
        a = 2 * math.pi * s / steps; row = []
        for i, (r, z) in enumerate(profile): k = ripple(a, i / (n - 1)) if ripple else 1; row.append(bm.verts.new((math.cos(a) * r * k, math.sin(a) * r * k, z)))
        g.append(row)
    F = []; area = 0
    for s in range(steps):
        for i in range(n - 1): F.append(((s, i), (s + 1, i), (s + 1, i + 1), (s, i + 1)))
    for a, b in zip(profile, profile[1:]): area += (a[0] + b[0]) / 2 * (b[1] - a[1])          # 正なら下から上へ＝外向き
    if area < 0: F = [q[::-1] for q in F]
    for q in F: bm.faces.new([g[s % steps][i] for s, i in q])
    uv = [[(s / steps, ac[i]) for s, i in q] for q in F]; o = kit._obj(name, bm, material, I4, uv=None)
    l = o.data.uv_layers.new(name='UVMap'); z = material.get('size', 1.); rep = max(1, round(W / z)) if W > .5 * z else W / z
    for p, q in zip(o.data.polygons, uv):
        for li, (u, v) in zip(p.loop_indices, q): l.data[li].uv = (u * rep, v / z)
    flat(o, W, 1, uv); pg = o.data.uv_layers['PG']
    for p in o.data.polygons:                            # 平らな円盤の面は、上から見た展開のまま
        rr = [math.hypot(*o.data.vertices[i].co.xy) for i in p.vertices]
        if max(rr) > .10 and max(rr) - min(rr) > .05 and abs(p.normal.z) > .97:
            for li in p.loop_indices: c = o.data.vertices[o.data.loops[li].vertex_index].co; pg.data[li].uv = (0, 0); l.data[li].uv = (c.x / z, c.y / z)
    o.data.transform(M)
    if M.determinant() < 0: o.data.flip_normals()
    o.data.set_sharp_from_angle(angle=math.radians(36)); return o


def tube(name, pts, r, material, M=I4, res=8, cyclic=False, radii=None): return utube(name, pts, r, material, M, 6 if res <= 6 else 8, radii, cyclic)


# ---------- 小道具 ----------
def grid(name, fn, nu, nv, m, M=I4, uv=None, wrap=False, smooth=True, flip=False, pg=True):
    """fn(u,v)→点。uv(u,v)→絵の座標。wrap: u の端どうしをつなぐ"""
    bm = bmesh.new(); ul = bm.loops.layers.uv.new('UVMap')
    if pg: ug = bm.loops.layers.uv.new('PG')
    n = nu if wrap else nu + 1
    g = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(n)]
    P = [[g[i % n][j].co for j in range(nv + 1)] for i in range(nu + 1)]
    su = max(sum((P[i + 1][j] - P[i][j]).length for i in range(nu)) for j in range(0, nv + 1, max(1, nv // 3))); sv = max(sum((P[i][j + 1] - P[i][j]).length for j in range(nv)) for i in range(0, nu, max(1, nu // 4)))
    for i in range(nu):
        for j in range(nv):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if flip: q = q[::-1]
            f = bm.faces.new([g[a % n][b] for a, b in q])
            for lp, (a, b) in zip(f.loops, q):
                lp[ul].uv = uv(a / nu, b / nv) if uv else (a / nu, b / nv)
                if pg: lp[ug].uv = (a / nu * su + 1e-4, b / nv * sv + 1e-4)
    return kit._obj(name, bm, m, M, smooth=smooth, uv=None)


def utube(name, pts, r, m, M=I4, nr=12, radii=None, cyclic=False, flat=1., vrep=1.):
    """長さと周りに絵を貼れる管（ガラスの取っ手）"""
    P = [Vector(p) for p in pts]; n = len(P); fr = []; up = pt_ = None
    for i in range(n):
        d1 = (P[i] - P[i - 1]).normalized() if cyclic or i else (P[1] - P[0]).normalized(); d2 = (P[(i + 1) % n] - P[i]).normalized() if cyclic or i < n - 1 else d1
        t = (d1 + d2).normalized(); up = (t.orthogonal() if abs(t.z) > .9 else Vector((0, 0, 1))) if up is None else pt_.rotation_difference(t) @ up; pt_ = t
        up = (up - t * up.dot(t)).normalized(); b = d2 - d1; c = max(.6, math.sqrt(max(0, (1 + d1.dot(d2)) / 2)))
        fr.append((up.copy(), t.cross(up), b.normalized() if b.length > 1e-3 else Vector((0, 0, 0)), 1 / c - 1))      # 角は留め継ぎのぶんだけ広げる
    k = n if cyclic else n - 1

    def fn(u, v):
        i = round(v * k) % n; a = u * 2 * pi; e, s, b, w = fr[i]; q = r * (radii[i] if radii else 1); o = e * cos(a) * q + s * sin(a) * q * flat
        return P[i] + o + b * (o.dot(b) * w)
    if m.name.startswith('glass'): uv = lambda u, v: (u, v * vrep)
    else: ln_ = sum((b - a).length for a, b in zip(P, P[1:])); z = m.get('size', 1.); uv = lambda u, v: (u * 2 * pi * r / z, v * ln_ / z)
    return grid(name, fn, nr, k, m, M, uv=uv, wrap=True)


def edge_worn(o, m, thr=.985):
    """面とりの面だけ、すれて明るくなった縁の質感にする"""
    o.data.materials.append(m); k = len(o.data.materials) - 1
    for p in o.data.polygons:
        if max(abs(c) for c in p.normal) < thr: p.material_index = k
    return o


def planks(name, wall, m, h=.95, w=.115, a=0., b=None):
    """縦の羽目板の腰板。幅木・上框・笠木つき"""
    out = []; spans = []; x = a; b = b or wall.L
    for o in sorted(o for o in wall.open if o[2] < h - .01): spans.append((x, o[0])); x = o[1]
    spans.append((x, b))
    for q, (a, b) in enumerate(spans):
        if b - a < .05: continue
        B = lambda s, *c, bv=.004, g='x': out.append(box(f'{name}{q}{s}', *c, m, bv, wall.M, g))
        B('b', a, b, 0, .036, 0, .15, bv=.008); B('b2', a, b, 0, .026, .15, .172, bv=.008)
        B('r', a, b, 0, .026, h - .13, h - .045); B('c', a, b, 0, .055, h - .042, h, bv=.012); B('v', a, b, 0, .038, h - .062, h - .042, bv=.008)
        n = max(1, round((b - a) / w)); ww = (b - a) / n; pr = []
        for i in range(n): l = a + i * ww; pr += [(l, .003), (l + .007, .012), (l + ww - .007, .012)]
        pr.append((b, .003)); bm = bmesh.new(); ul = bm.loops.layers.uv.new('UVMap')
        for i, (p, r) in enumerate(zip(pr, pr[1:])):
            f = bm.faces.new([bm.verts.new((c[0], c[1], z)) for c, z in ((r, .16), (p, .16), (p, h - .12), (r, h - .12))]); of = (i // 3) * .37
            for lp in f.loops: c = lp.vert.co; lp[ul].uv = (c.x / .8 + of, c.z / .8 + of)
        out.append(kit._obj(f'{name}{q}p', bm, m, wall.M, smooth=False, uv=None))
    return out


def casing(name, M, x0, x1, h, m, w=.13, back=.2, z0=0., head=True):
    """彫りのある額縁（溝3本）と台座"""
    r = []
    for s, a in (('l', x0 - w), ('r', x1)):
        r.append(box(name + s, a, a + w, 0, .03, z0, h, m, .006, M, 'z'))
        for k in (.25, .5, .75): r.append(box(name + s + f'{k}', a + w * k - .010, a + w * k + .010, .02, .041, z0 + .24, h - .03, m, .008, M, 'z'))
        r.append(box(name + s + 'p', a - .010, a + w + .010, 0, .05, z0, z0 + .21, m, .008, M, 'z'))
    if head: r.append(box(name + 't', x0 - w - .015, x1 + w + .015, 0, .045, h, h + .12, m, .006, M, 'x')); r.append(box(name + 't2', x0 - w - .04, x1 + w + .04, 0, .075, h + .12, h + .15, m, .012, M, 'x')); r.append(box(name + 't3', x0 - w - .025, x1 + w + .025, 0, .055, h + .10, h + .12, m, .008, M, 'x'))
    return r


def ball(m, M, r, n=10): return lathe('ball', [(.0001, r), (r * .5, r * .866), (r * .866, r * .5), (r, 0), (r * .8, -r * .6)], m, M @ Rx(-pi / 2), n)


def crown3(m, M, w, d=.010):
    """王冠の浮き彫り（XZ 平面、+Y が手前、底の中心が原点）"""
    k = w / 2; pk = [(-1, .78), (-.52, 1.0), (0, 1.14), (.52, 1.0), (1, .78)]; ol = [(-.70, 0), (.70, 0), (.78, .22), (1.0, .78)]
    for a, b in zip(pk[::-1], pk[::-1][1:]): ol += [((a[0] + b[0]) / 2 * .92 + .03 * (1 if a[0] > 0 else -1), .42), b]
    o = [extrude('cr', [(x * k, z * k * 1.05) for x, z in ol], d, m, M @ T((0, d / 2, 0)), d * .3, 1)]
    for x, z in pk: o.append(ball(m, M @ T((x * k, d * .6, z * k * 1.05 + k * .10)), k * .115, 8))
    o.append(tube('crb', [(x * k, d + .001 + .003 * (1 - x * x), .12 * k) for x in (-.74, -.4, 0, .4, .74)], k * .07, m, M, 4))
    for x in (-.45, 0, .45): o.append(ball(m, M @ T((x * k, d * .9, .33 * k)), k * .07, 6))
    return o


def fleaf(m, M, ln, w):
    """小さな月桂樹の葉（+X へ伸びる）"""
    v = [(0, 0, 0)] + [(ln * t, .0035 if s else .007, s * w * q) for t, q in ((.3, .42), (.62, .46)) for s in (-1, 0, 1)] + [(ln, .001, 0)]
    f = [(0, 2, 1), (0, 3, 2), (1, 2, 5, 4), (2, 3, 6, 5), (4, 5, 7), (5, 6, 7)]
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in v]
    for q in f: bm.faces.new([vs[i] for i in q])
    bm.normal_update()
    if sum(x.normal.y for x in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    return kit._obj('fl', bm, m, M)


def emblem(m, M, s=1.):
    """王冠と月桂樹（中心が原点）"""
    o = crown3(m, M @ T((0, 0, .035 * s)), .135 * s, .007)
    for q in (-1, 1):
        A = lambda t: (q * .125 * s * sin(t), -.02 * s - .135 * s * cos(t))
        ts = [rad(4 + i * 12.2) for i in range(12)]
        o.append(tube('lst', [(A(t)[0], .003, A(t)[1]) for t in ts], .0022 * s, m, M, 4))
        for i, t in enumerate(ts[1:]):
            x, z = A(t); tg = math.atan2(sin(t), q * cos(t)); z_ = .92 - .03 * i
            for sd in (-1, 1): o.append(fleaf(m, M @ T((x, .002, z)) @ Ry(-(tg + sd * .62)), .046 * s * z_, .026 * s * z_))
    for q in (-1, 1):                                # 結び目
        o.append(tube('kn', [(q * .045 * s * sin(u * pi) * (.4 + .6 * u), .004, -.158 * s + .020 * s * sin(u * 2 * pi)) for u in [k / 16 for k in range(17)]], .0032 * s, m, M, 4))
        o.append(tube('kt', [(q * (.004 + .045 * u) * s, .004, (-.160 - .032 * u) * s) for u in (0, .3, .6, 1)], .0032 * s, m, M, 4, radii=[1, 1.2, 1.4, .6]))
    return o


def goldline(m, M, x0, x1, z0, z1, w=.0045, c=.03, orn=.05):
    """角をけずった金の細線と、四すみの唐草"""
    p = [(x0 + c, z0), (x1 - c, z0), (x1, z0 + c), (x1, z1 - c), (x1 - c, z1), (x0 + c, z1), (x0, z1 - c), (x0, z0 + c)]
    o = [tube('gl', [(x, .0005, z) for x, z in p], w, m, M, 4, True)]
    for sx, x in ((1, x0), (-1, x1)):
        for sz, z in ((1, z0), (-1, z1)):
            for a, b in ((1, 0), (0, 1)):
                sp = []
                for i in range(15):
                    t = i / 14; rr = orn * .30 * (1 - .75 * t); th = -pi / 2 + t * 2 * pi * 1.15
                    sp.append((orn * .75 + rr * cos(th), orn * .32 + rr * sin(th)))
                sp = [(orn * .1, orn * .10), (orn * .4, orn * .04)] + sp
                o.append(tube('sc', [(x + sx * (u if a else v), .001, z + sz * (v if a else u)) for u, v in sp], .0034, m, M, 4, radii=[.4, .8] + [1.1 - .06 * i for i in range(15)]))
            o.append(fleaf(m, M @ T((x + sx * orn * .3, .001, z + sz * orn * .3)) @ Ry(-math.atan2(sz, sx)), orn * .62, orn * .4))
    return o


# ---------- 部屋の殻 ----------
wB, wR, wF, wL = room_poly(DIN, H); aB, aR, aF, aL = room_poly(ALC, HA)
DW, DH = .95, 2.15
wB.hole(2.6 - DW / 2, 2.6 + DW / 2, 0, DH); aF.hole(2.25 - DW / 2, 2.25 + DW / 2, 0, DH)
FZ0, FZ1 = AH + .13, 3.14                              # 半円窓
for w, x0, x1 in ((wF, AX0 + 1.5, AX1 + 1.5), (aB, 1.9 - AX1, 1.9 - AX0)): w.hole(x0, x1, 0, FZ1)
WIN = [(1.02, 2.22), (2.72, 3.92)]; WZ = (.98, 2.80); AW = (.62, 2.02)
for a, b in WIN: wL.hole(a, b, *WZ)
aL.hole(*AW, *WZ)
for n, ws, m in (('d', (wB, wR, wF, wL), wp), ('a', (aB, aR, aF, aL), wp2)):
    for i, w in enumerate(ws): S.append(w.skin(f'wall{n}{i}', m)); S += planks(f'ws{n}{i}', w, mh)
S += [slab('floorD', DIN, 0, fl), slab('floorA', [(-1.5, YA - .0), (1.9, YA), (1.9, L), (-1.5, L)], 0, fb), slab('ceilD', DIN, H, pl, up=False), slab('ceilA', ALC, HA, pl, up=False)]
S.append(box('sillA', AX0 - .0, AX1 + .0, YD - .02, YA + .02, -.02, .008, mh, .004, grain='x'))
S += [box('sillF', .75 - DW / 2 - .02, .75 + DW / 2 + .02, L - .005, L + .17, -.01, .006, mh, .003, grain='x'), box('sillB', -DW / 2 - .02, DW / 2 + .02, -.17, .005, -.01, .006, mh, .003, grain='x')]
# 天井の梁と廻り縁
S.append(crown_poly('crD', DIN, H, mh, .17)); S.append(crown_poly('crA', ALC, HA, mh, .13))
for y in (1.55, 3.55): S.append(box(f'bm{y}', -1.5, 2.6, y - .075, y + .075, H - .15, H + .02, mh, .012, grain='x'))
S.append(box('bmy', .1 - .06, .1 + .06, 0, YD, H - .11, H + .02, mh, .012, grain='y'))
for w, xs in ((wF, (.045, wF.L - .045)), (wB, (.045, wB.L - .045))):       # 隅柱
    for x in xs: S.append(box('post', x - .05, x + .05, 0, .06, .9, H - .1, mh, .010, w.M, 'z'))

# 奥の間への口（通り抜けの厚み・額縁・半円窓）
S += [box('jl', AX0 - .02, AX0, YD, YA, 0, FZ1, mh, 0, grain='z'), box('jr', AX1, AX1 + .02, YD, YA, 0, FZ1, mh, 0, grain='z')]
S.append(box('tr', AX0, AX1, YD + .02, YA - .02, AH, FZ0, mh, .006, grain='x'))
acx = (AX0 + AX1) / 2; ahw = (AX1 - AX0) / 2


def fan(tag, M, x0, x1):
    cx, a, b = (x0 + x1) / 2, (x1 - x0) / 2 - .07, FZ1 - FZ0 - .07; N = 40; o = []
    zb = FZ0 + .012; e = lambda t, k=1.: (cx + a * k * cos(t), zb + b * k * sin(t))
    bm = bmesh.new(); ul = bm.loops.layers.uv.new('UVMap')                 # 三角小間の板
    for i in range(N):
        t0, t1 = pi * i / N, pi * (i + 1) / N; q = []
        for t in (t0, t1):
            x, z = e(t); k = min((x1 - cx) / max(1e-6, abs(cos(t))), (FZ1 - zb) / max(1e-6, sin(t))); q.append(((x, z), (cx + k * cos(t), zb + k * sin(t))))
        f = bm.faces.new([bm.verts.new((p[0], -.045, p[1])) for p in (q[0][0], q[1][0], q[1][1], q[0][1])])
        for lp in f.loops: lp[ul].uv = (lp.vert.co.z / .8, lp.vert.co.x / .8)
    o.append(kit._obj('sp', bm, mh, M, smooth=False, uv=None))
    pr = [(-.012, -.09), (-.012, -.03), (.0, -.018), (.018, -.014), (.030, -.022), (.044, -.030), (.05, -.045)]   # (外へ, 手前へ) の縁どり
    v = []; f = []; n = len(pr)
    for i in range(N + 1):
        t = pi * i / N; nx, nz = cos(t) / a, sin(t) / b; l = math.hypot(nx, nz); x, z = e(t); v += [(x + nx / l * d, y, z + nz / l * d) for d, y in pr]
    f = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(N) for j in range(n - 1)]
    o.append(_mesh('ar', v, f, mh, M))
    for k in range(1, 8):
        t = pi * k / 8; p, q = e(t, .14), e(t, 1.0); o.append(tube('mu', [(p[0], -.06, p[1]), (q[0], -.06, q[1])], .011, mh, M, 6))
    o.append(tube('mr', [(e(pi * i / 20, .55)[0], -.06, e(pi * i / 20, .55)[1]) for i in range(21)], .009, mh, M, 6))
    o.append(lathe('hub', [(.0001, .03), (.05, .026), (.085, .012), (.09, 0)], mh, M @ T((cx, -.06, zb)) @ Rx(-pi / 2), 24))
    g = [(cx - a, -.075, zb)] + [(e(pi - pi * i / 32)[0], -.075, e(pi - pi * i / 32)[1]) for i in range(33)]
    o.append(_mesh('gp', g, [tuple(range(len(g)))], frost, M)); o[-1].name = 'gp'
    if (o[-1].data.polygons[0].normal.dot(M.to_3x3() @ Vector((0, 1, 0)))) < 0: o[-1].data.flip_normals()
    o += casing('ca' + tag, M, x0, x1, FZ1, mh); o.append(box('tb' + tag, x0, x1, -.03, .025, AH + .0, FZ0 + .012, mh, .008, M, 'x'))
    return o


S += fan('d', wF.M, AX0 + 1.5, AX1 + 1.5) + fan('a', aB.M, 1.9 - AX1, 1.9 - AX0)

# ---------- 扉 ----------
S += door_trim('tB', wB, 2.6 - DW / 2, 2.6 + DW / 2, DH, mh, w=.125) + door_trim('tF', aF, 2.25 - DW / 2, 2.25 + DW / 2, DH, cw, w=.125)


def plate(M_, y_, t, x, m, face): return card('pl', .09, .06, m, M_ @ T((x, y_ + face * (t / 2 + .003), 1.19)) @ (I4 if face > 0 else Rz(pi)))


fx = 2.25
door_next = panel_door('door_next', aF, fx - DW / 2, fx + DW / 2, DH, cw, br, extra=[lambda M_, y_, t: plate(M_, y_, t, fx + DW / 2 - .055, pushp, 1)])
note = join('safe_note', pinned('safe_note', aF.M, fx, 1.54, .43, .45, img_mat('note', 'n_cream_front.jpg', .9), br, y=-.035))
back = Wall((-1.5, 0), (2.6, 0), H)


def black_back(name, wall, x0, x1, h, t=.045, y=.06):
    """room_gun.py の black_door と同じ表（大きな鏡板1枚の下に2枚）。裏は文字を書く一枚板"""
    M = wall.M; r = []; g = .004; a, b, top = x0 + g, x1 - g, h - g; st = .11; c = (a + b) / 2
    B = lambda s, *q, gr='z', bv=.004: r.append(box(name + s, *q, lq, bv, M, gr)); f = lambda k: (y - t / 2 + k, y + t / 2 - k)
    B('sl', a, a + st, *f(0), .008, top); B('sr', b - st, b, *f(0), .008, top); B('m', c - st / 2, c + st / 2, *f(0), .20, .80)
    for i, (z0, z1) in enumerate(((.008, .20), (.80, .97), (1.98, top))): B(f'r{i}', a + st, b - st, *f(0), z0, z1, gr='x')
    for q, (l, e, z0, z1) in enumerate(((a + st, b - st, .97, 1.98), (a + st, c - st / 2, .20, .80), (c + st / 2, b - st, .20, .80))):
        B(f'p{q}', l, e, y - .006, y + .006, z0, z1, bv=0)
        for d, k, w in ((0, .004, .014), (.014, .010, .012)):
            for s_, c4 in enumerate(((l + d, e - d, z0 + d, z0 + d + w), (l + d, e - d, z1 - d - w, z1 - d), (l + d, l + d + w, z0 + d, z1 - d), (e - d - w, e - d, z0 + d, z1 - d))): B(f'k{q}{s_}{d}', c4[0], c4[1], y, y + t / 2 - k, c4[2], c4[3], gr='x' if s_ < 2 else 'z', bv=.003)
        m = .058; B(f'q{q}', l + m, e - m, y, y + t / 2 - .008, z0 + m, z1 - m, bv=.012)
    B('bk', a + .02, b - .02, y - t / 2 - .004, y - t / 2 + .012, .06, top - .05)
    for q, c4 in enumerate(((c - .39, c + .39, 1.0, 1.03), (c - .39, c + .39, 2.02, 2.05), (c - .39, c - .36, 1.0, 2.05), (c + .36, c + .39, 1.0, 2.05), (a + .1, b - .1, .2, .225), (a + .1, b - .1, .85, .875), (a + .1, a + .125, .2, .875), (b - .125, b - .1, .2, .875))): B(f'bf{q}', c4[0], c4[1], y - t / 2 - .014, y - t / 2, c4[2], c4[3], gr='x' if q % 4 < 2 else 'z', bv=.006)
    [edge_worn(o, le) for o in r]; kx = b - .055
    for sd in (1, -1):
        yy = y + sd * t / 2; r.append(box(name + f'pl{sd}', kx - .028, kx + .028, min(yy, yy + sd * .006), max(yy, yy + sd * .006), .92, 1.12, br, .002, M)); K = M @ T((kx, yy, 1.05)) @ Rx(-sd * pi / 2)
        r.append(lathe(name + f'kn{sd}', [(0.0001, .062), (.018, .06), (.027, .048), (.028, .04), (.02, .028), (.011, .022), (.011, .006), (.02, .004), (.02, 0)], br, K, 20)); r.append(lathe(name + f'kh{sd}', [(.0001, .003), (.006, .003), (.006, 0)], hole, M @ T((kx, yy + sd * .006, .965)) @ Rx(-sd * pi / 2), 12))
    for hz in (.25, 1.1, h - .3): r.append(tube(name + f'hg{hz}', [(a, y + t / 2 + .004, hz - .05), (a, y + t / 2 + .004, hz + .05)], .008, br, M))
    r.append(plate(M, y, t, x1 - .055, pushp, 1)); return join(name, r, M @ Vector((a, y, 0)))


door_prev = black_back('door_prev', back, 1.5 - DW / 2, 1.5 + DW / 2, DH)
dec = [card('black_back', .70, .90, img_mat('decal_black_back', 'd_black_back.png', .6, alpha=True), wB.M @ T((2.6, -.06 + .0225 + .0095, 1.525))),
       card('pull', .09, .06, pullp, wB.M @ T((2.6 - DW / 2 + .055, -.06 + .0225 + .006, 1.2)))]
PM = wB.M @ T((2.6, .006, 2.735)); S += picture_frame('pf', PM, .66, .48, br)
S.append(card('safe_picture', .66, .48, img_mat('pic_3', 'pic_3.jpg', .5), PM @ T((0, .008, 0))))

# ---------- 窓・幕・レース ----------
def drape(name, wall, xo, side, zt, zb, tie, wt=.40, wn=.105, wb=.22, y=.14, folds=6, m=rs, nu=42, nv=17, sz=.55):
    """外がわ(xo)をそろえ、tie の高さで房ひもにしぼった幕。side=+1 は右へ広がる"""
    def fn(u, v):
        z = zt + (zb - zt) * v; k = (zt - z) / (zt - tie) if z > tie else (tie - z) / (tie - zb)
        w = wn + (wt - wn) * (cos(min(1, k) * pi / 2) ** .8 if z > tie else 0) + (0 if z > tie else (wb - wn) * sin(min(1, k * 1.6) * pi / 2))
        uu = u + .02 * sin(u * 9); am = .020 + .030 * w / wt
        yy = y + am * sin(uu * folds * 2 * pi + .8 * sin(v * 3)) + .008 * sin(uu * folds * 4 * pi + 1)
        return (xo + side * w * uu, yy, z + .01 * sin(u * folds * pi) * (v > .9))
    o = grid(name, fn, nu, nv, m, wall.M, uv=lambda u, v: (u * wt * 1.7 / sz, (1 - v) * (zt - zb) / sz))
    n = Vector((0, 0, 0))
    for p in o.data.polygons: n += p.normal * p.area
    if n.dot(wall.M.to_3x3() @ Vector((0, 1, 0))) < 0: o.data.flip_normals()
    return o


def tieback(wall, x, y, z, w):
    M = wall.M @ T((x, y, z)); o = []
    for dz in (-.018, 0, .018): o.append(utube('rp', [((w / 2 + .012) * cos(a), .052 * sin(a), dz + .008 * sin(a * 2 + dz * 90)) for a in [k * pi / 10 for k in range(20)]], .010, br, M, 6, cyclic=True))
    for dx, d in ((-.012, 0), (.02, .035)):
        o.append(tube('cd', [(dx * .3, .06, 0), (dx, .072, -.03), (dx, .068, -.06 - d)], .005, br, M, 4))
        o.append(lathe('ts', [(.0001, 0), (.010, -.004), (.015, -.018), (.010, -.030), (.014, -.036), (.019, -.10), (.020, -.13), (.0001, -.128)], br, M @ T((dx, .068, -.055 - d)), 12, ripple=lambda a, t: 1 + .10 * t * sin(a * 6)))
    return o


def swag(wall, x0, x1, zt, d0=.10, d1=.36, y=.20):
    """弓なりの上かざりと金の房"""
    W = x1 - x0; dep = lambda u: d0 + (d1 - d0) * sin(pi * u) ** .9
    Y = lambda u, v: y + .05 * sin(pi * u) * (.4 + v) + (.028 * abs(sin(v * pi * 3.5 + .4)) ** .7) * (.35 + .65 * sin(pi * u)) - .03 * v
    f = lambda u, v: (x0 + W * u, Y(u, v), zt - dep(u) * v)
    a = grid('swag', f, 40, 14, rs, wall.M, uv=lambda u, v: (u * W / .55 * .4, v * .9), flip=False)
    def g(u, v): p = f(u, 1); q = f(min(1, u + .01), 1); r = f(max(0, u - .01), 1); nx, nz = (q[2] - r[2]), -(q[0] - r[0]); l = math.hypot(nx, nz); return (p[0] + nx / l * .10 * v * .35, p[1] + .012 - .006 * v, p[2] + .012 - .10 * v)
    b = grid('fringe', g, 40, 1, frg, wall.M, uv=lambda u, v: (u * W * 1.15 / .20, 1 - v))
    n = sum((p.normal * p.area for p in a.data.polygons), Vector((0, 0, 0)))
    if n.dot(wall.M.to_3x3() @ Vector((0, 1, 0))) < 0: a.data.flip_normals()
    return [a, b]


TZ = 1.62
for q, (a, b) in enumerate(WIN):
    S += window(f'win{q}', wL, a, b, *WZ, mh, cols=3, rows=4, depth=.16)
    S.append(box('pelm', a - .24, b + .24, 0, .20, 2.99, 3.08, mh, .014, wL.M, 'x')); S.append(box('pelm2', a - .27, b + .27, 0, .235, 3.08, 3.115, mh, .012, wL.M, 'x'))
    for xo, sd in ((a - .23, 1), (b + .23, -1)):
        S.append(drape('dr', wL, xo, sd, 3.0, .30 if q == 0 else .30, TZ)); S += tieback(wL, xo + sd * .058, .14, TZ, .10)
    S += swag(wL, a - .24, b + .24, 3.0)
    S += rod('rod', wL, a - .02, b + .02, 1.90, br, y=.055)
def cafe(name, wall, x0, x1, zt, zb, m, y=.055, folds=9, amp=.016, nu=90, nv=6):
    fn = lambda u, v: (x0 + (x1 - x0) * u, y + amp * (.75 + .4 * v) * sin(u * folds * 2 * pi + .7 * sin(u * 11)) + .004 * sin(u * 40), zt + .028 - (zt + .028 - zb - .012 * abs(sin(u * folds * pi))) * v)
    return grid(name, fn, nu, nv, m, wall.M, uv=lambda u, v: (u * (x1 - x0) * 1.5 / .5, (1 - v) * (zt - zb) / .5))
cafs = [cafe(f'safe_curtain_{q + 1}', wL, a + .02, b - .02, 1.90, 1.02, lace) for q, (a, b) in enumerate(WIN)]
S += window('winA', aL, *AW, *WZ, mh, cols=4, rows=4, depth=.16)
S += rod('rodA', aL, AW[0] - .2, AW[1] + .2, 2.98, br, y=.12)
cafs += [drape('cream_curtain_1', aL, AW[0] - .17, 1, 2.99, .42, 1.42, .46, .10, .24, .12, 6, lace2, 48, 18, .55), drape('cream_curtain_2', aL, AW[1] + .17, -1, 2.99, .42, 1.42, .46, .10, .24, .12, 6, lace2, 48, 18, .55)]
for xo, sd in ((AW[0] - .17, 1), (AW[1] + .17, -1)): S.append(utube('band', [(xo + sd * .05 + .064 * cos(a), .12 + .052 * sin(a), 1.42) for a in [k * pi / 10 for k in range(20)]], .016, ln, aL.M, 6, cyclic=True))


def sky_arc(y0, y1, dep, u0, u1, z0=-.6, z1=4.6):
    """窓の外をぐるりと囲む1枚絵"""
    c, a = (y0 + y1) / 2, (y1 - y0) / 2
    def fn(u, v):
        t = pi * u; k = 1 - max(0, v - .72) ** 2 * 6; return (-1.70 - dep * sin(t) ** .7 * k, c - a * cos(t) * (1 if k > .9 else .9 + .1 * k), z0 + (z1 - z0) * v)
    return grid('sky', fn, 24, 8, bgm, uv=lambda u, v: (u0 + (u1 - u0) * u, v))
bgm = img_mat('backdrop', 'bg_safe.jpg', 1, emit=.92)
bg = join('backdrop', [sky_arc(-1.3, 5.05, 2.3, 0, 1), sky_arc(5.15, 9.2, 2.0, .30, .98)])
for p in bg.data.polygons:                              # 部屋の側を表に
    if p.normal.dot(Vector((-1.0, 3.7, 1.8)) - p.center) < 0 and p.center.y < 5.1 or p.center.y > 5.1 and p.normal.dot(Vector((-1.0, 7.2, 1.8)) - p.center) < 0: p.flip()

# ---------- 金庫 ----------
SC = Vector((-.83, 4.0, 0)); PHI = rad(30); SF = T(SC) @ Rz(PHI)          # 手前（扉の側）が -Y
W2, D0, D1 = .43, -.35, .35
FR = SF @ T((0, D0, 0)) @ Rz(pi)                                          # +Y が手前、X は左右逆
body = box('body', -W2, W2, D0, D1, .15, 1.36, bk, .035, seg=3)
cut = box('cut', -.335, .335, D0 - .1, D1 - .06, .235, 1.275, li, .0)
m_ = body.modifiers.new('b', 'BOOLEAN'); m_.operation = 'DIFFERENCE'; m_.object = cut; m_.solver = 'EXACT'; apply(body); bpy.data.objects.remove(cut)
body.data.materials.clear(); [body.data.materials.append(m) for m in (bk, ed, li)]
for p in body.data.polygons:
    c = p.center; ins = abs(c.x) < .3365 and .233 < c.z < 1.277 and c.y > D0 + .004 and (abs(abs(c.x) - .335) < .002 or abs(c.z - .235) < .002 or abs(c.z - 1.275) < .002 or abs(c.y - D1 + .06) < .002)
    p.material_index = 2 if ins else (0 if max(abs(q) for q in p.normal) > .97 else 1); p.use_smooth = not ins and p.material_index == 1
uv_world(body, .8); body.data.transform(SF)
sf = [body, edge_worn(box('cap', -W2 - .018, W2 + .018, D0 - .018, D1 + .018, 1.335, 1.40, bk, .022, SF, seg=3), ed) if False else edge_worn(box('cap', -W2 - .018, W2 + .018, D0 - .018, D1 + .018, 1.335, 1.40, bk, .022, seg=3), ed),
      edge_worn(box('plinth', -W2 - .028, W2 + .028, D0 - .028, D1 + .028, .085, .165, bk, .020, seg=3), ed)]
for o in sf[1:]: o.data.transform(SF)
for sx in (-1, 1):
    for sy, yy in ((-1, D0 + .055), (1, D1 - .055)):
        o = edge_worn(box('foot', sx * .385 - .065, sx * .385 + .065, yy - .065, yy + .065, 0, .10, bk, .014), ed); o.data.transform(SF); sf.append(o)
SHZ = (.235, .565, .985)
for z, fy in zip(SHZ[1:], (.030, .175)):
    o = edge_worn(box('shf', -.336, .336, D0 + fy, D1 - .058, z - .026, z, li, .005), ed); o.data.transform(SF); sf.append(o)
sf.append(tube('gopen', [(x, .001, z) for x, z in ((-.352, .218), (.352, .218), (.352, 1.292), (-.352, 1.292))], .006, br, FR, 4, True))
for sd in (-1, 1):
    K = SF @ T((sd * W2, 0, 0)) @ Rz(-sd * pi / 2); sf += goldline(br, K, -.285, .285, .225, 1.285, orn=.075) + emblem(br, K @ T((0, 0, .79)), 1.45)
K = SF @ T((0, D1, 0))
# 扉（閉じた向きで作り、蝶番のまわりに回す）
HX, HY = .372, D0 - .012; DO = rad(83)
DM = SF @ T((HX, HY, 0)) @ Rz(DO)
dp = []; DFW = .744
d1 = edge_worn(box('dpl', -DFW, 0, -.075, -.004, .205, 1.305, bk, .020, seg=3), ed, .97)
d2 = edge_worn(box('dplug', -DFW + .050, -.050, -.012, .052, .252, 1.258, bk, .012, seg=2), ed)
dp += [d1, d2, box('dinn', -DFW + .085, -.085, .045, .060, .29, 1.22, li, .006)]
DF = T((0, -.075, 0)) @ Rz(pi)                          # 表の飾り（+Y が手前）
dp += goldline(br, DF, .040, DFW - .040, .245, 1.265, orn=.075) + emblem(br, DF @ T((DFW / 2, 0, 1.0)), 1.15)
KX, KZ = -.60, .665                                     # 鍵穴
ES = T((KX, -.075, KZ)) @ Rx(pi / 2)
dp.append(lathe('esc', [(.0001, .012), (.030, .012), (.044, .010), (.050, .014), (.058, .012), (.062, .006), (.064, 0)], br, ES @ Matrix.Diagonal((1, 1.35, 1, 1)), 32))
for z in (-.066, .066): dp.append(ball(br, T((KX, -.086, KZ + z)) @ Rz(pi), .007, 8))
dp.append(lathe('kh', [(.0001, .0128), (.011, .0128), (.011, .010)], hole, ES @ T((0, .008, 0)), 14)); dp.append(box('kh2', KX - .0055, KX + .0055, -.0880, -.080, KZ - .032, KZ + .006, hole, 0))
for z in (.40, 1.12): dp.append(lathe('hng', [(.0001, .075), (.012, .070), (.017, .055), (.017, -.055), (.012, -.070), (.0001, -.075)], br, T((.004, -.020, z)), 14))
door = join('safe_door', dp); door.matrix_world = DM
bolts = []
for i, z in enumerate((1.10, .755, .41)):
    b = lathe('b', [(.0001, .066), (.012, .066), (.0245, .066), (.0285, .0645), (.030, .0605), (.030, .036), (.030, .010), (.030, 0)], br, Ry(-pi / 2), 24); c = lathe('b2', [(.042, 0), (.042, .006), (.040, .009), (.029, .009)], br, Ry(-pi / 2), 24)
    for o in (b, c): o.data.set_sharp_from_angle(angle=rad(18))
    b = join(f'safe_bolt_{i + 1}', [b, c]); b.parent = door; b.location = (-DFW + .050, .022, z); bolts.append(b)
# 鍵（四つ葉。軸は扉のローカル Y。原点は軸の中ほど）
kb = [utube('sh', [(0, y, 0) for y in (.075, .05, 0, -.055)], .0085, br, nr=10), lathe('col', [(.0085, -.012), (.015, -.008), (.015, .008), (.0085, .012)], br, T((0, -.055, 0)) @ Rx(pi / 2), 14), lathe('col2', [(.0085, -.005), (.012, 0), (.0085, .005)], br, T((0, -.032, 0)) @ Rx(pi / 2), 12), lathe('tip', [(.0001, .012), (.007, .010), (.0085, 0)], br, T((0, .075, 0)) @ Rx(-pi / 2), 10), box('bit', -.0035, .0035, .040, .068, -.030, 0, br, .001)]
CL = [(-.150, 0), (-.115, .034), (-.115, -.034)]; 
kp = []
for k in range(4):                                       # 四つ葉の輪をひと筆で
    a0 = pi + k * pi / 2; cx, cz = -.115 + .031 * cos(a0), .031 * sin(a0)
    for i in range(12): t = a0 - rad(98) + rad(196) * i / 11; kp.append((0, cx + .026 * cos(t), cz + .026 * sin(t)))
kb.append(utube('bow', kp, .0078, br, nr=8, cyclic=True)); kb.append(ball(br, T((0, -.115, 0)) @ Rz(pi / 2), .009, 8))
kb.append(utube('nk', [(0, -.055, 0), (0, -.066, 0)], .0085, br, nr=8))
key = join('safe_key', kb); key.parent = door; key.location = (KX, -.105, KZ)

# 天鵞絨の盆（くぼみ4つ）
TW, TD, TH = .300, .195, .052
tray = box('tray', -TW, TW, -TD, TD, 0, TH, vl, .010, seg=2)
R_ = dict(gl=(-.115, .070), wa=(.150, .045), pi=(-.135, -.105), cu=((.045, -.115), (.125, -.115)))
cutters = [lathe('c', [(.0001, .10), (.044, .10), (.044, .030), (.0001, .030)], vd, T((R_['gl'][0] + s * .054, R_['gl'][1], 0)), 28) for s in (-1, 1)]
cutters += [box('c', R_['gl'][0] - .098, R_['gl'][0] + .098, R_['gl'][1] + .010, R_['gl'][1] + .034, .031, .1, vd, 0), box('c', R_['wa'][0] - .092, R_['wa'][0] + .092, R_['wa'][1] - .064, R_['wa'][1] + .064, .022, .1, vd, .006),
            box('c', R_['pi'][0] - .080, R_['pi'][0] + .080, R_['pi'][1] - .021, R_['pi'][1] + .021, .034, .1, vd, .008)] + [lathe('c', [(.0001, .10), (.028, .10), (.028, .030), (.0001, .030)], vd, T((x, y, 0)), 24) for x, y in R_['cu']]
for c in cutters: 
    md = tray.modifiers.new('b', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = c; md.solver = 'EXACT'; apply(tray); bpy.data.objects.remove(c)
tray.data.materials.clear(); tray.data.materials.append(vl); [setattr(p, 'material_index', 0) for p in tray.data.polygons]; [setattr(p, 'use_smooth', False) for p in tray.data.polygons]; uv_world(tray, .35)
trim = utube('trim', [(sx * (TW - .012) + dx, sy * (TD - .012) + dy, TH + .001) for sx, sy, dx, dy in ((-1, -1, .02, 0), (1, -1, -.02, 0), (1, -1, 0, .02), (1, 1, 0, -.02), (1, 1, -.02, 0), (-1, 1, .02, 0), (-1, 1, 0, -.02), (-1, -1, 0, .02))], .0045, br, nr=6, cyclic=True)
wedge = extrude('wedge', [(-TD + .01, 0), (TD - .01, 0), (TD - .01, .09), (-TD + .01, .001)], TW * 2 - .03, vl, Rz(pi / 2), 0)
TILT = rad(17); TM = SF @ T((0, -.095, SHZ[1] + .058)) @ Rx(TILT)
wedge.data.transform(TM.inverted() @ SF @ T((0, -.095, SHZ[1])) )
tray = join('safe_tray', [tray, trim, wedge]); tray.matrix_world = TM


def place(o, x, y, z, rz=0.): o.matrix_world = TM @ T((x, y, z)) @ Rz(rz); return o


# ネクタイピン（盆のローカル: 上 +Z）
pin = place(join('safe_pin', [utube('p', [(-.060, 0, 0), (-.02, 0, .001), (.030, 0, 0)], .0034, br, nr=8), lathe('pt', [(.0001, .012), (.0034, 0)], br, T((-.060, 0, 0)) @ Ry(-pi / 2), 8), lathe('pc', [(.0001, .010), (.012, .009), (.016, .004), (.015, -.003), (.006, -.006)], br, T((.046, 0, 0)), 18), lathe('pr', [(.0001, .019), (.006, .0175), (.0095, .013), (.0105, .009)], ruby, T((.046, 0, 0)), 12)] + [ball(br, T((.046 + .0145 * cos(a), .0145 * sin(a), .006)) @ Rx(pi / 2), .0032, 6) for a in [k * pi / 4 for k in range(8)]]), *R_['pi'], .048)
cuffs = []
for i, (x, y) in enumerate(R_['cu']):
    cuffs.append(place(join(f'safe_cuff_{i + 1}', [lathe('c', [(.0001, .011), (.012, .011), (.0135, .013), (.017, .012), (.019, .008), (.018, .003), (.006, .001), (.004, -.004), (.004, -.010), (.0001, -.010)], br, I4, 22), lathe('e', [(.0001, .0165), (.006, .0155), (.0105, .0125), (.012, .0108)], pearl, I4, 16)]), x, y, .046, .3))
wl = [box('w', -.080, .080, -.052, .052, -.012, .012, leather, .009, seg=3), box('w2', -.074, .084, -.047, .047, -.006, .006, mat('paperedge', color='#e8d8b8', rough=.9), .002), box('fl', .020, .050, -.053, .053, -.0135, .0135, leather, .004), lathe('sn', [(.0001, .004), (.006, .003), (.008, 0)], br, T((.035, 0, .0135)), 14)]
wl.append(utube('stc', [(sx * .072 + dx, sy * .045 + dy, .0122) for sx, sy, dx, dy in ((-1, -1, .006, 0), (1, -1, -.006, 0), (1, -1, 0, .006), (1, 1, 0, -.006), (1, 1, -.006, 0), (-1, 1, .006, 0), (-1, 1, 0, -.006), (-1, -1, 0, .006))], .0011, mat('stitch', color='#e0b070', rough=.8), nr=4, cyclic=True))
wallet = place(join('safe_wallet', wl), *R_['wa'], .041)
# 丸めがね
g_ = []
for s in (-1, 1):
    g_.append(utube('r', [(s * .054 + .037 * cos(a), .037 * sin(a), 0) for a in [k * 2 * pi / 32 for k in range(32)]], .0036, br, nr=6, cyclic=True))
    g_.append(grid('l', lambda u, v, s=s: (s * .054 + .0355 * v * cos(u * 2 * pi), .0355 * v * sin(u * 2 * pi), .003 * (1 - v * v)), 24, 3, grm, uv=lambda u, v: (.05 + .1 * v, .2), wrap=True))
    g_.append(utube('t', [(s * .091, .012, 0), (s * .096, .022, -.003), (s * .080, .029, -.005), (s * .02, .027, -.005), (-s * .035, .023, -.0055), (-s * .05, .012, -.0055)], .0020, br, nr=6))
g_.append(utube('br', [(-.017, .006, 0), (-.008, .013, .002), (.008, .013, .002), (.017, .006, 0)], .0028, br, nr=6))
glasses = place(join('safe_glasses', g_), *R_['gl'], .053)
SAFE_FIX = sf

# ---------- 椅子と食卓 ----------
def chair(name, x, y, rz):
    """曲げ木の椅子。座る人は +Y を向く。原点は床の座の中心"""
    o = []; TL = lambda x, z: (x, -.165 - max(0, z - .44) * .20 - max(0, .44 - z) * .16, z)
    pts = [(-.185, .0), (-.183, .12), (-.180, .26), (-.182, .44), (-.196, .56), (-.203, .68), (-.192, .79), (-.160, .87), (-.105, .92), (-.04, .938)]
    pts += [(-a, b) for a, b in pts[::-1]]
    from mathutils.geometry import interpolate_bezier
    def sm(p, k=3, closed=False):
        n = len(p); out = []
        for i in range(n - 1):
            a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(n - 1, i + 2)]
            for q in range(k):
                t = q / k; out.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in range(len(b))))
        return out + [tuple(p[-1])]
    o.append(utube('hoop', [TL(*p) for p in sm(pts, 2)], .0165, bw, nr=8, vrep=6))
    for s in (-1, 1):
        q = [(s * .012, .45), (s * .010, .56), (s * .016, .68), (s * .038, .77), (s * .076, .805), (s * .114, .775), (s * .134, .69), (s * .140, .58), (s * .150, .45)]
        o.append(utube('in', [TL(a * 1.0, b) for a, b in sm(q, 2)], .0115, bw, nr=7, vrep=4))
        o.append(utube('leg', [(s * .135, .135, .44), (s * .142, .145, .30), (s * .152, .162, .14), (s * .168, .185, 0)], .0165, bw, nr=8, radii=[1.15, 1.05, .92, .80], vrep=2))
        o.append(utube('kn', [(s * .185, -.16, .36), (s * .19, -.05, .425), (s * .175, .06, .44)], .008, bw, nr=6))
    o.append(utube('ring', [(.150 * cos(a), -.005 + .158 * sin(a), .215) for a in [k * 2 * pi / 28 for k in range(28)]], .0095, bw, nr=7, cyclic=True, vrep=4))
    o.append(lathe('seat', [(.0001, .425), (.17, .425), (.198, .430), (.206, .445), (.204, .460), (.192, .468), (.178, .466)], bw, I4, 40))
    o.append(lathe('cush', [(.180, .462), (.183, .474), (.172, .488), (.13, .499), (.07, .503), (.0001, .504)], vl, I4, 40))
    c = join(name, o); c.location = (x, y, 0); c.rotation_euler = (0, 0, rz); return c


CH = [(1.24, 2.62, 1.55, 3.25), (1.98, 2.52, 1.72, 3.25), (1.40, 3.98, 1.95, 4.42)]
face = lambda x, y, tx, ty: math.atan2(-(tx - x), ty - y)
chairs = [chair(f'safe_chair_{i + 1}', x, y, face(x, y, tx, ty)) for i, (x, y, tx, ty) in enumerate(CH)]
TB = [(1.72, 3.25, .44, .72), (1.96, 4.42, .42, .72), (-1.02, 7.70, .36, .70)]
ch4 = chair('chairA', -.40, 7.80, face(-.40, 7.80, -1.02, 7.70)); ch4.data.transform(ch4.matrix_basis); ch4.matrix_basis = I4; S.append(ch4)


def cloth(x, y, r, h, drop, seed):
    """丸テーブルのレースのテーブルかけ"""
    rn = random.Random(seed); fo = 11; ph_ = [rn.uniform(-.5, .5) for _ in range(fo)]
    def fold(a, t):
        k = sin(a * fo + ph_[0] * 2 + .5 * sin(a * 2 + seed)) + .35 * sin(a * (fo - 4) + seed); return .036 * t ** .8 * k + .045 * t
    M = T((x, y, h)); nu, per = 110, 2 * pi * r
    top = grid('ctop', lambda u, v: ((r - .012) * v * cos(u * 2 * pi), (r - .012) * v * sin(u * 2 * pi), .0), 44, 3, ln, M, uv=lambda u, v: (r * v * cos(u * 2 * pi) / .6, r * v * sin(u * 2 * pi) / .6), wrap=True, pg=False)
    def fn(u, v):
        a = u * 2 * pi
        if v < .101: rr, z = r - .012 + .012 * sin(v * 10 * pi / 2), -.012 * (1 - cos(v * 10 * pi / 2)); return (rr * cos(a), rr * sin(a), z)
        t = (v - .1) / .9; rr = r + fold(a, t); return (rr * cos(a), rr * sin(a), -.012 - drop * t)
    sk = grid('cskirt', fn, nu, 7, clo, M, uv=lambda u, v: (u * round(per / .62) / 1, 1 - v), wrap=False)
    for o in (top, sk):
        for p in o.data.polygons:
            c = p.center - Vector((x, y, h))
            if p.normal.dot(Vector((c.x, c.y, .3))) < 0: p.flip()
    return [top, sk]


def leg(x, y, h, r):
    M = T((x, y, 0)); o = [lathe('tl', [(.03, h - .03), (.075, h - .05), (.05, h - .09), (.036, h - .16), (.045, h - .28), (.060, h - .36), (.048, h - .42), (.040, h - .46), (.062, h - .50), (.062, h - .53), (.045, .16), (.0001, .13)], bw, M, 20)]
    for k in range(3):
        a = k * 2 * pi / 3 + .4; o.append(utube('tf', [(c * cos(a), c * sin(a), z) for c, z in ((.03, .20), (.10, .19), (.17, .11), (.24, .035), (.30, .022))], .020, bw, M, 7, radii=[1.2, 1.1, .95, .85, .8], vrep=2))
    return o


for i, (x, y, r, h) in enumerate(TB): S += cloth(x, y, r, h, .27, i + 3) + leg(x, y, h, r)


def vase(x, y, z, kind):
    M = T((x, y, z)); pr = [(.0001, .004), (.030, .004), (.036, .010), (.043, .035), (.040, .062), (.026, .088), (.022, .100), (.030, .116), (.032, .118)]
    o = [grid('vs', (lambda u, v: (lambda r, zz: (r * cos(u * 2 * pi), r * sin(u * 2 * pi), zz))(*pr[round(v * (len(pr) - 1))])), 20, len(pr) - 1, gls, M, uv=lambda u, v: (u * 2, v), wrap=True), utube('vr', [(.031 * cos(a), .031 * sin(a), .118) for a in [k * pi / 9 for k in range(18)]], .003, grm, M, 6, cyclic=True)]
    if kind == 'rose':
        for dx, dy, dz, r, tl in ((-.035, -.02, .185, .040, .35), (.045, .0, .165, .034, -.5), (.0, .045, .195, .032, .1)):
            K = M @ T((dx, dy, dz)) @ Ry(-tl * .7) @ Rx(pi / 2 - .35); K = K @ Matrix.Diagonal((1, 1, 1, 1)); o += rose(petalp, K, r); o.append(tube('st', [(dx * -.3, dy * -.3, .015), (dx * .3, dy * .3, .10), (dx, dy, dz - .01)], .0028, green, M, 4))
        for a, zz, ln_ in ((.6, .135, .075), (2.2, .15, .08), (3.6, .13, .075), (5.0, .145, .07), (4.2, .17, .06)): o.append(leaf(green, M @ T((.012 * cos(a), .012 * sin(a), zz)) @ Rz(a) @ Ry(-.25) @ Rx(pi / 2), ln_, .045, .010, .9))
    else:
        rn = random.Random(5)
        for bx, by, bz, br_ in ((-.040, 0, .190, .052), (.045, .012, .180, .050), (.0, -.03, .215, .052)):
            o.append(lathe('hc', [(.0001, br_ * .8), (br_ * .7, br_ * .4), (br_ * .8, 0), (br_ * .5, -br_ * .6), (.0001, -br_ * .7)], petal2, M @ T((bx, by, bz)), 10)); bm = bmesh.new()
            for i in range(34):
                zz = 1 - 1.65 * (i + .5) / 34; q = math.sqrt(1 - zz * zz); a = i * 2.39996; n = Vector((q * cos(a), q * sin(a), zz)); t = n.orthogonal().normalized(); s = n.cross(t); c = Vector((bx, by, bz)) + n * br_ * (1 + .06 * rn.random()); a0 = rn.random() * 3
                for k in range(4):
                    d = t * cos(a0 + k * pi / 2) + s * sin(a0 + k * pi / 2); e = t * cos(a0 + k * pi / 2 + pi / 2) + s * sin(a0 + k * pi / 2 + pi / 2)
                    bm.faces.new([bm.verts.new(v) for v in (c, c + d * .011 - e * .008 + n * .002, c + d * .017 + n * .001, c + d * .011 + e * .008 + n * .002)])
            bm.normal_update(); o.append(kit._obj('hy', bm, petalp if br_ > .051 else petal2, M))
        for a, zz in ((.4, .135), (2.4, .14), (3.9, .13), (5.3, .14)): o.append(leaf(green, M @ T((.012 * cos(a), .012 * sin(a), zz)) @ Rz(a) @ Ry(-.15) @ Rx(pi / 2), .10, .062, .012, .9))
    return o


S += vase(1.66, 3.13, .72, 'rose') + vase(-1.02, 7.70, .70, 'hyd')

# ---------- 黒板（王冠のついた額） ----------
BW, BH = 1.42, .98; BM = wR.M @ T((5 - 3.55, 0, 1.86))
S.append(card('bbd', BW, BH, bd, BM @ T((0, .018, 0))))
prf = [(-.020, .018), (-.016, .034), (.0, .040), (.014, .034), (.022, .038), (.050, .052), (.072, .050), (.086, .038), (.096, .034), (.102, .020), (.102, 0)]


def rect_frame(p, w, h, m, M, c=.0):
    v = []; f = []; n = len(p)
    for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)): v += [(sx * (w / 2 + d), y, sz * (h / 2 + d)) for d, y in p]
    for i in range(4):
        for j in range(n - 1): f.append((i * n + j, ((i + 1) % 4) * n + j, ((i + 1) % 4) * n + j + 1, i * n + j + 1))
    o = _mesh('rf', v, f, m, M); o.data.set_sharp_from_angle(angle=rad(30)); return o


S.append(rect_frame(prf, BW, BH, mh, BM)); x_, z_, c_ = BW / 2 - .012, BH / 2 - .012, .075
S.append(tube('bgl', [(x, .030, z) for x, z in ((-x_ + c_, -z_), (x_ - c_, -z_), (x_, -z_ + c_), (x_, z_ - c_), (x_ - c_, z_), (-x_ + c_, z_), (-x_, z_ - c_), (-x_, -z_ + c_))], .008, br, BM, 6, True))
for sx in (-1, 1):
    for sz in (-1, 1): S.append(extrude('bcn', [(sx * (BW / 2 + .004), sz * (BH / 2 + .004)), (sx * (BW / 2 - .09), sz * (BH / 2 + .004)), (sx * (BW / 2 + .004), sz * (BH / 2 - .09))][::sx * sz], .014, mh, BM @ T((0, .026, 0)), .003))
cz = BH / 2 + .085; hw = BW / 2 + .10; top = []
for i in range(49):                                     # 上の山形（肩と、まん中の丸屋根）
    t = -1 + 2 * i / 48; a = abs(t); zz = .02 + .055 * (1 - a) + .175 * math.exp(-(a / .30) ** 2.6) + (.03 * math.exp(-((a - .50) / .07) ** 2)); top.append((hw * t, cz + zz))
S.append(extrude('crest', [(-hw, cz - .03), (hw, cz - .03)] + top[::-1], .040, mh, BM @ T((0, .020, 0)), .008))
S.append(tube('crl', [(x * .985, .040, z - .018) for x, z in top], .007, br, BM, 6)); S.append(tube('crt', [(x, .036, z + .003) for x, z in top], .013, mh, BM, 6))
S += crown3(br, BM @ T((0, .038, cz + .045)), .19, .016)
for s in (-1, 1):
    for x0, z0, r0, dr in ((.30, cz + .055, .052, 1), (.52, cz + .035, .036, -1)):
        sp = []
        for i in range(22): t = i / 21; rr = r0 * (1 - .78 * t); th = pi / 2 + dr * t * 2 * pi * 1.35; sp.append((s * (x0 + rr * cos(th)), .044, z0 + rr * sin(th) * .8))
        S.append(tube('vol', [(s * (x0 - dr * r0 * 2.6), .040, z0 - r0 * .55), (s * (x0 - dr * r0 * 1.2), .043, z0 + r0 * .5)] + sp, .0085, br, BM, 6, radii=[.3, .8] + [1.15 - .03 * i for i in range(22)]))
S.append(box('ledge', -BW / 2 - .02, BW / 2 + .02, .02, .085, -BH / 2 - .118, -BH / 2 - .096, mh, .008, BM, 'x'))

# ---------- クリームの器と台 ----------
PX, PY, PZ = 0., 7.10, .80; PC = T((PX, PY, 0))
ped = [lathe('ptop', [(.0001, .80), (.335, .80), (.352, .797), (.362, .788), (.364, .775), (.364, .752), (.356, .742), (.340, .736), (.330, .722), (.300, .712), (.285, .700), (.20, .695)], wh, PC, 72),
       lathe('pneck', [(.262, .70), (.262, .690), (.250, .672), (.222, .640), (.196, .600), (.180, .560), (.176, .545)], wh, PC, 96, ripple=lambda a, t: 1 + .055 * (1 - t * .5) * (2 * abs(cos(a * 4)) ** .7 - 1.2)),
       lathe('pr1', [(.150, .552), (.176, .550), (.190, .540), (.190, .526), (.176, .516), (.160, .512), (.150, .500)], wh, PC, 48),
       lathe('pcol', [(.146, .52), (.146, .50), (.150, .40), (.156, .30), (.160, .215), (.160, .20)], wh, PC, 96, ripple=lambda a, t: 1 - .055 * abs(sin(a * 8)) ** 1.5 * (1 if .05 < t < .95 else 0)),
       lathe('pr2', [(.150, .215), (.186, .212), (.200, .200), (.200, .186), (.188, .176), (.184, .168), (.205, .150), (.232, .128), (.240, .108), (.240, .10)], wh, PC, 56),
       lathe('pbase', [(.20, .112), (.275, .110), (.292, .104), (.300, .094), (.300, .018), (.292, .004), (.285, 0)], wh, PC @ Rz(pi / 8), 8)]
ped[-1].data.set_sharp_from_angle(angle=rad(30)); S += ped
GP = [(.150, .0), (.176, .004), (.200, .014), (.232, .036), (.262, .070), (.284, .108), (.292, .140), (.288, .172), (.274, .204), (.262, .228), (.262, .250), (.276, .274), (.300, .296), (.312, .306)]
def spline(P, k):
    out = []; n = len(P)
    for i in range(n - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(n - 1, i + 2)]
        for q in range(k): t = q / k; out.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    return out + [P[-1]]
GS = spline(GP, 2); gr = lambda z: next((a[0] + (b[0] - a[0]) * (z - a[1]) / max(1e-9, b[1] - a[1]) for a, b in zip(GS, GS[1:]) if a[1] <= z <= b[1]), GS[-1][0])
NB = len(GS) - 1
bowl = [grid('gb', lambda u, v: (lambda p: (p[0] * cos(u * 2 * pi), p[0] * sin(u * 2 * pi), p[1]))(GS[round(v * NB)]), 72, NB, gls, uv=lambda u, v: (u, GS[round(v * NB)][1] / .306), wrap=True)]
ang = lambda n: [k * 2 * pi / n for k in range(n)]
bowl.append(utube('rim', [(.313 * cos(a), .313 * sin(a), .307) for a in ang(72)], .0085, grm, nr=10, cyclic=True, vrep=3))
bowl.append(utube('foot', [(.158 * cos(a), .158 * sin(a), .008) for a in ang(48)], .0095, grm, nr=8, cyclic=True, vrep=2))
bowl.append(utube('neck', [(.2625 * cos(a), .2625 * sin(a), .239) for a in ang(56)], .0040, grm, nr=6, cyclic=True, vrep=2))
for s in (-1, 1):
    hp = spline([(.262, .236), (.290, .262), (.330, .276), (.372, .268), (.400, .236), (.404, .196), (.388, .156), (.358, .124), (.326, .106), (.300, .100), (.282, .092)], 4)
    n = len(hp); bowl.append(utube('hd', [(s * a, 0, b) for a, b in hp], .0195, grm, nr=14, radii=[1.25 - .25 * min(1, i / 5) if i < 6 else 1.35 - .35 * min(1, (n - 1 - i) / 8) if i > n - 9 else 1 for i in range(n)], vrep=2))
bowl = join('cream_bowl', bowl); bowl.location = (PX, PY, PZ)


def whip():
    """泡立てたクリーム: 器にそう側面 → 渦のひだ → くるんと曲がった角。ひとつながりの面"""
    RT, Z0 = .2470, .222; NS, NT, NP = 9, 38, 22; NU = 90
    wav = lambda a: .010 * sin(a * 3 + .6) + .006 * sin(a * 5 + 2)
    def fold(p): p = p % (2 * pi); q = p / (2 * pi); return (sin(pi * q ** 1.7) ** 1.25)      # 片がわが急な、やわらかいひだ
    def side(a, z): return .66 + .24 * sin(a * 2 + z * 17 + 1.2 * sin(a + z * 9) + .6)            # 器ごしに見える、ゆるい渦の明暗
    def surf(r, a):
        k = r / RT; b = .056 * (1 - k ** 2.4); sp = a * 2 - 2 * pi * 2.6 * k ** .85 + .35 * sin(a * 3 + 5 * k); f1 = fold(sp)
        am = .025 * (1 - k ** 9) * (.55 + .45 * k) * (1 + .22 * sin(a * 2 + 1 + 6 * k)); w = min(1, (1 - k) / .16)
        return Z0 + wav(a) * k ** 3 + b + am * f1 + .004 * fold(sp * 2 + 1.2) * (1 - k ** 6), side(a, Z0) * (1 - w) + (.16 + .80 * f1) * w
    PXY = (.020, .030); RP = .088
    rows = []; sh_ = []
    for i in range(NS):                                  # 側面
        t = i / (NS - 1); zz = lambda a: .010 + (Z0 + wav(a) - .012) * t
        rows.append([(lambda r, z: (r * cos(a), r * sin(a), z))(gr(max(.004, zz(a))) - .0135 - .003 * max(0, t - .9) * 10 + .0022 * sin(a * 3 + zz(a) * 40 + 1.5 * sin(a * 2)), zz(a)) for a in ang(NU)]); sh_.append([side(a, zz(a)) for a in ang(NU)])
    for i in range(1, NT + 1):                           # 渦
        t = i / NT; rr = RT + (RP - RT) * t; row = []; q_ = []
        for a in ang(NU):
            c = t ** 2; x, y = rr * cos(a) + PXY[0] * c, rr * sin(a) + PXY[1] * c; q = math.hypot(x, y); z, f1 = surf(min(q, RT * .999), math.atan2(y, x)); row.append((x, y, z)); q_.append(f1)
        rows.append(row); sh_.append(q_)
    last = rows[-1]; ls = sh_[-1]
    for i in range(1, NP + 1):                           # 角
        q = i / NP; rr = RP * ((1 - q) ** 1.5 * .92 + .08 * (1 - q)) + .0008; hz = .118 * q ** 1.15; cv = max(0, (q - .60) / .40)
        ox, oz = -.036 * cv ** 1.7, -.020 * max(0, (q - .82) / .18) ** 2; row = []; q_ = []
        for j, a in enumerate(ang(NU)):
            m = min(1, q * 3.2); tw = 1 + .15 * m * (1 - q * .55) * cos(2 * a + q * 7.5) + .05 * m * cos(5 * a + q * 9); r2 = rr * tw
            row.append((PXY[0] + r2 * cos(a) + ox, PXY[1] + r2 * sin(a) + ox * .15, last[j][2] * (1 - m) + .283 * m + hz + oz)); q_.append(ls[j] * (1 - m) + (.62 + .32 * cos(2 * a + q * 7.5 - .7)) * m)
        rows.append(row); sh_.append(q_)
    bm = bmesh.new(); ul = bm.loops.layers.uv.new('UVMap'); g = [[bm.verts.new(p) for p in r] for r in rows]; n = len(rows)
    uv = lambda i, j: (j / NU * 3 + i / n * 1.6, min(.96, max(.04, sh_[i][j % NU])))      # 絵の縦 = 谷(0)〜山(1)
    for i in range(n - 1):
        for j in range(NU):
            f = bm.faces.new((g[i][j], g[i][(j + 1) % NU], g[i + 1][(j + 1) % NU], g[i + 1][j]))
            for lp, (a, b) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): lp[ul].uv = uv(a, b)
    bm.faces.new(g[-1])
    o = kit._obj('cream_fill', bm, cr, uv=None); flat(o, 1.55, .62, [[(b_ / NU, a_ / n) for a_, b_ in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))] for i in range(n - 1) for j in range(NU)] + [[(0, 0)] * NU]); sm = o.modifiers.new('s', 'SMOOTH'); sm.factor = .5; sm.iterations = 2; return apply(o)


fill_ = whip(); fill_.location = (PX, PY, PZ + .001)

# ---------- 灯り ----------
LX, LY = .10, 3.40; LZ = H - .15 + .04


def shade(prof, m, M, n=10, amp=.05, steps=70):
    return lathe('shade', prof, m, M, steps, ripple=lambda a, t: 1 + amp * t ** 1.6 * cos(a * n))


lp = [lathe('can', [(.0001, 0), (.085, 0), (.085, -.012), (.070, -.022), (.052, -.050), (.030, -.066), (.020, -.090), (.0001, -.090)], br, I4, 28), utube('rod', [(0, 0, -.08), (0, 0, -.74)], .0085, br, nr=8),
      lathe('fit', [(.0085, -.66), (.022, -.67), (.026, -.69), (.016, -.705), (.020, -.72), (.050, -.735), (.062, -.755), (.058, -.785), (.072, -.80), (.076, -.825), (.066, -.835)], br, I4, 28)]
for k in range(3):
    a = k * 2 * pi / 3; lp.append(utube('arm', [(r * cos(a), r * sin(a), z) for r, z in ((.012, -.60), (.045, -.625), (.062, -.67), (.050, -.72), (.045, -.755))], .006, br, nr=6))
sp_ = [(.068, -.815), (.120, -.826), (.175, -.855), (.215, -.900), (.232, -.945), (.244, -.972), (.262, -.985)]
sh = shade(sp_, glass, I4); rm = shade([(.258, -.982), (.267, -.985), (.270, -.993), (.264, -.998)], pinkr, I4, amp=.05)
bl = lathe('bulb', [(.0001, -.985), (.026, -.978), (.040, -.958), (.041, -.935), (.028, -.905), (.016, -.88), (.015, -.83)], bulb, I4, 20)
rip = lambda a: 1 + .05 * cos(a * 10); rm.data.transform(I4)
lampo = join('safe_lamp', lp + [sh, rm, bl]); lampo.location = (LX, LY, LZ)
# クリームの間の壁の灯り
CM = aF.M @ T((1.13, 0, 2.02))
cl = [lathe('wp', [(.0001, .022), (.030, .022), (.040, .016), (.060, .014), (.072, .006), (.074, 0)], br, Rx(-pi / 2) @ Matrix.Diagonal((1, 1.35, 1, 1)), 28),
      utube('gn', [(0, .02, 0), (0, .06, .02), (0, .10, .075), (0, .155, .098), (0, .205, .072), (0, .215, .03), (0, .215, -.005)], .0085, br, nr=8),
      lathe('ft', [(.0085, .015), (.022, .008), (.028, -.008), (.040, -.018), (.042, -.038), (.036, -.044)], br, T((0, .215, 0)), 22),
      shade([(.038, -.034), (.062, -.042), (.080, -.068), (.088, -.105), (.100, -.132), (.112, -.142)], glass, T((0, .215, 0)), 9, .07, 72),
      lathe('bl', [(.0001, -.135), (.018, -.130), (.026, -.112), (.024, -.09), (.012, -.06)], bulb, T((0, .215, 0)), 16)]
clamp = join('cream_lamp', cl); clamp.matrix_world = CM @ (Matrix.Diagonal((-1, 1, 1, 1)) if CM.determinant() < 0 else I4)

# ---------- 光の絵の展開 ----------
class _Uv:
    """kit.bake の自動展開のあとに、布・ろくろ・管の面だけ PG の展開へ差しかえてから詰める"""
    def __getattr__(self, k): return getattr(_bops.uv, k)

    def average_islands_scale(self):
        _bops.object.mode_set(mode='OBJECT')
        for o in list(bpy.context.selected_objects):
            pg = o.data.uv_layers.get('PG'); lm = o.data.uv_layers['LM']
            if not pg: continue
            for p in o.data.polygons:
                if any(pg.data[li].uv.x > 0 for li in p.loop_indices):
                    for li in p.loop_indices: lm.data[li].uv = pg.data[li].uv
            o.data.uv_layers.remove(o.data.uv_layers['PG']); o.data.uv_layers.active = o.data.uv_layers['LM']
        _bops.object.mode_set(mode='EDIT'); _bops.mesh.select_all(action='SELECT'); _bops.uv.select_all(action='SELECT'); _bops.uv.average_islands_scale(); _bops.object.mode_set(mode='OBJECT')
        for o in bpy.context.selected_objects:           # 近くで見る物は、光の絵をこまかく
            k = next((k for n, k in (('safe_pin', 3.5), ('safe_cuff', 3.5), ('safe_glasses', 3.5), ('safe_key', 2.2), ('safe_bolt', 2.), ('safe_wallet', 2.5), ('safe_tray', 1.8), ('safe_door', 1.3), ('cream_bowl', 1.4), ('cream_fill', 1.7), ('door_prev', 1.2)) if o.name.startswith(n)), 1)
            if k != 1:
                for d in o.data.uv_layers['LM'].data: d.uv = d.uv * k
        _bops.object.mode_set(mode='EDIT'); _bops.mesh.select_all(action='SELECT'); return _bops.uv.select_all(action='SELECT')


class _Ops:
    uv = _Uv()
    def __getattr__(self, k): return getattr(_bops, k)


class _Bpy:
    ops = _Ops()
    def __getattr__(self, k): return getattr(bpy, k)


_bops = bpy.ops; kit.bpy = _Bpy()

# ---------- 光 ----------
sun = light_sun((.74, .30, -.60), 3.6, (1, .74, .52), 1.2)
sky = [light_area((-1.63, (a + b) / 2, 1.95), (1, 0, -.10), 1.1, 1.7, 50, (.86, .95, .98)) for a, b in WIN] + [light_area((-1.63, YA + sum(AW) / 2, 1.95), (1, 0, -.10), 1.3, 1.7, 84, (.90, 1, .96))]
day_world = ((.55, .70, 1.), 0.)
black = mat('block', color='#0a0609', rough=1)
for w, x in ((aF, 2.25), (wB, 2.6)): box('block', x - .9, x + .9, -.30, -.17, -.2, 2.6, black, 0, w.M)
world(*day_world)
pt = light_point(LX, LY, LZ - 1.03, 44, (1, .90, .70), .06)
fil = light_area((.6, 2.4, H - .20), (0, 0, -1), 2.4, 3.2, 42, (.92, 1, .92))
pt2 = light_point(-.37, L - .24, 1.86, 9, (1, .82, .62), .04)
fil2 = light_area((.2, 6.6, HA - .12), (0, 0, -1), 2.2, 2.0, 24, (.92, 1, .92))
tq = TM @ Vector((0, 0, .05)); tl = light_area((-.22, 2.80, 1.85), tq - Vector((-.22, 2.80, 1.85)), .5, .5, 9, (1, .90, .76))      # 盆を読ませるための、弱い手もとの光
dec = join('safe_backtext', dec)
MOV = [door, *bolts, key, tray, pin, *cuffs, wallet, glasses, *chairs, bowl, fill_, lampo, clamp, door_next, door_prev, note, dec, *cafs]
for o in (door, *bolts, key, tray, pin, *cuffs, wallet, glasses, *chairs, note, dec, lampo, clamp, bowl):
    o.visible_shadow = o.visible_diffuse = False
bg.visible_shadow = bg.visible_diffuse = False
S += SAFE_FIX
bpy.context.view_layer.update()

w3 = lambda M, p: [round(v, 3) for v in (M @ Vector(p))]
FN = SF.to_3x3() @ Vector((0, -1, 0)); fc = SF @ Vector((0, D0, 0))
at = lambda d, s=0.: [round(fc.x + FN.x * d - FN.y * s, 3), round(fc.y + FN.y * d + FN.x * s, 3), 0]
SPOTS = {'safe': [round(SC.x, 3), round(SC.y, 3), .75], 'safe_player': [-.10, 2.74, 0], 'safe_gent': [-1.0, 2.78, 0], 'safe_gent_front': [-.10, 2.86, 0], 'safe_watch': [.62, 2.30, 0], 'safe_gent_right': [.62, 3.55, 0],
         'safe_tray': w3(TM, (0, 0, TH)), 'safe_keyhole': w3(DM, (KX, -.09, KZ)), 'safe_hinge': w3(DM, (0, 0, 0)), 'safe_door_closed_rotz_deg': 30.0, 'safe_door_open_rotz_deg': round(30 + math.degrees(DO), 1),
         'board': w3(BM, (0, .02, 0)), 'board_view': [1.0, 2.0, 0], 'arch': [.1, 5.1, 0], 'bowl': [PX, PY, PZ + .16], 'cream_top': [PX + .02, PY + .03, PZ + .30], 'bowl_player': [.12, 5.75, 0], 'bowl_close': [.10, 6.32, 0], 'bowl_gent': [-.80, 6.72, 0], 'bowl_gent_right': [.80, 6.70, 0],
         'exit': [.75, 8.2, 1.05], 'exit_player': [.72, 7.0, 0], 'exit_gent': [1.35, 6.9, 0], 'table_1': [TB[0][0], TB[0][1], .72], 'table_2': [TB[1][0], TB[1][1], .72], 'chair_seat_h': .50}
META = {'mats': INFO, 'poly': PTS, 'len': L, 'eye': 1.57, 'entry': {'pos': [0, 1.25], 'yaw': -6, 'pitch': -7},
        'boxes': [[-.83, 4.0, .42], [-.17, 3.55, .10], [-.08, 3.30, .10], [1.72, 3.25, .34], [1.96, 4.42, .32], [1.24, 2.62, .10], [1.98, 2.52, .12], [1.40, 3.98, .12], [0, 7.10, .24], [-1.02, 7.70, .28], [-.40, 7.80, .12]], 'lampPos': [LX, LY, LZ - .95], 'spots': SPOTS}
for k in ('lace', 'laceB'): INFO[k]['cloth'] = 1
if __name__ == '__main__':
    out = sys.argv[1]
    ey = lambda x, y, yaw, p, e=1.57: ((x, y, e), (x + sin(rad(yaw)) * cos(rad(p)), y + cos(rad(yaw)) * cos(rad(p)), e + sin(rad(p))))
    poses = {'ref': (*ey(.25, .55, -2, -5, 1.5), 62), 'entry': (*ey(0, 1.25, -6, -7), 75), 'turn': (*ey(0, 2.0, 180, 8), 75), 'safe': (*ey(-.12, 2.78, -31, -24), 62), 'tray': (*ey(-.35, 3.05, -30, -44), 50), 'door': (*ey(.9, 3.0, -62, -20), 55),
             'cream': (*ey(.1, 6.12, -2, -28, 1.52), 62), 'alc': (*ey(.12, 5.55, 3, -10), 62), 'board': (*ey(.7, 2.3, 58, 2), 62), 'left': (*ey(1.6, 1.6, -80, 2), 70), 'top': ((.5, 4, 9), (.5, 4.01, 0), 62), 'chair': (*ey(.3, 1.5, 48, -18), 60), 'alcL': (*ey(1.2, 6.2, -72, -4), 66), 'backarch': (*ey(.6, 7.4, 172, 4), 70), 'dopen': (*ey(.05, -1.3, 0, -3), 60), 'bolt': (*ey(-.35, 2.75, 20, -22, 1.2), 45), 'closed': (*ey(.35, 2.3, -36, -20), 50), 'key': (*ey(.75, 3.25, -80, -35, 1.2), 40), 'peak': (*ey(.05, 6.45, -3, -35, 1.45), 45), 'crest': (*ey(1.3, 3.0, 65, 8, 1.8), 50), 'inside': (*ey(-.45, 3.3, -30, -22, 1.2), 60)}
    if '--count' in sys.argv:
        for o in sorted([*S, *MOV], key=lambda o: -len(o.data.polygons))[:22]: print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons))
        print('static', sum(len(p.vertices) - 2 for o in S for p in o.data.polygons), 'mov', sum(len(p.vertices) - 2 for o in MOV for p in o.data.polygons))
    if '--look' in sys.argv:
        i = sys.argv.index('--look')
        for p in sys.argv[i + 1].split(','):
            if p == 'dopen': door_prev.rotation_euler = (0, 0, rad(75)); [o.__setattr__('hide_render', True) for o in bpy.data.objects if o.name.startswith('block')]
            if p == 'closed': door.matrix_world = SF @ T((HX, HY, 0))
            if p == 'top':
                for o in S:
                    if o.name.startswith(('ceil', 'bm', 'cr')): o.hide_render = True
            render(f'{out}/look_{p}.png', *poses[p][:2], int(sys.argv[i + 2]), int(sys.argv[i + 3]), poses[p][2], int(os.environ.get('SPP', 20)))
    if '--meta' in sys.argv:
        r = json.load(open(out + '/room.json')); r.update(META); json.dump(r, open(out + '/room.json', 'w'))
    if '--bake' in sys.argv:
        t0 = time.time()
        st = join('safe_static', S)
        cull([st], eye_grid(-.3, 2.2, .3, 4.7) + eye_grid(-1.1, 1.5, 5.5, 7.9) + [(-1.0, 2.6, 1.6), (-1.1, 2.6, .8), (-.5, 3.1, 1.2), (.1, 5.1, 1.6)])
        q = os.environ.get('QUICK'); r = bake2([st] + MOV, out, [sun, *sky], [pt, fil, pt2, fil2, tl], day_world, *((1024, 512, (14, 14)) if q else ()))
        r.update(id='safe', **META)
        if bg.data.uv_layers.get('PG'): bg.data.uv_layers.remove(bg.data.uv_layers['PG'])
        for o in [st, bg] + MOV:                         # 座標の端数を落として glb を小さく（位置 .12mm、絵の座標 1/2048）
            for v in o.data.vertices: v.co = [round(c * 8192) / 8192 for c in v.co]
            for d in o.data.uv_layers['UVMap'].data: d.uv = [round(c * 2048) / 2048 for c in d.uv]
        export([st, bg] + MOV, out + '/room.glb')
        json.dump(r, open(out + '/room.json', 'w'))
        print('total', round(time.time() - t0), 's', r['rangeA'], r['rangeB'])
