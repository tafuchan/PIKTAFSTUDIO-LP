"""金の飾り（葉・バラ・リボン・玉ぶち）で楕円の鏡を作る"""
from kit import *
import kit, random


def _mesh(name, verts, faces, m, M=I4):
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in verts]
    for f in faces: bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return kit._obj(name, bm, m, M)


def leaf(m, M, ln=.09, w=.035, lift=.018, curl=.5):
    """先のとがった葉。+X に伸び、+Y が手前"""
    nu, nv = 7, 4; v = []; f = []
    for i in range(nu + 1):
        t = i / nu; ww = w * (math.sin(math.pi * min(1, t * .92 + .08)) ** .8) * (1 + .12 * math.sin(t * 16))
        for j in range(nv + 1):
            s = j / nv * 2 - 1
            v.append((ln * t, .006 + lift * math.sin(t * math.pi * .9) + .35 * ww * (abs(s) ** 1.4) - curl * ln * .25 * t * t, s * ww * .5))
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j; f.append((a, a + 1, a + nv + 2, a + nv + 1))
    n = len(v); v += [(x, y - .007, z) for x, y, z in v]          # 厚み
    f += [tuple(n + q for q in g[::-1]) for g in f]
    e = [i * (nv + 1) for i in range(nu + 1)] ; g = [i * (nv + 1) + nv for i in range(nu + 1)]
    for r in (e, g):
        for a, b in zip(r, r[1:]): f.append((a, b, b + n, a + n))
    return _mesh('leaf', v, f, m, M)


def rose(m, M, r=.032):
    o = [lathe('rc', [(.0001, r * .75), (r * .2, r * .72), (r * .28, r * .5), (r * .2, 0)], m, M @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 10)]
    for ring, (n, rr, tilt, h) in enumerate(((3, .3, 1.15, .55), (5, .55, .8, .4), (6, .85, .42, .22))):
        for k in range(n):
            a = 2 * math.pi * (k + ring * .4) / n; v = []; f = []
            for i in range(4):
                for j in range(5):
                    s = (j / 4 - .5) * 1.25 * math.pi / n * 2; t = i / 3
                    rad = r * (rr * .55 + t * .5 * math.cos(tilt)); y = r * (h + t * .5 * math.sin(tilt)) - (.004 if i == 3 else 0)
                    v.append((rad * math.cos(a + s), y, rad * math.sin(a + s)))
            for i in range(3):
                for j in range(4):
                    q = i * 5 + j; f.append((q, q + 1, q + 6, q + 5))
            n0 = len(v); v += [(x * .93, y - .005, z * .93) for x, y, z in v]; f += [tuple(n0 + q for q in g[::-1]) for g in f]
            f += [(15 + j, 16 + j, n0 + 16 + j, n0 + 15 + j) for j in range(4)]
            o.append(_mesh('petal', v, f, m, M))
    return o


def ribbon(m, M, pts, w, tw=0.):
    """帯。pts は (x,y,z)、幅は Y 方向に寝かせ気味"""
    v = []; f = []; n = len(pts)
    for i, p in enumerate(pts):
        p = Vector(p); d = (Vector(pts[min(n - 1, i + 1)]) - Vector(pts[max(0, i - 1)])).normalized()
        s = d.cross(Vector((0, 1, 0)))
        s = (s if s.length > .05 else Vector((1, 0, 0))).normalized()
        ww = w * (.55 + .45 * math.sin(math.pi * min(1, max(.12, i / (n - 1)))))
        for q in (-1, -.35, .35, 1):
            v.append(tuple(p + s * ww * .5 * q + Vector((0, .006 * (1 - q * q) + tw * q * ww, 0))))
    for i in range(n - 1):
        for j in range(3): a = i * 4 + j; f.append((a, a + 1, a + 5, a + 4))
    k = len(v); v += [(x, y - .008, z) for x, y, z in v]; f += [tuple(k + q for q in g[::-1]) for g in f]
    for r in (0, 3): f += [(i * 4 + r, i * 4 + 4 + r, k + i * 4 + 4 + r, k + i * 4 + r) for i in range(n - 1)]
    return _mesh('rib', v, f, m, M)


def oval_mirror(name, M, a, b, gold, glassmat):
    """a,b = 鏡面の半径（横・縦）。+Y が手前。返り値: 額（1つ）と鏡面"""
    random.seed(11); o = []; N = 88
    prof = [(-.012, .004), (-.010, .020), (.002, .027), (.012, .022), (.018, .030), (.034, .044), (.052, .046), (.066, .036), (.072, .024), (.080, .022), (.086, .010), (.086, -.005)]
    P = lambda t, d=0.: (lambda c, s: (lambda nx, nz: (a * c + nx * d, b * s + nz * d, nx, nz))(*(lambda x, z: (x / math.hypot(x, z), z / math.hypot(x, z)))(c / a, s / b)))(math.cos(t), math.sin(t))
    v = []; f = []
    for i in range(N):
        t = 2 * math.pi * i / N
        for d, y in prof: x, z, _, _ = P(t, d); v.append((x, y, z))
    n = len(prof)
    for i in range(N):
        for j in range(n - 1): f.append((i * n + j, ((i + 1) % N) * n + j, ((i + 1) % N) * n + j + 1, i * n + j + 1))
    o.append(_mesh('ring', v, f, gold, M))
    # 玉ぶち
    L = [0]; K = 720; pt = [P(2 * math.pi * i / K, .006)[:2] for i in range(K + 1)]
    for p, q in zip(pt, pt[1:]): L.append(L[-1] + math.hypot(p[0] - q[0], p[1] - q[1]))
    nb = 84; i = 0
    for k in range(nb):
        while L[i] < L[-1] * k / nb: i += 1
        o.append(lathe('bead', [(.0001, .0085), (.006, .006), (.0085, 0), (.0001, -.002)], gold, M @ Matrix.Translation((pt[i][0], .026, pt[i][1])) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 8))
    # 葉のつながり。左右対称に、下と上から横へ流れる
    def put(t, d, ang, ln, w, lift=.018, y=.036):
        x, z, nx, nz = P(t, d); o.append(leaf(gold, M @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(-ang, 4, 'Y'), ln, w, lift))
    for s in (1, -1):
        for base, dr, cnt in ((-90, 1, 6), (0, 1, 3), (0, -1, 3), (90, -1, 5)):
            for k in range(cnt):
                deg = base + dr * (9 + k * (9.5 if cnt > 3 else 8.5)); t = math.radians(deg)
                if s < 0: t = math.pi - t
                x, z, nx, nz = P(t); tang = math.atan2(nz, nx) + s * dr * math.pi / 2
                sz = 1 - .09 * k
                put(t, .052, tang - s * dr * .50, .098 * sz, .046 * sz); put(t, .046, tang + s * dr * .62, .072 * sz, .036 * sz, .012); 
                if k % 2 == 0: put(t, .058, tang - s * dr * 1.05, .062 * sz, .034 * sz, .02, .03)
    # バラ: 左右に2つずつ、下に3つ
    for deg, d, r in ((0, .05, .040), (13, .062, .030), (-12, .06, .030), (180, .05, .040), (167, .062, .030), (192, .06, .030), (-90, .055, .044), (-79, .058, .031), (-101, .058, .031)):
        x, z, nx, nz = P(math.radians(deg), d); o += rose(gold, M @ Matrix.Translation((x, .038, z)) @ Matrix.Rotation(random.random() * 3, 4, 'Y'), r)
    # 上のリボン
    B = M @ Matrix.Translation((0, .045, b + .075))
    for s in (1, -1):
        o.append(ribbon(gold, B, [(s * (.012 + .135 * math.sin(u * math.pi) * (.55 + .45 * u)), .012 + .03 * math.sin(u * math.pi), .105 * math.sin(u * math.pi * 2 - .35) * (.45 + .55 * math.sin(u * math.pi)) + .035 * math.sin(u * math.pi)) for u in [k / 18 for k in range(19)]], .042, s * .12))
        o.append(ribbon(gold, B, [(s * (.01 + .19 * u), .004 + .012 * math.sin(u * 9), -.02 - .10 * u - .018 * math.sin(u * 8)) for u in [k / 12 for k in range(13)]], .034))
    o.append(ribbon(gold, B, [(.055 * math.sin(u * 2 * math.pi), .02, .05 + .058 * -math.cos(u * 2 * math.pi)) for u in [k / 16 for k in range(17)]], .03))
    o.append(lathe('knot', [(.0001, .026), (.014, .023), (.022, .012), (.02, 0)], gold, B @ Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Translation((0, 0, .012)), 14))
    fr = join(name, o)
    g = [(a * 1.0 * math.cos(2 * math.pi * k / 64), .008, b * 1.0 * math.sin(2 * math.pi * k / 64)) for k in range(64)]
    gl = _mesh(name + '_glass', g, [tuple(range(64))], glassmat, M)
    return fr, gl


def picture_frame(name, M, w, h, gold):
    """額縁。w,h は絵の大きさ。M の +Y が手前"""
    prof = [(-.006, .004), (-.004, .016), (.004, .020), (.010, .014), (.022, .018), (.034, .032), (.046, .034), (.054, .026), (.060, .010), (.060, -.004)]
    v = []; f = []; n = len(prof)
    for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        v += [(sx * (w / 2 + d), y, sz * (h / 2 + d)) for d, y in prof]
    for i in range(4):
        for j in range(n - 1):
            f.append((i * n + j, ((i + 1) % 4) * n + j, ((i + 1) % 4) * n + j + 1, i * n + j + 1))
    o = [_mesh('pf', v, f, gold, M)]
    o[0].data.set_sharp_from_angle(angle=math.radians(38))
    for sx in (-1, 1):
        for sz in (-1, 1):
            K = M @ Matrix.Translation((sx * (w / 2 + .034), .026, sz * (h / 2 + .034)))
            o += rose(gold, K, .024)
            for a in (0, 90):
                b = math.atan2(-sz, 0) if a else math.atan2(0, -sx)
                o.append(leaf(gold, K @ Matrix.Rotation(-b, 4, 'Y') @ Matrix.Translation((.018, .004, 0)), .075, .03, .012))
    return o
