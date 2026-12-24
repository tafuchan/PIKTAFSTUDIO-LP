"""皿の間（sc11）。最後の扉の向こうの闇。python3 room_plate.py OUT [--tex] [--look 名前 幅 高さ | --bake]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit, random
import numpy as np
random.seed(11)
L, H, W = 5.0, 5.6, 2.6                       # W = 部屋の半分の幅
TX, TY, TZ = 0., 3.2, .77                     # 机の中心と天板（布の上面）の高さ
TA, TB, TR = 1.24, .70, .11                   # 天板の半分の幅・奥行き、角の丸み
HEM = 46                                      # 裾のレースの山の数
LZ = 1.70                                     # ランプの笠の下端


# ---------- 絵（手続きで作る） ----------
def gen_tex():
    from PIL import Image, ImageFilter, ImageDraw
    r = np.random.default_rng(5)
    ld = lambda n, s: np.asarray(Image.open(f'{TEX}/{n}.jpg').convert('RGB').resize((s, s), Image.LANCZOS)).astype(np.float32)
    def noise(h, w, a, b, wrap=True):          # 0 を中心にした、なめらかなむら
        n = Image.fromarray((r.random((b, a)) * 255).astype(np.uint8))
        if wrap:
            q = np.asarray(n); n = Image.fromarray(np.tile(q, (3, 3)))
            return np.asarray(n.resize((w * 3, h * 3), Image.BICUBIC))[h:2 * h, w:2 * w].astype(np.float32) / 255 - .5
        return np.asarray(n.resize((w, h), Image.BICUBIC)).astype(np.float32) / 255 - .5
    # 布: 麻の織り目に、絵の具のむらを少し
    lin_, pla = ld('m_linen', 1024), ld('m_plaster', 1024)
    a = lin_ * .72 + (pla + np.array([4, 10, 34], np.float32)) * .28
    a = np.clip(a * np.array([1.012, .972, .945], np.float32), 0, 255)
    Image.fromarray(a.astype(np.uint8)).save(TEX + '/plate_linen.jpg', quality=90)
    # 裾のレース: 1山ぶん。上端が布につづく
    w, h = 768, 614; S = 2; W_, H_ = w * S, h * S
    X, Y = np.meshgrid((np.arange(W_) + .5) / W_, (np.arange(H_) + .5) / H_ * h / w)      # 横幅を1とした座標
    sd = np.full(X.shape, 9., np.float32)       # 穴までの距離（中が負）
    def drop(cx, cy, ang, ln, wd):              # しずく形の穴
        nonlocal sd
        c, s = math.cos(ang), math.sin(ang); u = (X - cx) * c + (Y - cy) * s; v = -(X - cx) * s + (Y - cy) * c
        t = np.clip(u / ln, 0, 1); q = wd * np.sqrt(np.clip(t, 0, 1)) * np.sqrt(np.clip(1 - t ** 3, 0, 1))
        d = np.where((u > 0) & (u < ln), np.abs(v) - q, np.hypot(np.where(u < 0, u, u - ln), v)); sd = np.minimum(sd, d)
    def dot(cx, cy, rr):
        nonlocal sd; sd = np.minimum(sd, np.hypot(X - cx, Y - cy) - rr)
    for k in range(4):
        q = k * math.pi / 2 + math.pi / 2; drop(.5 + .030 * math.cos(q), .43 + .030 * math.sin(q), q, .118, .036)
        q += math.pi / 4; drop(.5 + .055 * math.cos(q), .43 + .055 * math.sin(q), q, .058, .017)
    for cx in (0, 1):
        for k in range(3):
            q = math.pi / 2 + (k - 1) * 1.15 + math.pi; drop(cx + .02 * math.cos(q), .37 + .02 * math.sin(q), q, .085, .024)
        dot(cx, .42, .014)
    for cx, cy in ((.235, .47), (.765, .47)): dot(cx, cy, .017)
    # 大きな山と、その縁の小さな山
    lobes = 5; xx = X * lobes; fr = np.abs((xx % 1) - .5) * 2
    big = .575 + .135 * np.sqrt(np.clip(1 - (2 * X - 1) ** 2, 0, 1)) ** .9
    edge = big + .050 * np.sqrt(np.clip(1 - fr ** 2, 0, 1)) - .03
    de = Y - edge
    al = np.clip(.5 - np.maximum(de, -sd) * W_ / S * .9, 0, 1)
    c = np.asarray(Image.fromarray(a[200:440, 300:600].astype(np.uint8)).resize((W_, H_), Image.BICUBIC)).astype(np.float32)
    g = lambda d, m, s: np.exp(-((d - m) / s) ** 2)[..., None]
    sh = 1 + .05 * g(sd, .012, .008) - .20 * g(sd, .030, .007) + .05 * g(de, -.012, .008) - .20 * g(de, -.030, .006)
    st = g(Y, .125 + .006 * np.sin(X * 2 * math.pi), .007) * (np.abs((X * 14) % 1 - .5) < .36)[..., None]
    sh = sh - .20 * st - .10 * g(Y, .150 + .006 * np.sin(X * 2 * math.pi), .005)
    c = c * np.minimum(1.05, 1 - (1 - sh) * np.array([.85, 1.15, .75], np.float32))
    im = Image.fromarray(np.dstack([np.clip(c, 0, 255), al * 255]).astype(np.uint8), 'RGBA').resize((w, h), Image.LANCZOS); im.save(TEX + '/plate_hem.png')
    # 磁器: 白に、輪を描く筆あと（真上から見た1枚）
    s = 1024; X, Y = np.meshgrid(np.linspace(-1, 1, s), np.linspace(-1, 1, s)); R = np.hypot(X, Y); T = (np.arctan2(Y, X) / (2 * math.pi)) % 1
    def polar(nr, nt):
        q = r.random((nr, nt)); q = np.concatenate([q, q[:, :1]], 1); y = R * (nr - 1) * .70; x = T * nt
        y0 = np.clip(y.astype(int), 0, nr - 2); x0 = np.clip(x.astype(int), 0, nt - 1); fy = (y - y0); fx = x - x0; fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx)
        return ((q[y0, x0] * (1 - fx) + q[y0, x0 + 1] * fx) * (1 - fy) + (q[y0 + 1, x0] * (1 - fx) + q[y0 + 1, x0 + 1] * fx) * fy) - .5
    n1, n2, n3 = polar(26, 14), polar(90, 26), polar(12, 9); fd = np.clip((R - .12) / .35, .12, 1); n1, n2, n3 = n1 * fd, n2 * fd, n3 * fd
    v = (.6 * n1 + .55 * n2)[..., None]; m = np.clip(.5 + 1.5 * n3 + .5 * n1, 0, 1)[..., None]
    col = np.array([253, 247, 240], np.float32) * (1 - .75 * m) + np.array([226, 222, 244], np.float32) * .75 * m
    col = col * (1 + .045 * v) + np.array([5, -2, -3], np.float32) * np.clip(n2 * 2, 0, 1)[..., None]
    col = col * .945                                    # 灯りの映りこみ: 手前と奥のふち、まん中に、白い筆あとの帯
    wob = X + .05 * n2 + .05 * n1; band = np.exp(-(wob / (.13 + .10 * np.abs(Y))) ** 4); rm = lambda a, b: np.clip((R - a) / .02, 0, 1) * np.clip((b - R) / .02, 0, 1)
    hi = np.clip(band * (.95 * rm(.76, .925) + .75 * rm(.30, .665) * (.55 + 1.2 * np.clip(n2 + .3, 0, 1)) + .22 * rm(-.1, .30)) + .5 * np.exp(-(wob / .34) ** 4) * rm(.78, .90) * np.clip(.4 + 2 * n2, 0, 1), 0, 1)[..., None]
    col = col * (1 - hi * .85) + np.array([255, 253, 246], np.float32) * hi * .85
    rr = R * .56 + .0012 * n2 + .0016 * n1            # 段の影と、ふちの細い線（絵の輪）
    for m0, wd, k in ((.386, .0075, .17), (.402, .0035, -.05), (.418, .0045, .10), (.523, .006, .09), (.546, .006, .10)):
        q = (np.exp(-((rr - m0) / wd) ** 2) * k * (1 + 1.0 * n3))[..., None]; col = col * (1 - q * np.array([.80, 1.05, .62], np.float32))
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(TEX + '/plate_porcelain.jpg', quality=92)
    # 銀: 縦に流れる筆あと
    s = 512; n = .55 * noise(s, s, 14, 3) + .45 * noise(s, s, 40, 6) + .25 * noise(s, s, 90, 10)
    m = np.clip(.5 + 1.2 * noise(s, s, 7, 4), 0, 1)[..., None]
    col = (np.array([240, 236, 238], np.float32) * (1 - m) + np.array([214, 212, 232], np.float32) * m) * (1 + .20 * n[..., None])
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(TEX + '/plate_silver.jpg', quality=92)
    w, h = 512, 1024; U = np.linspace(0, 1, w)[None] + .018 * noise(h, 1, 1, 22) + .05 * noise(h, w, 4, 16); g1 = lambda c, d: np.exp(-((U - c) / d) ** 2)
    k = .70 - .34 * g1(0, .13) - .30 * g1(1, .12) + .36 * g1(.30, .075) - .30 * g1(.50, .09) + .16 * g1(.64, .06) - .28 * g1(.79, .07) + .36 * g1(.90, .035)
    k = (k + .22 * noise(h, w, 46, 14) + .10 * noise(h, w, 160, 40))[..., None]; c0, c1, c2 = (np.array(c, np.float32) for c in ((58, 46, 82), (196, 192, 216), (255, 253, 248)))
    q = np.clip(k * 1.0, 0, 1.05); col = np.where(q < .62, c0 + (c1 - c0) * q / .62, c1 + (c2 - c1) * np.clip((q - .62) / .34, 0, 1))
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(TEX + '/plate_cutlery.jpg', quality=92)
    # 銀のふた: 真上から見た円盤。暗い部屋・灯り・白い布の映りこみを輪で描く
    s = 1024; X, Y = np.meshgrid(np.linspace(-1, 1, s), np.linspace(-1, 1, s)); R = np.hypot(X, Y); T = (np.arctan2(-Y, X) / (2 * math.pi)) % 1
    n1, n2, n3 = polar(60, 90), polar(24, 40), polar(14, 9); t = (R / 2 - .13) / .30 + .016 * n2 + .022 * n3
    k = np.interp(t, [-.5, -.05, .0, .10, .22, .38, .52, .60, .70, .80, .90, .97, 1.0, 1.08], [.80, .55, .60, .90, .80, .66, .50, .30, .24, .40, .84, .74, .35, .62])
    az = lambda deg, w_: np.exp(-(((T * 360 - deg + 180) % 360 - 180) / w_) ** 2); up_ = np.clip(t / .15, 0, 1) * np.clip((1.0 - t) / .1, 0, 1)
    k = k + up_ * (.42 * az(243, 13) + .20 * az(300, 6) + .30 * az(75, 14) + .16 * az(150, 8) - .14 * az(272, 14) - .12 * az(200, 20) - .12 * az(345, 20)) + .09 * n1 + .05 * n2
    q = np.clip(k, 0, 1.02)[..., None]; c0, c1, c2 = (np.array(c, np.float32) for c in ((62, 48, 88), (190, 184, 212), (255, 251, 242)))
    col = np.where(q < .58, c0 + (c1 - c0) * q / .58, c1 + (c2 - c1) * np.clip((q - .58) / .36, 0, 1))
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(TEX + '/plate_dome.jpg', quality=92)
    # ランプのガラス: 花びら10枚。上は桃色、下はクリーム
    w, h = 2048, 512; U, V = np.meshgrid((np.arange(w) + .5) / w * 10, (np.arange(h) + .5) / h); f = U % 1; k = (U.astype(int)) % 10
    seam_ = .60 + .085 * np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)) + .02 * np.sin(k * 2.4)
    n = noise(h, w, 80, 12) * .6 + noise(h, w, 260, 22) * .4
    tone = r.random(10)[k] - .5
    pink = np.array([243, 142, 140], np.float32) + tone[..., None] * np.array([14, 34, 40], np.float32); peach = np.array([255, 198, 150], np.float32); cream = np.array([255, 222, 172], np.float32)
    mid = np.exp(-((f - .5) / .33) ** 2)
    e = np.clip(mid * .75 * np.clip((V - .05) / .5, 0, 1) + n * .5, 0, 1)[..., None]
    up = pink * (1 - e) + peach * e
    lo = cream * (1 - .20 * (1 - mid[..., None])) + n[..., None] * 26
    hot = (np.exp(-((V - .83) / .13) ** 2) * np.exp(-((f - .5) / .27) ** 2))[..., None]; rimw = (1 - mid[..., None])
    lo = lo * (1 - .45 * rimw) + np.array([250, 186, 150], np.float32) * .45 * rimw; lo = lo * (1 - .75 * hot) + np.array([255, 250, 232], np.float32) * .75 * hot
    q = np.clip((V - seam_) * 60, 0, 1)[..., None]
    col = (up * (1 + .16 * n[..., None]) + tone[..., None] * 14) * (1 - q) + lo * q
    ln = np.exp(-((V - seam_) / .012) ** 2)[..., None]; col = col * (1 - .60 * ln) + np.array([150, 82, 52], np.float32) * .60 * ln
    col *= (1 - .30 * np.exp(-(np.minimum(f, 1 - f) / .05) ** 2))[..., None]
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(TEX + '/plate_glass.jpg', quality=92)
    # 光のすじ: 上が濃く、下と左右へ消える。u は左から右（奥の半周）、v は高さ
    w, h = 1024, 512; V = ((np.arange(h) + .5) / h)[:, None]; U = ((np.arange(w) + .5) / w)[None]
    ray = noise(1, w, 30, 1, False) * .22 + noise(1, w, 90, 1, False) * .10
    n = noise(h, w, 170, 5, False) * .13 + noise(h, w, 40, 4, False) * .14
    f = np.clip(1 - V, 0, 1) ** 1.45 * np.clip(V / .05, 0, 1) ** .7 * np.sin(math.pi * U) ** (2.2 + 2.6 * V)
    al = np.clip(f * (1 + .7 * ray + n), 0, 1) * .44
    al = al + (r.random((h, w)) - .5) / 255 * 1.4 * (al > .003)
    Image.fromarray(np.dstack([np.full((h, w), 255), np.full((h, w), 212), np.full((h, w), 158), np.clip(al * 255, 0, 255)]).astype(np.uint8), 'RGBA').save(TEX + '/plate_cone.png')
    # 銀のきらめき（絵の中の十字の光）
    s = 256; X, Y = np.meshgrid(np.linspace(-1, 1, s), np.linspace(-1, 1, s)); R = np.hypot(X, Y); al = np.exp(-(R / .07) ** 2) * 1.2 + .30 * np.exp(-(R / .2) ** 2)
    for q, ln, wd in ((0, .95, .012), (math.pi / 2, .95, .012), (math.pi / 4, .5, .010), (-math.pi / 4, .5, .010)):
        u = X * math.cos(q) + Y * math.sin(q); v = -X * math.sin(q) + Y * math.cos(q); k = np.clip(1 - np.abs(u) / ln, 0, 1); al += k ** 1.6 * np.exp(-(v / (wd * (.4 + k))) ** 2)
    al *= np.clip((1 - R) / .1, 0, 1)
    Image.fromarray(np.dstack([np.full((s, s), 255), np.full((s, s), 244), np.full((s, s), 214), np.clip(al, 0, 1) * 255]).astype(np.uint8), 'RGBA').save(TEX + '/plate_glint.png')


if '--tex' in sys.argv or not os.path.exists(TEX + '/plate_glint.png'):
    gen_tex()

reset()
void = mat('void', color='#08040a', rough=1); INFO['void']['env'] = 0
vfloor = mat('voidfloor', color='#1a1018', rough=.9); INFO['voidfloor']['env'] = 0
linen = mat('linen', 'plate_linen', size=.55, rough=.95); INFO['linen']['env'] = .4
hem = img_mat('hem', 'plate_hem.png', .95, alpha=True); INFO['hem'].update(cut=1, repeat=True, env=.4)
[n for n in hem.node_tree.nodes if n.type == 'TEX_IMAGE'][0].extension = 'REPEAT'
porc = mat('porcelain', 'plate_porcelain', size=1.12, rough=.12); INFO['porcelain']['env'] = 2.
silv = mat('silver', 'plate_cutlery', size=1., rough=.24, metal=.18); INFO['silver'].update(env=2.4)
dome = mat('silverdome', 'plate_dome', size=2.9, rough=.18, metal=.30); INFO['silverdome']['env'] = 2.2
wood = mat('dark', color='#3a222c', rough=.4)
br = mat('brass', 'm_gold', size=.35, rough=.3)
glass = img_mat('shadeglass', 'plate_glass.jpg', .4, emit=1.12); INFO['shadeglass']['repeat'] = True
bulb = mat('bulb', color='#fff4dc', emit='#fff0cf', emit_strength=5)
cone = mat('light_cone', alpha='plate_cone', rough=1, emit='#ffcf9c', emit_strength=.55); INFO['light_cone'].update(env=0, repeat=False); INFO['light_cone'].pop('two')
glint = mat('glint', alpha='plate_glint', rough=1, emit='#fff2d2', emit_strength=1.6); INFO['glint'].update(env=0, repeat=False)
CUSTOM = []                                   # 焼き込み用の展開を自分で決めた部品


def spline(pts, t):
    """[(t, 値)…] をなめらかにつなぐ"""
    if t <= pts[0][0]: return pts[0][1]
    if t >= pts[-1][0]: return pts[-1][1]
    i = max(k for k, p in enumerate(pts) if p[0] <= t); (x0, y0), (x1, y1) = pts[i], pts[i + 1]
    s = lambda k: 0 if k == 0 or k == len(pts) - 1 else (pts[k + 1][1] - pts[k - 1][1]) / (pts[k + 1][0] - pts[k - 1][0])
    if i == 0: m0 = (y1 - y0) / (x1 - x0)
    else: m0 = s(i)
    m1 = (y1 - y0) / (x1 - x0) if i + 1 == len(pts) - 1 else s(i + 1)
    h = x1 - x0; u = (t - x0) / h; a, b = u * u, u * u * u
    return (2 * b - 3 * a + 1) * y0 + (b - 2 * a + u) * h * m0 + (3 * a - 2 * b) * y1 + (b - a) * h * m1


def grid(name, fn, nu, nv, material, uv, lm, M=I4, closed=False, flip=False, mfn=None, cut=None):
    """fn(i,j)->点。uv(i,j) は絵、lm(i,j) は焼き込みの展開（m 単位）。closed は i 方向が輪"""
    bm = bmesh.new(); l1 = bm.loops.layers.uv.new('UVMap'); l2 = bm.loops.layers.uv.new('LM')
    g = [[bm.verts.new(fn(i, j)) for j in range(nv + 1)] for i in range(nu + (0 if closed else 1))]
    for i in range(nu):
        for j in range(nv):
            if cut and cut(i, j): continue
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if flip: q = q[::-1]
            f = bm.faces.new([g[a % len(g)][b] for a, b in q])
            if mfn: f.material_index = mfn(i, j)
            for lp, (a, b) in zip(f.loops, q): lp[l1].uv = uv(a, b); lp[l2].uv = lm(a, b)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-6)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    ms = material if isinstance(material, list) else [material]
    o = kit._obj(name, bm, ms[0], M, uv=None)
    for m in ms[1:]: o.data.materials.append(m)
    CUSTOM.append(o); return o


def turned(name, prof, material, M=I4, steps=48, uvs=None, at=0, split=(), flute=None):
    """ろくろ物。焼き込みの展開は円盤（つなぎ目なし）。split: 円盤を分ける断面の番号"""
    n = len(prof) - 1; acc = [0]
    for a, b in zip(prof, prof[1:]): acc.append(acc[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    size = uvs or material.get('size', 1.); cuts = [0, *split, n]
    objs = []
    for k, (j0, j1) in enumerate(zip(cuts, cuts[1:])):
        r0, r1 = prof[j0][0], prof[j1][0]; base = prof[j0][0]; up = 1 if r1 >= r0 else -1
        rad = (lambda j: base + acc[j + j0] - acc[j0]) if up > 0 else (lambda j: prof[j1][0] + acc[j1] - acc[j + j0])
        A = lambda i: 2 * math.pi * i / steps
        def fn(i, j, j0=j0):
            r, z = prof[j + j0]; q = flute(A(i), j + j0) if flute else 1; return (math.cos(A(i)) * r * q, math.sin(A(i)) * r * q, z)
        ox = at + k * 4.
        o = grid(name, fn, steps, j1 - j0, material, lambda i, j: (.5 + math.cos(A(i)) * rad(j) / size, .5 + math.sin(A(i)) * rad(j) / size), lambda i, j: (ox + math.cos(A(i)) * rad(j), math.sin(A(i)) * rad(j)), M, True)
        objs.append(o)
    o = join(name, objs)
    for q in objs[1:]: CUSTOM.remove(q)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()
    o.data.set_sharp_from_angle(angle=math.radians(50)); return o


# ---------- 闇 ----------
V = []
V.append(slab('vf', [(-W, 0), (W, 0), (W, L), (-W, L)], 0, vfloor))
V.append(slab('vc', [(-W, 0), (W, 0), (W, L), (-W, L)], H, void, up=False))
wB, wR, wF, wL = room_poly([(-W, 0), (W, 0), (W, L), (-W, L)], H)
wB.hole(W - .60, W + .60, 0, 2.52)
for n, w in zip('BRFL', (wB, wR, wF, wL)): V.append(w.skin('v' + n, void))
V.append(slab('sill', [(-.60, -.17), (.60, -.17), (.60, 0), (-.60, 0)], 0, vfloor))
room = join('plate_void', V)

# ---------- 机と布 ----------
P_ = 4 * (TA - TR) + 4 * (TB - TR) + 2 * math.pi * TR


def rim(s):
    """天板のふち。s は手前の左から反時計回りの道のり。→ x, y, 外向き nx, ny"""
    s %= P_; a, b, r = TA - TR, TB - TR, TR; q = math.pi * r / 2
    for ln, (cx, cy), (dx, dy) in ((2 * a, (-a, -b), (1, 0)), (2 * b, (a, -b), (0, 1)), (2 * a, (a, b), (-1, 0)), (2 * b, (-a, b), (0, -1))):
        nx, ny = dy, -dx
        if s < ln: return cx + dx * s + nx * r, cy + dy * s + ny * r, nx, ny
        s -= ln
        if s < q:
            t = s / r; c, z = math.cos(t), math.sin(t); mx, my = nx * c + dx * z, ny * c + dy * z
            return cx + dx * ln + mx * r, cy + dy * ln + my * r, mx, my
        s -= q


def cloth():
    # ひだ: 天板のふちから下へ三角に開く山。中心、強さ、幅
    corners = [2 * (TA - TR) + math.pi * TR / 4]; corners += [corners[0] + 2 * (TB - TR) + math.pi * TR / 2]; corners += [corners[1] + 2 * (TA - TR) + math.pi * TR / 2, P_ - math.pi * TR / 4]
    F = []; edges = [corners[3] - P_] + corners
    for a, b in zip(edges, edges[1:]):
        n = max(2, round((b - a) / .285)); F.append((b % P_, .165, .10, .12))
        for k in range(1, n):
            F.append(((a + (b - a) * (k + random.uniform(-.13, .13)) / n) % P_, random.uniform(.080, .135), random.uniform(.044, .066), random.uniform(-.05, .05)))
    drop = .485; nu = 552; N = [.0, .25, .5, .75, 1.]                     # ふちの丸み
    down = [.012 + (drop - .012) * (k / 19) ** .95 for k in range(1, 20)]
    band = .130; down = [d for d in down if d < drop - band - .008] + [drop - band + band * k / 5 for k in range(6)]
    rings = [0, .22, .42, .60, .74, .85, .92, .96, .985]
    ntop, nr = len(rings) - 1, len(N); rows = ntop + 1 + nr - 1 + len(down)
    soft = lambda x, y: .0030 * math.sin(x * 9.1 + 1.3 * math.sin(y * 5)) * math.sin(y * 7.7 + .8) + .0018 * math.sin(x * 21 + y * 13)
    def fold(s, d):
        t = max(0, d - .008) / (drop - .008); o = .010 * t
        for c, amp, wd, lean in F:
            e = (s - c - lean * t * .25 + P_ / 2) % P_ - P_ / 2; q = wd * (.30 + 1.75 * t ** .85)
            if abs(e) < q * 2:
                k = math.exp(-abs(e / q) ** 2 * 1.5)
                o += amp * 1.12 * t ** .66 * k
        o += .009 * t * math.sin(s * 23 + 2 * math.sin(s * 3.1)) - .030 * t
        return o
    def info(i, j):
        s = P_ * i / nu; x, y, nx, ny = rim(s)
        if j <= ntop: return s, x * rings[j], y * rings[j], 0, None
        if j < ntop + nr: return s, x, y, 0, N[j - ntop]
        return s, x, y, down[j - ntop - nr], 1
    R = .014
    def fn(i, j):
        s = P_ * (i % nu) / nu; x, y, nx, ny = rim(s)
        if j <= ntop:
            k = rings[j]; r = math.hypot(x * k / .62, y * k / .62); e = soft(x * k, y * k) * min(1, max(0, (r - .9) * 4))
            pull = sum(amp * math.exp(-(((s - c + P_ / 2) % P_ - P_ / 2) / (wd * .45)) ** 2) for c, amp, wd, _ in F) * max(0, (k - .80) / .185) ** 2 * .045
            return (TX + x * k * (1 - R * .4), TY + y * k * (1 - R * .4), TZ + e + pull)
        if j < ntop + nr:
            a = N[j - ntop] * math.pi / 2; q = -R + R * math.sin(a); return (TX + x + nx * q, TY + y + ny * q, TZ - R + R * math.cos(a) + soft(x, y) * (1 - N[j - ntop]))
        d = down[j - ntop - nr]; o = fold(s, d)
        return (TX + x + nx * o, TY + y + ny * o, TZ - R - d + .14 * max(0, o) * d)
    Z = linen['size']; j0 = ntop + nr + len(down) - 6
    def uv(i, j):
        s, x, y, d, e = info(i, j)
        if j > j0 or hemface[0]: return (HEM * i / nu, .985 - .94 * (d - (drop - band)) / band)
        if j <= ntop: return (x / Z, y / Z)
        s_ = P_ * i / nu; return (s_ / Z, (-TB - R - d) / Z)
    hemface = [False]
    part = 12                                   # 焼き込みではスカートを12枚の短冊に分ける
    def lm_(i, j, i0=None):
        s, x, y, d, e = info(i, j)
        if j <= ntop + 1: return (x * (1 if j <= ntop else 1.006), y * (1 if j <= ntop else 1.01))
        b = i0 // (nu // part); return (4 + (P_ * i / nu) * 1.12 + b * .3 + 0, d + .02 + e * .0 + (0 if j >= ntop + nr else -.02 * (1 - N[j - ntop])))
    # grid() は頂点ごとの展開なので、短冊の切れ目のため面ごとに作る
    bm = bmesh.new(); l1 = bm.loops.layers.uv.new('UVMap'); l2 = bm.loops.layers.uv.new('LM')
    g = [[bm.verts.new(fn(i, j)) for j in range(rows)] for i in range(nu)]
    for i in range(nu):
        for j in range(rows - 1):
            q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            f = bm.faces.new([g[a % nu][b] for a, b in q]); hemface[0] = j >= j0; f.material_index = 1 if j >= j0 else 0
            for lp, (a, b) in zip(f.loops, q):
                lp[l1].uv = uv(a, b)
                if j < ntop: lp[l2].uv = lm_(a, b)
                else:
                    s = P_ * a / nu; k = i // (nu // part); d = -R * (1 - N[b - ntop]) * 1.5 if b < ntop + nr else down[b - ntop - nr]
                    if b == ntop: d = -R * 1.5
                    lp[l2].uv = (4 + k * .4 + s * 1.12, d * 1.05)
                    if j < j0: lp[l1].uv = (s / Z, (-TB - R + (-R * (1 - N[b - ntop]) * 1.4 if b < ntop + nr else 0) - max(0, d)) / Z)
            hemface[0] = False
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = kit._obj('plate_cloth', bm, linen, uv=None); o.data.materials.append(hem); CUSTOM.append(o); return o


clo = cloth()
leg = [(.0001, 0), (.022, 0), (.030, .008), (.033, .03), (.028, .055), (.020, .07), (.019, .085), (.030, .10), (.036, .125), (.030, .15), (.021, .165), (.024, .20), (.031, .32), (.036, .45), (.030, .56), (.045, .60), (.045, .74)]
legs = [lathe('leg', leg, wood, Matrix.Translation((TX + sx * (TA - .20), TY + sy * (TB - .17), 0)), 24) for sx in (-1, 1) for sy in (-1, 1)]
legs.append(box('top', TX - TA + .03, TX + TA - .03, TY - TB + .03, TY + TB - .03, TZ - .045, TZ - .012, wood, .006))
tbl = join('plate_table', legs)

# ---------- 皿 ----------
pp = [(.0001, .016), (.20, .0155), (.335, .0165), (.362, .0195), (.380, .027), (.392, .0375), (.3985, .0420), (.4045, .0435), (.412, .0428), (.45, .0475), (.50, .0545), (.522, .0580), (.5290, .0612), (.5350, .0628), (.5430, .0628), (.5490, .0600), (.5505, .0560), (.5470, .0515), (.52, .0440), (.44, .0300), (.38, .0130), (.352, .0020), (.340, .0)]
dish = turned('plate_dish', pp, porc, Matrix.Translation((TX, TY, TZ + .0015)), 128, uvs=1.12, split=(16,))


# ---------- 銀のフォークとナイフ（原点は柄の先、+Y が先） ----------
def bump(x, c, w): return math.exp(-((x - c) / w) ** 2)


HW = [(0, .0), (.006, .013), (.018, .0225), (.030, .0265), (.042, .029), (.055, .0365), (.072, .0435), (.092, .0440), (.112, .0395), (.130, .0330), (.146, .0310), (.158, .0320), (.172, .0285), (.20, .0230), (.26, .0175), (.34, .0140), (.42, .0120), (.50, .0110), (.54, .0125)]


def handle(name, ln, zc, thick, wk=1.):
    """柄: 貝がらと、二重のふち、しずくのふくらみを浮き彫りにする"""
    nu, nv = 36, 132; A = math.radians(104)
    ys = [ln * (k / nv) ** 1.22 for k in range(nv + 1)]
    wd = lambda y: spline(HW, y) * wk
    def rel(x, y):                              # x は -1..1
        a = abs(x); w = wd(y); X = x * w; k = min(1, y / .02) * (1 - min(1, max(0, y - .30) / .16))
        h = .0048 * bump(a, .83, .075) * k - .0040 * bump(a, .64, .10) * k                                  # ふち
        r, q = math.hypot(X, y - .100), math.atan2(X, .100 - y)                                            # 貝がら
        if abs(q) < 1.75: h += (.0050 * bump(r, .042, .024) + .0040 * math.cos(q * 7.) * bump(r, .046, .020)) * (1 - min(1, abs(q) / 1.75) ** 4) * (1 - .6 * bump(a, .85, .12))
        h += .0080 * bump(math.hypot(X, y - .104), 0, .009)
        e = abs(y - .185) / .062; h += .0065 * max(0, 1 - (X / (.0115 * max(.05, 1 - e) ** .6 + 1e-4)) ** 2) ** .7 * (1 if e < 1 else 0)   # しずく
        for s in (-1, 1):                       # 左右の渦
            r = math.hypot(X - s * .024 * wk, y - .137); h += .0040 * bump(r, .0085, .0035) + .0034 * bump(r, 0, .0035)
        return h
    acc = [0]
    for a, b in zip(ys, ys[1:]): acc.append(acc[-1] + b - a)
    def fn(i, j):
        a = -A + 2 * A * i / nu; y = ys[j]; w = max(wd(y), 1e-4); x = math.sin(a) / 1.0; t = thick(y) * min(1, (y / .012 + .05)) ** .5
        c = math.cos(a); c = math.copysign(abs(c) ** .40, c)
        return (w * x, y, zc(y) + t * c + (rel(x, y) if c > .2 else rel(x, y) * max(0, c) / .2))
    sz = silv['size']
    return grid(name, fn, nu, nv, silv, lambda i, j: (.02 + .96 * i / nu, ys[j]), lambda i, j: ((i / nu - .5) * 2.6 * (.010 + .9 * wd(ys[j])), ys[j]), I4, flip=False)


def fork():
    Z = [(0, .013), (.10, .0135), (.24, .030), (.40, .056), (.50, .060), (.56, .052), (.62, .034), (.68, .019), (.74, .013), (.82, .020), (.90, .041), (.97, .068)]
    zc = lambda y: spline(Z, y)
    o = [handle('fh', .54, zc, lambda y: spline([(0, .008), (.1, .009), (.3, .010), (.45, .011), (.54, .010)], y))]
    # 頭と歯: 粗い網を作って丸める。列 = 歯(2)×4 と すき間(1)×3
    WH = [(.525, .0115), (.55, .0125), (.575, .019), (.60, .038), (.625, .056), (.655, .0655), (.70, .0675), (.80, .0665), (.97, .0635)]
    ys = [.525, .54, .555, .57, .585, .60, .615, .635, .655, .675, .690, .702, .716, .74, .77, .80, .835, .87, .90, .925, .945, .958, .965]
    root = 10; tw, gp = .150, .1333; cx = []; x = -1.
    for k in range(4): cx += [x, x + tw / .5 * .5, x + tw * 2 * .5 + 0]; x += tw + gp + .0
    # 正規化: 歯4・すき間3 で幅2
    tw = .29; gp = (2 - 4 * tw) / 3; cx = []
    for k in range(4): a = -1 + k * (tw + gp); cx += [a, a + tw / 2, a + tw]
    bm = bmesh.new(); th = lambda y: spline([(.525, .0085), (.60, .0075), (.70, .0065), (.90, .0042), (.965, .0022)], y)
    def pos(i, y, s):
        w = spline(WH, y); x = cx[i] * w; k = i // 3; m = cx[k * 3 + 1] * w
        t = max(0, (y - .72) / .245); x = m + (x - m) * (1 - .46 * t ** 1.5 - .28 * max(0, (y - .94) / .025) ** 2)
        dish_ = .012 * (cx[i] ** 2) * min(1, max(0, (y - .57) / .08)) * (1 - .5 * t)
        mid = i % 3 == 1; edge = 1 if y > ys[root] or i in (0, 11) else .0
        return (x, y, zc(y) + dish_ + s * th(y) * (1.18 if mid and edge else 1.0))
    top = [[bm.verts.new(pos(i, y, 1)) for y in ys] for i in range(12)]; bot = [[bm.verts.new(pos(i, y, -1)) for y in ys] for i in range(12)]
    solid = lambda i, j: 0 <= i < 11 and 0 <= j < len(ys) - 1 and not (i % 3 == 2 and j >= root)
    for i in range(11):
        for j in range(len(ys) - 1):
            if not solid(i, j): continue
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1])); bm.faces.new((bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j], bot[i][j]))
            for (p, q), (di, dj) in ((((i, j), (i + 1, j)), (0, -1)), (((i + 1, j), (i + 1, j + 1)), (1, 0)), (((i + 1, j + 1), (i, j + 1)), (0, 1)), (((i, j + 1), (i, j)), (-1, 0))):
                if not solid(i + di, j + dj): bm.faces.new((top[q[0]][q[1]], top[p[0]][p[1]], bot[p[0]][p[1]], bot[q[0]][q[1]]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    h = kit._obj('head', bm, silv, uv=None); s = h.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 2; apply(h); uu = h.data.uv_layers.new(name='UVMap')
    for p in h.data.polygons:
        for li in p.loop_indices: c = h.data.vertices[h.data.loops[li].vertex_index].co; uu.data[li].uv = (.5 + .5 * c.x / spline(WH, c.y) * (.94 if p.normal.z > .3 else 1), c.y)
    for p in h.data.polygons: p.use_smooth = True
    lm = h.data.uv_layers.new(name='LM')        # 表は真上から、裏は別の所へ
    for p in h.data.polygons:
        up = p.normal.z > -.15
        for li in p.loop_indices: c = h.data.vertices[h.data.loops[li].vertex_index].co; lm.data[li].uv = (c.x * 1.2 + (.5 if up else 1.), c.y)
    CUSTOM.append(h); o.append(h)
    f = join('plate_fork', o); CUSTOM.remove(h); return f


def knife():
    zc = lambda y: .0235 - .004 * bump(y, 0, .1)
    o = [handle('kh', .455, zc, lambda y: spline([(0, .010), (.05, .014), (.12, .0165), (.25, .0170), (.40, .0150), (.455, .0145)], y), 1.0)]
    # 口金: 輪を重ねる
    b = [(.0125, .440), (.0165, .444), (.0190, .450), (.0180, .456), (.0150, .459), (.0150, .464), (.0185, .467), (.0215, .474), (.0205, .482), (.0165, .488), (.0150, .494), (.0170, .500), (.0195, .506), (.0170, .513), (.0100, .518), (.0001, .519)]
    K = Matrix.Translation((0, 0, .0215)) @ Matrix.Diagonal((1.15, 1, .92, 1)) @ Matrix.Rotation(-math.pi / 2, 4, 'X')
    o.append(turned('bol', b, silv, K, 32, at=2.))
    # 刃: 左（皿の側）が刃先。先は丸く反る
    n = 72; y0, y1 = .505, .985; ys = [y0 + (y1 - y0) * (1 - (1 - k / n) ** 1.6) for k in range(n + 1)]
    XR = [(y0, .017), (.54, .0225), (.62, .0270), (.75, .0285), (.86, .0270), (.92, .0215), (.955, .0120), (.975, .0010), (y1, -.013)]
    XL = [(y0, -.017), (.525, -.0235), (.55, -.0340), (.60, -.0405), (.70, -.0430), (.82, -.0420), (.90, -.0390), (.95, -.0335), (.975, -.026), (y1, -.0135)]
    cs = [(0, -.0010), (0, .0004), (.02, .0010), (.10, .0024), (.20, .0040), (.235, .0044), (.50, .0050), (.80, .0050), (.93, .0046), (.985, .0030), (1, .0008), (1, -.0010)]
    def fn(i, j):
        y = ys[j]; a, b = spline(XL, y), spline(XR, y); u, z = cs[i]; z0 = spline([(y0, .0215), (.56, .0190), (.72, .0125), (y1, .0060)], y); e = min(1, (y1 - y) / .02 + .12)
        return (a + (b - a) * u, y, z0 + z * e)
    sz = silv['size']
    o.append(grid('blade', fn, len(cs) - 1, n, silv, lambda i, j: (.12 + .82 * cs[i][0], ys[j]), lambda i, j: (3 + cs[i][0] * .085 + (i > 10) * .004 - (i < 1) * .004, ys[j]), I4))
    k = join('plate_knife', o)
    for q in o[1:]: CUSTOM.remove(q)
    return k


fk = fork(); kn = knife()
fk.location = (TX - .735, TY - .50, TZ + .001); fk.rotation_euler = (0, 0, math.radians(2.0))
kn.location = (TX + .735, TY - .50, TZ + .001); kn.rotation_euler = (0, 0, math.radians(-1.5))


# ---------- ナプキン: 三角にたたんで立てる。裾に同じレース ----------
def napkin():
    nu, nv = 150, 32; Hn = .37; turns = 1.42; a0 = math.radians(-62); band = .078
    # 巻いた円すい。外の端が手前に重なり、斜めの折り目を見せる
    def fn(i, j):
        u, v = i / nu, j / nv; a = a0 - 2 * math.pi * turns * u; t = v
        r = (.170 * (1 - t) ** .80 + .020 * math.sqrt(max(0, 1 - t))) * (1 + .13 * (1 - u) ** 1.5) * (1 if t < 1 else 0)
        f = (1 - t) ** .75 * min(1, (1 - t) * 3)
        r *= 1 + .085 * f * math.sin(a * 5 + 1.4 + 1.6 * t) + .035 * f * math.sin(a * 9 + 4 * t)
        r += .020 * f * bump(u, 0, .035) + .010 * bump(t, .06, .07) * (1 - t)      # 手前の折り返しのふくらみ
        z = Hn * (t ** .94) + .016 * (1 - t) * (.5 + .5 * math.sin(a * 5 + 1.4)) + .055 * (1 - t) ** 2 * max(0, 1 - u / .22)
        bow = math.sin(t * math.pi) * .018
        x = math.cos(a) * r + .085 * t ** 1.7 - bow; y = math.sin(a) * r * .64 + .05 * t
        return (x, y, z)
    al = [0]
    for i in range(nu): al.append(al[-1] + (Vector(fn(i + 1, 1)) - Vector(fn(i, 1))).length)
    sl = .40; tiles = round(al[-1] / .092); hj = 5; Z = linen['size']
    bm = bmesh.new(); l1 = bm.loops.layers.uv.new('UVMap'); l2 = bm.loops.layers.uv.new('LM')
    # 下の hj 段を細かくしてレースの帯にする
    vs = [band / sl * k / hj for k in range(hj + 1)] + [band / sl + (1 - band / sl) * (k / (nv - hj)) for k in range(1, nv - hj + 1)]
    old = fn; fn2 = lambda i, k: old(i, vs[k] * nv)
    g = [[bm.verts.new(fn2(i, k)) for k in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for k in range(nv):
            q = [(i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k)]
            f = bm.faces.new([g[a][b] for a, b in q]); f.material_index = 1 if k < hj else 0
            for lp, (a, b) in zip(f.loops, q):
                lp[l1].uv = (-al[a] / al[-1] * tiles, .045 + .94 * vs[b] * sl / band) if k < hj else (al[a] / Z, vs[b] * sl / Z)
                w = 1 - .72 * vs[b]; lp[l2].uv = ((al[a] - al[-1] / 2) * w, vs[b] * sl * 1.05)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-6)
    o = kit._obj('nap', bm, nap, uv=None); o.data.materials.append(nhem)
    c = Vector((0, 0, .15)); bad = sum(1 for p in o.data.polygons if p.normal.dot(Vector((p.center.x, p.center.y * 2, 0))) < 0)
    if bad > len(o.data.polygons) / 2: o.data.flip_normals()
    CUSTOM.append(o); return o


nap = mat('linen_nap', 'plate_linen', size=.55, rough=.95, two_sided=True); INFO['linen_nap']['env'] = .4
nhem = img_mat('hem_nap', 'plate_hem.png', .95, alpha=True); INFO['hem_nap'].update(cut=1, repeat=True, env=.4)
[n for n in nhem.node_tree.nodes if n.type == 'TEX_IMAGE'][0].extension = 'REPEAT'
npk = join('plate_napkin', [napkin()]); npk.location = (TX - 1.005, TY - .22, TZ + .003); npk.rotation_euler = (0, 0, math.radians(-6))


# ---------- ランプ（原点は天井の掛け具） ----------
def lamp2():
    r = .275; hh = .205; o = []; n = 10; st = 120
    prof = [(.055, 1.), (.10, .965), (.150, .885), (.195, .77), (.230, .63), (.254, .47), (.268, .30), (.275, .14), (.279, 0.)]
    zb = LZ; B = Matrix.Translation((0, 0, zb))
    pet = lambda a: abs(math.sin(a * n / 2))               # 0 = 桟, 1 = 花びらの中ほど
    def fn(i, j, k=1.):
        a = 2 * math.pi * i / st; R, z = prof[j]; t = j / (len(prof) - 1); p = pet(a)
        q = R * (1 + .045 * t * p ** .7) * k
        return (math.cos(a) * q, math.sin(a) * q, z * hh * k - .030 * t ** 3 * p ** .8)
    for sgn, k in ((False, 1.), (True, .985)):
        o.append(grid('sh', lambda i, j: fn(i, j, k), st, len(prof) - 1, glass, lambda i, j: (i / st, 1 - j / (len(prof) - 1)), lambda i, j: (0, 0), B, True, flip=not sgn))
        CUSTOM.pop()
    for k in range(n):
        o.append(tube('rib', [tuple(Vector(fn(k * st / n, j, 1.006))) for j in range(len(prof))], .0032, br, B, 6))
    o.append(tube('rm', [fn(i, len(prof) - 1, 1.004) for i in range(st)], .0042, br, B, 6, True))
    top = zb + hh
    o.append(lathe('gal', [(.0001, .135), (.010, .133), (.016, .124), (.012, .112), (.010, .104), (.022, .096), (.027, .086), (.022, .074), (.018, .066), (.034, .056), (.050, .040), (.062, .020), (.066, .012), (.088, .006), (.092, -.004), (.086, -.014), (.060, -.012)], br, Matrix.Translation((0, 0, top)), 40))
    for i in range(20):
        a = 2 * math.pi * i / 20; o.append(lathe('bd', [(.0001, .006), (.0045, .004), (.006, 0), (.0001, -.003)], br, Matrix.Translation((.091 * math.cos(a), .091 * math.sin(a), top + .003)), 6))
    z0 = top + .135; m = 62; pit = (H - .04 - z0) / m
    for i in range(m):
        zz = z0 + pit * (i + .5); pts = [(.0105 * math.cos(q), 0, zz + (pit * .5 + .006) * math.sin(q)) for q in [k * math.pi / 6 for k in range(12)]]
        if i % 2: pts = [(0, p[0], p[2]) for p in pts]
        o.append(tube('ch', pts, .0030, br, I4, 4, True))
    o.append(lathe('can', [(.0001, 0), (.06, 0), (.06, -.012), (.042, -.03), (.015, -.045), (.0001, -.045)], br, Matrix.Translation((0, 0, H)), 24))
    o.append(lathe('bulb', [(.0001, -.052), (.022, -.048), (.040, -.030), (.046, -.004), (.040, .024), (.022, .050), (.017, .072), (.017, .10)], bulb, Matrix.Translation((0, 0, zb + .062)), 24))
    q = join('plate_lamp', o); q.data.transform(Matrix.Translation((-0, 0, -H))); q.location = (TX, TY, H); return q


lam = lamp2()


def light_cone():
    """奥がわの半分だけの、平たい円すいを2枚。左右の端は絵の中で消えるので、輪かくが出ない"""
    o = []; top, bot = LZ + .035, TZ + .012
    for f, dy in ((1., .28), (.66, .24)):
        r0, r1 = .272 * f, 1.42 * f
        def fn(i, j): a = math.pi * (1 - i / 40); t = j / 8; r = r0 + (r1 - r0) * t; return (math.cos(a) * r, math.sin(a) * r * dy + .02, top + (bot - top) * t)
        o.append(grid('c', fn, 40, 8, cone, lambda i, j: (.002 + .996 * i / 40, 1 - j / 8), lambda i, j: (0, 0), I4)); CUSTOM.pop()
    q = join('plate_cone', o)
    if q.data.polygons[160].normal.y > 0: q.data.flip_normals()
    q.data.transform(Matrix.Translation((0, 0, -H))); q.location = (TX, TY, H); return q


con = light_cone()

# きらめき（フォークとナイフの先。原点は中心、-Y を向く）
def spark(name, p, s):
    c = card(name, s, s, glint, Matrix.Rotation(math.radians(180), 4, 'Z') @ Matrix.Rotation(math.radians(-14), 4, 'X')); c.data.uv_layers.new(name='LM'); c.location = p; return c


bpy.context.view_layer.update()
gl1 = spark('plate_glint_1', fk.matrix_world @ Vector((.022, .958, .085)), .17)
gl2 = spark('plate_glint_2', kn.matrix_world @ Vector((-.012, .965, .030)), .17)


# ---------- 銀のふた（原点はふちの中心） ----------
def cloche():
    R = .625; out = [(.585, .004), (.600, .000), (.622, .002), (.634, .010), (.634, .020), (.624, .028), (.612, .032), (.607, .040), (.610, .050), (.606, .060), (.598, .066)]
    n0 = len(out); hd = .50
    out += [(.592 * math.cos(q) ** .92, .072 + hd * math.sin(q)) for q in [math.radians(k) for k in (3, 8, 14, 21, 28, 35, 42, 49, 56, 62, 68, 73, 77)]]
    x, z = out[-1]; out += [(.118, z + .012), (.122, z + .020), (.112, z + .028), (.088, z + .032), (.070, z + .040), (.050, z + .046)]
    x, z = out[-1]
    out += [(.026, z + .010), (.020, z + .022), (.019, z + .034), (.030, z + .040), (.034, z + .048), (.028, z + .056), (.020, z + .060), (.024, z + .068), (.040, z + .080), (.050, z + .098), (.052, z + .114), (.046, z + .132), (.032, z + .146), (.014, z + .153), (.010, z + .160), (.013, z + .168), (.008, z + .176), (.0001, z + .178)]
    k = len(out) - 1
    inn = [(.0001, .555), (.10, .552), (.20, .535), (.32, .492), (.42, .425), (.50, .335), (.55, .235), (.575, .13), (.583, .06), (.585, .004)]
    def flute(a, j): return 1 + (.006 * math.cos(a * 60) if 6 <= j <= 9 else 0) + (.10 * abs(math.cos(a * 6)) if k - 9 <= j <= k - 6 else 0)
    a = turned('cl', out, dome, I4, 120, uvs=2.9, flute=flute); b = turned('ci', inn, dome, I4, 72, uvs=2.9, at=9.)
    if sum(p.normal.z * p.area for p in b.data.polygons) > 0: b.data.flip_normals()          # 内側は下を向く
    if sum(p.normal.z * p.area for p in a.data.polygons if p.center.z > .2) < 0: a.data.flip_normals()
    # ふちの玉
    c = []
    for i in range(72):
        q = 2 * math.pi * i / 72; e = lathe('bd', [(.0001, .010), (.007, .0068), (.010, 0)], dome, Matrix.Translation((.606 * math.cos(q), .606 * math.sin(q), .036)) @ Matrix.Rotation(q, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y'), 8)
        lm = e.data.uv_layers.new(name='LM')
        for li, lp in enumerate(e.data.loops): v = e.data.vertices[lp.vertex_index].co; lm.data[li].uv = (14 + i * .03 + (v - Vector((.606 * math.cos(q), .606 * math.sin(q), .036))).dot(Vector((-math.sin(q), math.cos(q), 0))), v.z)
        c.append(e)
    r = join('plate_cloche', [a, b] + c); CUSTOM.remove(b); return r


clc = cloche(); PARK = Vector((TX, TY, 4.4)); FAR = Vector((30, 0, 0))
# 見せる向きの確認: 外側が外を向くように
bm = bmesh.new(); bm.from_mesh(clc.data); bm.free()

# ---------- 光 ----------
WARM = (1, .80, .56)
pt = light_point(TX, TY, LZ + .05, 25, WARM, .06)
spread = light_area((TX, TY - .05, 2.55), (0, 0, -1), 1.9, .9, 21, (1, .79, .60))        # 光のにじみ: 机の端まで
front = light_area((-1.1, .75, 1.5), (.55, 1, -.45), .8, .9, 31, (.98, .73, .96))             # 扉からもれる藤色の光
side = [light_area((sx * 2.3, 2.2, 1.5), (-sx, .55, -.45), .8, 1.2, 3.2, (.62, .55, 1.)) for sx in (-1, 1)]
ck = [light_area(FAR + Vector((-.5, -1.4, 1.9)), (.3, .75, -1), 1.2, .8, 46, (1, .84, .64)), light_area(FAR + Vector((0, 0, -.9)), (0, 0, 1), 1.0, 1.0, 13, (1, .80, .60))]
AWAY = Vector((-30, 0, H))                                    # ランプの金具は別の場所で焼く（電球のすぐそばで焼けつくため）
ck.append(light_area((-30.6, -1.5, LZ + 1.3), (.35, .9, -.75), .9, .7, 30, (1, .91, .84))); ck.append(light_area((-30, 0, LZ - 1.1), (0, 0, 1), .9, .9, 16, (1, .86, .74)))
cf = [light_area(FAR + Vector((1.5, -1.8, .7)), (-.7, 1, -.05), 1, 1.4, 22, (.72, .64, 1.))]
box('block', -.9, .9, -.40, -.20, -.1, 2.7, void, 0)            # 入口の目かくし（書き出さない）
world((0, 0, 0), 0)
for o in (lam, con, gl1, gl2): o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
for o in (con, gl1, gl2): o.visible_transmission = False
clc.visible_shadow = True; clc.location = PARK
bpy.context.view_layer.update()

SPOTS = {'plate': [TX, TY, TZ + .02], 'plate_front': [TX, TY - .5, TZ + .06], 'fork': [TX - .72, TY, TZ + .04], 'knife': [TX + .72, TY, TZ + .03], 'napkin': [TX - 1.0, TY - .2, TZ + .2],
         'lamp': [TX, TY, LZ + .06], 'cloche_up': [TX, TY, 4.4], 'cloche_down': [TX, TY, TZ + .004], 'table_front': [0, TY - TB, TZ],
         'player_in': [0, 1.25, 0], 'player_close': [0, 1.95, 0], 'gent': [-.85, 1.75, 0], 'gent_right': [.85, 1.75, 0]}
META = {'mats': INFO, 'poly': [[-1.7, 0], [1.7, 0], [1.7, 2.3], [-1.7, 2.3]], 'len': L, 'eye': 1.57, 'entry': {'pos': [0, 1.25], 'yaw': 0, 'pitch': -17},
        'boxes': [], 'lampPos': [TX, TY, LZ + .06], 'spots': {k: [round(c, 3) for c in v] for k, v in SPOTS.items()}}
STAT = [room, tbl, clo, dish, fk, kn, npk, clc]
SCALE = {'plate_void': .07, 'plate_table': .3, 'plate_cloth': 1., 'plate_dish': 1.15, 'plate_fork': 1.9, 'plate_knife': 1.9, 'plate_napkin': 1.25, 'plate_cloche': .55, 'plate_lamp': .3}


def unwrap(objs):
    """手で決めた展開はそのまま、残りは自動。大きさをそろえてから、部品ごとの細かさをかけて詰める"""
    names = {o.name for o in CUSTOM}
    def edit(os_, fn):
        bpy.ops.object.select_all(action='DESELECT')
        for o in os_: o.select_set(True)
        bpy.context.view_layer.objects.active = os_[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); fn(); bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs:
        l = o.data.uv_layers.get('LM') or o.data.uv_layers.new(name='LM'); o.data.uv_layers.active = l
    auto = [o for o in objs if o.name not in names]; print('auto', [o.name for o in auto])
    edit(auto, lambda: bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=.2))
    edit(objs, lambda: (bpy.ops.uv.select_all(action='SELECT'), bpy.ops.uv.average_islands_scale()))
    for o in objs:
        k = SCALE.get(o.name, 1.); d = o.data.uv_layers['LM'].data; a = np.empty(len(d) * 2, np.float32); d.foreach_get('uv', a); d.foreach_set('uv', a * k)
    edit(objs, lambda: (bpy.ops.uv.select_all(action='SELECT'), bpy.ops.uv.pack_islands(margin_method='FRACTION', margin=3 / 2048, rotate=True)))


def black_uv(out, objs):
    """光らせるだけの物（光のすじ・きらめき）は、焼き込みの真っ黒な点を引かせる"""
    from PIL import Image
    a = sum(np.asarray(Image.open(f'{out}/{n}.png').convert('L').resize((512, 512), Image.BOX)).astype(int) for n in ('lmA', 'lmB'))
    k = 5; ok = np.ones((512 - 2 * k, 512 - 2 * k), bool)
    for dy in range(-k, k + 1):
        for dx in range(-k, k + 1): ok &= a[k + dy:512 - k + dy, k + dx:512 - k + dx] == 0
    ys, xs = np.nonzero(ok); print('black', len(ys))
    u, v = (xs[0] + k + .5) / 512, 1 - (ys[0] + k + .5) / 512
    for o in objs:
        l = o.data.uv_layers.get('LM') or o.data.uv_layers.new(name='LM')
        for d in l.data: d.uv = (u, v)


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    if '--look' in sys.argv:
        pitch = lambda y, z, p, x=0, yaw=0: ((x, y, z), (x + math.sin(math.radians(yaw)) * 2, y + math.cos(math.radians(yaw)) * 2, z + 2 * math.tan(math.radians(p))))
        poses = {'ref': (*pitch(1.25, 1.57, -19), 62), 'port': (*pitch(1.25, 1.57, -17), 75), 'door': (*pitch(-1.6, 1.57, -8), 62), 'close': (*pitch(1.9, 1.57, -34), 62),
                 'fork': ((-.75, 2.2, 1.45), (-.75, 3.15, .75), 50), 'knife': ((.72, 2.2, 1.45), (.72, 3.15, .75), 50), 'nap': ((-.85, 2.1, 1.35), (-1.0, 2.95, .92), 45), 'lamp': ((0, 2.1, 1.57), (0, 3.2, 1.75), 45),
                 'skirt': ((.2, 1.4, .9), (.35, 2.5, .5), 55), 'cloche': ((30, -2., .75), (30, 0, .30), 45), 'handle': ((-.72, 2.45, 1.05), (-.72, 2.80, .77), 40)}
        bpy.context.scene.cycles.transparent_max_bounces = 40; i = sys.argv.index('--look'); w, h = int(sys.argv[i + 2]), int(sys.argv[i + 3])
        for p in sys.argv[i + 1].split(','):
            clc.location = FAR if p == 'cloche' else PARK; clc.visible_shadow = p == 'cloche'
            render(f'{out}/look_{p}.png', *poses[p][:2], *((h, w) if p == 'port' else (w, h)), poses[p][2], 20)
    if '--meta' in sys.argv:
        r = json.load(open(out + '/room.json')); r.update(META); json.dump(r, open(out + '/room.json', 'w'))
    if '--bake' in sys.argv:
        t0 = time.time(); eyes = eye_grid(-1.5, 1.5, .2, 2.2, .7, (.8, 1.57, 2.1)) + [(sx, 1.2, 1.2) for sx in (-2, 2)] + [(0, -1.5, 1.5), (0, -3, 1.5)]
        clc.location = (0, 0, 60); con.hide_viewport = False; bpy.context.view_layer.update()
        hide = [con, gl1, gl2]; loc = [o.location.copy() for o in hide]
        for o in hide: o.location.z += 80
        bpy.context.view_layer.update(); cull([tbl, clo, dish, fk, kn], eyes)
        for o, l in zip(hide, loc): o.location = l
        clc.location = FAR; bpy.context.view_layer.update()
        lam.location = AWAY; bpy.context.view_layer.update(); objs = STAT + [lam]; unwrap(objs)
        day, lampL = [front] + side + cf, [pt, spread] + ck
        em = bulb.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; em.default_value = 0
        gm = glass.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; gm.default_value = 0
        for l in lampL: l.hide_render = True
        T = '--test' in sys.argv; ra = bake(objs, out + '/lmA.png', 512 if T else 1024, 10 if T else 56, unwrap=False)
        for l in lampL: l.hide_render = False
        for l in day: l.hide_render = True
        rb = bake(objs, out + '/lmB.png', 1024 if T else 2048, 8 if T else 48, unwrap=False)
        r = {'rangeA': ra, 'rangeB': rb, 'id': 'plate', **META}
        black_uv(out, [con, gl1, gl2]); clc.location = PARK; lam.location = (TX, TY, H); bpy.context.view_layer.update()
        export(objs + [con, gl1, gl2], out + '/room.glb')
        json.dump(r, open(out + '/room.json', 'w')); print('total', round(time.time() - t0), 's')
