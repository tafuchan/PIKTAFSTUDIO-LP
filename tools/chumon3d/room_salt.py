"""塩の部屋（sc09）。python3 room_salt.py OUT [--tex] [--look 名前 幅 高さ | --bake]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit, random
from ornate import picture_frame, ribbon
random.seed(9)
L, W, ZS, RISE = 5.2, 1.35, 2.95, .70          # 奥行き・幅の半分・丸天井の付け根・丸みの高さ
H = ZS + RISE
PTS = [(-W, 0), (W, 0), (W, L), (-W, L)]


# ---------- この部屋だけの質感（tex/salt_*.jpg） ----------
def make_tex():
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    rng = np.random.default_rng(5)
    op = lambda n: np.asarray(Image.open(f'{TEX}/{n}.jpg').convert('RGB')).astype(np.float32)
    hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    sv = lambda a, n, q=90: Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{TEX}/{n}.jpg', quality=q)

    def ramp(src, stops, out):                  # 濃淡だけ借りて色をのせ替える
        l = op(src).mean(2); r = np.argsort(np.argsort(l[::4, ::4].ravel())); ls = np.sort(l[::4, ::4].ravel())
        t = np.searchsorted(ls, l) / len(ls); xs = np.linspace(0, 1, len(stops)); c = np.stack([hx(s) for s in stops])
        sv(np.stack([np.interp(t, xs, c[:, k]) for k in range(3)], -1), out)
    ramp('m_darkwood', ('#672840', '#782e49', '#82344d', '#8b3b51', '#9a4957'), 'salt_plum')
    br_ = op('m_plaster'); br_ = np.roll(br_ - br_.mean((0, 1)), 200, 0); sv(op('salt_plum') * (1 + br_.mean(2, keepdims=True) / 255 * 1.1), 'salt_plum')     # 筆のあとを重ねる
    ramp('m_darkwood', ('#b06560', '#c87a6c', '#d48872', '#de997e', '#eab08c'), 'salt_edge')
    ramp('m_plaster', ('#cbc8dc', '#d8d6e6', '#dfddec', '#e7e6f2', '#f3f2fa'), 'salt_silver')
    w = op('wall_5c'); m = w.mean(1, keepdims=True).mean(0, keepdims=True); g = w.mean(2, keepdims=True)
    k = np.clip((g - 95) / 90, 0, 1); sv(hx('#e04a4c') * (1 - k) + hx('#f08478') * k + (w - np.asarray(Image.fromarray(w.astype(np.uint8)).filter(ImageFilter.GaussianBlur(14))).astype(np.float32)) * .9, 'salt_wall')
    p = op('m_plaster'); p = p - p.mean((0, 1)); P = lambda s, k: np.asarray(Image.fromarray(np.clip(p + 128, 0, 255).astype(np.uint8)).resize((s, s))).astype(np.float32) * k - 128 * k
    # 皿: ふちに青い波もよう
    s = 1536; im = Image.new('RGB', (s, s), '#fdeee0'); d = ImageDraw.Draw(im); c = s / 2
    pol = lambda a, r: (c + r * c * math.cos(a), c + r * c * math.sin(a))
    d.ellipse([*pol(math.pi, .66)[:1], c - .66 * c, c + .66 * c, c + .66 * c], outline='#e8cfc4', width=10)
    nb = 9
    for i in range(nb):
        a0 = 2 * math.pi * i / nb; st = 2 * math.pi / nb
        # 波の線（太さが変わる筆の線）
        for q in range(150):
            t = q / 149; a = a0 + st * t; r = .815 + .052 * math.sin(2 * math.pi * t)
            x, y = pol(a, r); ww = 7 + 9 * abs(math.cos(2 * math.pi * t)); d.ellipse([x - ww, y - ww, x + ww, y + ww], fill=('#6d84c4', '#5a72b8')[q % 2])
        for t, r, sz in ((.25, .775, 12), (.75, .862, 12), (.17, .765, 8), (.33, .765, 8), (.67, .872, 8), (.83, .872, 8)):
            x, y = pol(a0 + st * t, r); d.ellipse([x - sz, y - sz, x + sz, y + sz], fill='#7f93cc')
        for sg in (-1, 1):                      # 葉
            for q in range(26):
                t = q / 25; x, y = pol(a0 + st * (.5 + sg * (.03 + .10 * t)), .815 - sg * .02 - sg * .055 * t); ww = 1 + 12 * math.sin(math.pi * t); d.ellipse([x - ww, y - ww, x + ww, y + ww], fill='#6178bd')
    a = np.asarray(im.resize((768, 768), Image.LANCZOS)).astype(np.float32); sv(a + P(768, .5), 'salt_plate')
    # 塩入れ: 8面ガラス。上は透けた桃色、下は塩
    s = 1024; a = np.zeros((s, s, 3), np.float32); y, x = np.mgrid[0:s, 0:s] / s; f = (x * 8) % 1; v = 1 - y
    lv = .60 + .03 * np.sin(x * 2 * math.pi * 3) + .015 * np.sin(x * 2 * math.pi * 11)
    glass = hx('#dc9a9c') * (1 - f[..., None] * .25) + hx('#ffffff') * .04; salt = hx('#fff8f0') * (1 - .10 * f[..., None])
    kk = np.clip((lv - v) * 50, 0, 1)[..., None]; a = glass * (1 - kk) + salt * kk
    a += (np.exp(-((v - lv) / .008) ** 2) * -26)[..., None] * np.array([.7, 1, .8]); e = np.minimum(f, 1 - f)
    a = a * (1 - np.exp(-(e / .030) ** 2)[..., None] * .16) + 255 * (np.exp(-((f - .16) / .045) ** 2) * (.30 + .3 * (v > lv)))[..., None] * np.array([1, .97, .95]) * .8
    a = np.where((v < .055)[..., None], hx('#eab8ac'), a); sv(a + P(s, .35), 'salt_shaker')
    # 灯りの笠: 上が桃色、すそが生成り。縦のすじ
    s = 512; y, x = np.mgrid[0:s, 0:s] / s; n = np.asarray(Image.fromarray((rng.random((3, 64)) * 255).astype(np.uint8)).resize((s, s), Image.BICUBIC)).astype(np.float32) / 255
    t = np.clip((y - .1) / .75 + (n - .5) * .35, 0, 1)[..., None]; a = hx('#f4949a') * (1 - t) + hx('#ffe2b8') * t; a *= (.94 + .12 * n)[..., None]; a = a * (1 - .10 * np.abs(np.cos(x * 8 * math.pi)) ** 8)[..., None]; sv(a, 'salt_shade')
    # 目玉: 中心が正面。中心からの距離 = 正面からの角度（外周が真うしろ）
    s = 1024; y, x = np.mgrid[0:s, 0:s]; dx = (x + .5) / s * 2 - 1; dy = (y + .5) / s * 2 - 1; th = np.hypot(dx, dy) * 180
    ir = Image.open(f'{TEX}/m_iris.jpg').convert('RGB'); IR = 27.; k = int(s * IR / 180); ir = np.asarray(ir.resize((k, k), Image.LANCZOS)).astype(np.float32)
    a = np.broadcast_to(hx('#dfeef4'), (s, s, 3)).copy(); a = a * (1 - .62 * np.clip((th - 27) / 30, 0, 1)[..., None] * np.array([1, .8, .55])); a += P(s, .25)
    a *= (1 - .93 * np.clip((th - 46) / 18, 0, 1))[..., None]; o = (s - k) // 2; full = np.zeros_like(a); full[o:o + k, o:o + k] = ir; q = np.clip((IR - .8 - th) / 1.6, 0, 1)[..., None]; a = a * (1 - np.exp(-((th - IR) / 5) ** 2)[..., None] * .45); a = a * (1 - q) + np.clip(full * np.array([.62, .88, 1.08]), 0, 255) * q
    for ex, ey, r in ((-9, -10, 4.0), (8, 9, 1.9)): a = a + (255 - a) * np.clip((r - np.hypot(dx * 180 - ex, dy * 180 - ey)) / 1.4, 0, 1)[..., None] * (.96 if r > 4 else .6)
    sv(a, 'salt_eye', 93)
    b = '/tmp/claude-0/s/811223654967/scratchpad/codeximg/bg_salt2.png'
    if os.path.exists(b):
        im = Image.open(b).convert('RGB'); im.thumbnail((1280, 1280)); im.save(f'{TEX}/salt_bg.jpg', quality=90)
    ImageDraw


if '--tex' in sys.argv:
    make_tex()
reset()
wp = mat('wall', 'salt_wall', size=.62, rough=.88)
pm = mat('plum', 'salt_plum', size=.8, rough=.42)
pe = mat('plumedge', 'salt_edge', size=.5, rough=.45)
dw = mat('dark', 'm_darkwood', size=.7, rough=.42)
pl = mat('plaster', 'm_ceiling', size=1.9, rough=.95)
stone = mat('stone', 'm_ceiling', size=.7, rough=.8)
br = mat('brass', 'm_gold', size=.35, rough=.3)
sv = mat('silver', 'salt_silver', size=.35, rough=.26, metal=.18, emit='#8e8ab4', emit_strength=.10)
cap_ = mat('capmetal', color='#b3a4b2', rough=.32, metal=.45)
shell = mat('shell', color='#e8b4a6', rough=.55)
shelle = mat('shelledge', color='#ffd7b4', rough=.5)
fl = mat('floor', 'floor_red', size=.48, rough=.24)
lace = mat('lace', alpha='lace', rough=.95)
glass = mat('shade', 'salt_shade', rough=.35, emit='#ff7c8c', emit_strength=.46, two_sided=True)
bulb = mat('bulb', color='#fff0d4', emit='#ffe0a8', emit_strength=3.2)
hole = mat('hole', color='#120c10', rough=1)
red = mat('bow', color='#c4202c', rough=.5, two_sided=True)
glaze = mat('glaze', color='#fff6ec', rough=.18)
jarb = mat('jarblue', 'jar_blue', rough=.18)
blue = mat('cobalt', color='#3d63c6', rough=.2)
salt = mat('salt', color='#fffaf4', rough=.9)
platem = mat('platepaint', 'salt_plate', rough=.25)
shak = mat('shakerglass', 'salt_shaker', rough=.16)
lidm = mat('lid', color='#2c1626', rough=.8)
eye = img_mat('salt_eyeball', 'salt_eye.jpg', emit=.95)
plate_b = img_mat('plate_pull', 'p_pull.jpg', .3)


# ---------- 形の道具 ----------
def mould(name, path, prof, mats, M=I4, closed=False):
    """壁の面(x,z)の線に沿って断面 [(横へ d, 手前へ h, 質感番号)...] を伸ばす。d は進む向きの左が +"""
    P = [Vector(p) for p in path]; n = len(P); segs = n if closed else n - 1
    nor = []
    for i in range(segs):
        d = (P[(i + 1) % n] - P[i]).normalized(); nor.append(Vector((-d.y, d.x)))
    mit = []
    for i in range(n):
        a = nor[(i - 1) % segs] if (closed or i) else nor[0]; b = nor[i % segs] if (closed or i < n - 1) else nor[-1]
        m = a + b; mit.append(m / max(.35, m.dot(a)))
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(prof, prof[1:] + prof[:1])); s = 1 if area >= 0 else -1
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); acc = [0]
    for p, q in zip(prof, prof[1:]): acc.append(acc[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
    V = [[bm.verts.new((P[i].x + mit[i].x * d, h, P[i].y + mit[i].y * d)) for d, h, *_ in prof] for i in range(n)]
    run = 0
    for i in range(segs):
        j = (i + 1) % n; ln = (P[j] - P[i]).length
        for k in range(len(prof) - 1):
            dd, dh = prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]
            want = Vector((nor[i].x * dh * s, -dd * s, nor[i].y * dh * s))
            f = bm.faces.new((V[i][k], V[j][k], V[j][k + 1], V[i][k + 1])); f.normal_update()
            mi = prof[k][2] if len(prof[k]) > 2 else 0; sz = mats[mi].get('size', 1.)
            for lp, (u, v) in zip(f.loops, ((acc[k], run), (acc[k], run + ln), (acc[k + 1], run + ln), (acc[k + 1], run))): lp[uvl].uv = (u / sz, v / sz)
            f.material_index = mi
            if f.normal.dot(want) < 0: f.normal_flip()
        run += ln
    o = kit._obj(name, bm, mats[0], M, uv=None)
    for m in mats[1:]: o.data.materials.append(m)
    o.data.set_sharp_from_angle(angle=math.radians(38))
    return o


def fill(name, outer, holes, y, m, M=I4, face=1):
    """穴のあいた平らな板（x,z の輪郭）"""
    bm = bmesh.new()
    for lp in [outer] + holes:
        vs = [bm.verts.new((x, y, z)) for x, z in lp]
        for a, b in zip(vs, vs[1:] + vs[:1]): bm.edges.new((a, b))
    bmesh.ops.triangle_fill(bm, edges=bm.edges[:], use_beauty=True, use_dissolve=False, normal=(0, 1, 0))
    bm.normal_update()
    for f in bm.faces:
        if f.normal.y * face < 0: f.normal_flip()
    return kit._obj(name, bm, m, M, smooth=False)


def sheet(name, g, m, want, M=I4, uv=None, smooth=True):
    """点の格子 g[i][j] を面にする。want(中心)->外向き"""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); V = [[bm.verts.new(p) for p in r] for r in g]
    ni, nj = len(g), len(g[0]); uv = uv or (lambda i, j: (i / (ni - 1), j / (nj - 1)))
    for i in range(ni - 1):
        for j in range(nj - 1):
            q = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
            try: f = bm.faces.new([V[a][b] for a, b in q])
            except ValueError: continue
            f.normal_update()
            for lp, (a, b) in zip(f.loops, q): lp[uvl].uv = uv(a, b)
            if f.normal.dot(Vector(want(f.calc_center_median()))) < 0: f.normal_flip()
    return kit._obj(name, bm, m, M, smooth=smooth, uv=None)


def turn(name, segs, M=I4, steps=48, ripple=None, sharp=50):
    """ろくろ。segs = [(断面の点, 質感, 横の繰り返し)...]（下から外側を上へ、内側へ折り返す）"""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); ms = []
    ch = [p for prof, _, _ in segs for p in prof]; flip = sum((p[0] + q[0]) * (q[1] - p[1]) for p, q in zip(ch, ch[1:])) < 0
    for prof, m, rep in segs:
        if m not in ms: ms.append(m)
        acc = [0]
        for p, q in zip(prof, prof[1:]): acc.append(acc[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
        for s in range(steps):
            a0, a1 = 2 * math.pi * s / steps, 2 * math.pi * (s + 1) / steps
            P = lambda a, r, z: (math.cos(a) * r * (ripple(a, z) if ripple else 1), math.sin(a) * r * (ripple(a, z) if ripple else 1), z)
            for k in range(len(prof) - 1):
                (r0, z0), (r1, z1) = prof[k], prof[k + 1]
                f = bm.faces.new([bm.verts.new(P(a, r, z)) for a, r, z in ((a0, r0, z0), (a1, r0, z0), (a1, r1, z1), (a0, r1, z1))])
                f.material_index = ms.index(m)
                for lp, (u, v) in zip(f.loops, ((s, k), (s + 1, k), (s + 1, k + 1), (s, k + 1))): lp[uvl].uv = (u / steps * rep, acc[v] / acc[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=2e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-5)
    if flip: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    o = kit._obj(name, bm, ms[0], M, uv=None)
    for m in ms[1:]: o.data.materials.append(m)
    o.data.set_sharp_from_angle(angle=math.radians(sharp))
    return o


def loft(name, secs, m, M=I4, n=9, p=.75):
    """浮き彫りの棒。secs = [(z, 中心x, 半幅, 厚み)...]。断面はかまぼこ形"""
    g = [[(cx - w * math.cos(math.pi * j / (n - 1)), h * math.sin(math.pi * j / (n - 1)) ** p, z) for j in range(n)] for z, cx, w, h in secs]
    o = sheet(name, g, m, lambda c: (0, 1, 0), M); uv_world(o, m.get('size', 1.)); return o


def spline(ps, n):
    """通る点をなめらかにつなぐ（Catmull-Rom）"""
    ps = [Vector(p) for p in ps]; out = []
    for i in range(len(ps) - 1):
        a, b, c, d = ps[max(0, i - 1)], ps[i], ps[i + 1], ps[min(len(ps) - 1, i + 2)]
        for k in range(n):
            t = k / n; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(v) for v in out + [ps[-1]]]


def rect(x0, x1, z0, z1): return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
def ogee(x0, x1, z0, z1, r=.12, s=.03):
    """上の角だけえぐった鏡板の輪郭（反時計回り）"""
    q = [(x0, z0), (x1, z0), (x1, z1 - r - s), (x1 - s, z1 - r - s)]
    q += [(x1 - s - (r - s) * 0 - (r) * math.sin(t) * .9, z1 - s - r * math.cos(t)) for t in [k * math.pi / 2 / 9 for k in range(1, 9)]]
    q += [(x1 - s - r * .9, z1 - s), (x1 - s - r * .9, z1)]
    c = (x0 + x1) / 2
    return q + [(2 * c - x, z) for x, z in q[2:][::-1]]


MO = [(0, 0), (.004, .010), (.010, .013, 1), (.016, .012), (.021, .006), (.029, .009), (.036, .001)]           # 鏡板のふち（番号1 = すれて明るい角）
RB = [(-.007, 0, 1), (-.005, .005, 1), (0, .007, 1), (.005, .005, 1), (.007, 0)]                              # 細い明るい筋
ell = lambda a, b, zc, n=44, t0=0, t1=math.pi: [(a * math.cos(t0 + (t1 - t0) * k / n), zc + b * math.sin(t0 + (t1 - t0) * k / n)) for k in range(n + 1)]
T = Matrix.Translation

wB, wR, wF, wL = room_poly(PTS, ZS)            # うしろ・右・正面・左（ZS より上は丸天井）
S = []
DW, DH = 1.15, 2.50; PW, PH = .95, 2.15
wF.hole(W - DW / 2, W + DW / 2, 0, DH); wB.hole(W - PW / 2, W + PW / 2, 0, PH)
wy0, wy1, wz0, wz1 = 2.15, 3.40, .97, 2.60     # 左の窓（左の壁では x がそのまま y）
wx = lambda y: y                               # 左の壁
rx = lambda y: L - y                           # 右の壁
print('left wall x0 ->', tuple(wL.M @ Vector((0, 0, 0))), 'right ->', tuple(wR.M @ Vector((0, 0, 0))))
if abs((wL.M @ Vector((0, 0, 0))).y) > .1: wx = lambda y: L - y
wL.hole(*sorted((wx(wy0), wx(wy1))), wz0, wz1)
for n, w in zip('BRFL', (wB, wR, wF, wL)): S.append(w.skin('wall' + n, wp, .5))
S.append(slab('floor', PTS, 0, fl))


# ---------- 腰板 ----------
def wains(nm, w, spans, h=.95, pw=.58):
    M = w.M; B = lambda s, *c, g='x', bv=.004: S.append(box(nm + s, *c, pm, bv, M, g))
    for si, (a, b) in enumerate(spans):
        q = nm + str(si); n = max(1, round((b - a) / pw)); d = (b - a) / n
        B(q + 'b', a, b, 0, .042, 0, .13, bv=.006); B(q + 'c', a, b, 0, .058, h - .045, h, bv=.012); B(q + 'r', a, b, 0, .026, h - .155, h - .07); B(q + 'br', a, b, 0, .026, .15, .235)
        S.append(mould(q + 'bm', [(b, .13), (a, .13)], [(0, .042), (-.012, .038, 1), (-.018, .030), (-.030, .026)], [pm, pe], M))
        S.append(mould(q + 'cm', [(a, h - .045), (b, h - .045)], [(0, .052), (-.010, .046, 1), (-.016, .034), (-.030, .026)], [pm, pe], M))
        S.append(mould(q + 'ct', [(a, h - .012), (b, h - .012)], [(p[0] * .8, p[1] * .7 + .056, 1) for p in RB], [pe, pe], M))
        for i in range(n + 1):
            c = a + i * d; B(q + f's{i}', max(a, c - .05), min(b, c + .05), 0, .026, .235, h - .155, g='z')
        for i in range(n):
            l, r = a + i * d + .05, a + (i + 1) * d - .05
            S.append(mould(q + f'm{i}', rect(l - .004, r + .004, .231, h - .151), [(x, y * .95 + .020, *z) for x, y, *z in MO[:-1]] + [(.036, .008), (.068, .008)], [pm, pe], M, True))
            B(q + f'p{i}', l + .062, r - .062, 0, .020, .235 + .062, h - .155 - .062, g='z', bv=.011)


wains('wsL', wL, [(0, L)]); wains('wsR', wR, [(0, L)])
wains('wsB', wB, [(0, W - PW / 2 - .125), (W + PW / 2 + .125, 2 * W)], pw=.8); wains('wsF', wF, [(0, W - .85), (W + .85, 2 * W)])
S += door_trim('tB', wB, W - PW / 2, W + PW / 2, PH, pm, w=.125)
for s in (-1, 1):
    x = W + s * (PW / 2 + .0625); S.append(mould('tBm', rect(x - .036, x + .036, .24, PH - .03), [(a, b * .6 + .035, *c) for a, b, *c in MO[:4]] + [(.022, .0352)], [pm, pe], wB.M, True))
S.append(mould('tBt', [(W - PW / 2 - .16, PH + .125), (W + PW / 2 + .16, PH + .125)], [(p[0], p[1] + .045, 1) for p in RB], [pe, pe], wB.M))
S.append(box('sillB', -PW / 2 - .02, PW / 2 + .02, -.17, .005, -.01, .006, pm, .003, grain='x')); S.append(box('sillF', -DW / 2 - .02, DW / 2 + .02, L - .005, L + .17, -.01, .006, pm, .003, grain='x'))

# ---------- 丸天井 ----------
arc = ell(W, RISE, ZS, 36)
acc = [0]
for p, q in zip(arc, arc[1:]): acc.append(acc[-1] + math.dist(p, q))
S.append(sheet('vault', [[(x, L * j / 6, z) for j in range(7)] for x, z in arc], pl, lambda c: (-c.x, 0, ZS - .5 - c.z), uv=lambda i, j: (acc[i] / 1.9, L * j / 6 / 1.9)))
for M, y in ((wF.M, L), (wB.M, 0)): S.append(fill('lun', [(W + x, z) for x, z in arc], [], 0, pl, M))
RIB = [(0, -.085), (.022, -.082), (.030, -.066, 1), (.036, -.062), (.052, -.045), (.060, -.022), (.064, 0), (.060, .022), (.052, .045), (.036, .062, 1), (.030, .066), (.022, .082), (0, .085)]
for y in (.05, 1.78, 3.52, L - .05):
    S.append(mould('rib', arc, [(d, h * .8, *m) for d, h, *m in RIB], [pm, pe], T((0, y, 0))))
    for s in (-1, 1):                          # 骨の付け根の持ち送り
        K = T((s * W, y, ZS)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Z')
        S.append(box('crbA', -.080, .080, 0, .105, -.045, 0, pm, .008, K)); S.append(box('crbB', -.062, .062, 0, .08, -.085, -.045, pm, .008, K))
        S.append(extrude('crbC', [(-.045, -.085), (.045, -.085), (.036, -.15), (.014, -.20), (-.014, -.20), (-.036, -.15)], .09, pm, K @ T((0, .02, 0)), .010))
        S.append(mould('crbe', [(-.080, -.022), (.080, -.022)], [(a * .7, b * .6 + .1045, 1) for a, b, *_ in RB], [pe, pe], K))
CR = [(-.10, .002), (-.094, .012, 1), (-.088, .016), (-.066, .020), (-.046, .040), (-.030, .052, 1), (-.022, .056), (-.004, .058), (.012, .050)]
for nm, w in (('crL', wL), ('crR', wR)): S.append(mould(nm, [(0, ZS), (L, ZS)], CR, [pm, pe], w.M))
S.append(mould('crB', [(0, ZS), (2 * W, ZS)], [(d, h * .8, *m) for d, h, *m in CR], [pm, pe], wB.M))
for a, b in ((0, W - .74), (W + .74, 2 * W)): S.append(mould('crF', [(a, ZS), (b, ZS)], [(d, h * .7, *m) for d, h, *m in CR], [pm, pe], wF.M))

# ---------- さいごの扉のまわり ----------
FM = wF.M; SP = 2.62                           # アーチの付け根
B = lambda s, x0, x1, *c, g='z', bv=.006, m=pm: S.append(box(s, W + x0, W + x1, *c, m, bv, FM, g))
for s in (-1, 1):
    X = lambda a, b: sorted((s * a, s * b))
    ed = lambda z, a, b, y, k=1.: S.append(mould('pe', [(W + X(a, b)[0], z), (W + X(a, b)[1], z)], [(p[0] * k, p[1] * k + y, 1) for p in RB], [pe, pe], FM))
    B('jamb', *X(DW / 2, DW / 2 + .02), -.16, .02, 0, DH + .02, bv=.003)
    B('case', *X(DW / 2 + .004, .625), 0, .034, 0, SP - .02)
    B('pb0', *X(.600, .870), 0, .118, 0, .17); B('pb1', *X(.608, .862), 0, .108, .17, .20, bv=.012); ed(.172, .604, .866, .114, .8)
    B('pb2', *X(.620, .850), 0, .092, .19, .87); B('pb3', *X(.612, .858), 0, .108, .865, .90, bv=.010); B('pb4', *X(.598, .872), 0, .126, .90, .965, bv=.010); ed(.955, .598, .872, .122, .8); ed(.905, .598, .872, .122, .6)
    B('ps0', *X(.612, .858), 0, .10, .965, 1.01, bv=.012)
    B('ps', *X(.628, .842), 0, .080, 1.0, 2.40)
    for z0, z1, y in ((.245, .82, .092), (1.06, 2.34, .080)):
        a, b = X(.662, .808); S.append(mould('pp', rect(W + a, W + b, z0, z1), [(d, h * .9 + y - .001, *m) for d, h, *m in MO[:-1]] + [(.034, y + .0004)], [pm, pe], FM, True))
    B('pc0', *X(.618, .852), 0, .092, 2.385, 2.42, bv=.010); B('pc1', *X(.628, .842), 0, .086, 2.42, 2.485); B('pc2', *X(.612, .858), 0, .104, 2.485, 2.525, bv=.012); B('pc3', *X(.592, .878), 0, .132, 2.525, SP, bv=.012)
    ed(2.402, .618, .852, .089, .8); ed(2.535, .592, .878, .128, .8); ed(SP - .012, .592, .878, .128, .8)
B('jt', -DW / 2 - .02, DW / 2 + .02, -.16, .02, DH, DH + .02, g='x', bv=.003)
B('lin', -.60, .60, 0, .050, DH + .004, SP, g='x'); B('lin2', -.60, .60, 0, .078, SP - .035, SP, g='x', bv=.010)
S.append(mould('lie', [(W - .598, SP - .028), (W + .598, SP - .028)], [(p[0] * .9, p[1] * .8 + .074, 1) for p in RB], [pe, pe], FM)); S.append(mould('lie2', [(W - .598, DH + .022), (W + .598, DH + .022)], [(p[0], p[1] * .8 + .049, 1) for p in RB], [pe, pe], FM))
AR = [(W + x, z) for x, z in ell(.585, .42, SP, 56)]
S.append(fill('tym', AR, [], .012, pm, FM))
arch = [(-d, h, *m) for d, h, *m in [(-.012, .012), (-.010, .040), (0, .050, 1), (.008, .052), (.030, .048), (.036, .040), (.058, .036), (.064, .022)]]
S.append(mould('arI', AR, arch, [pm, pe], FM))
tan = mat('archcream', 'm_ceiling', color='#ffe2bd', size=1.1, rough=.9)
S.append(mould('arC', AR, [(-.060, .024), (-.168, .024)], [tan], FM))
S.append(mould('arO', AR, [(-d, h, *m) for d, h, *m in [(.160, .022), (.164, .050), (.172, .062, 1), (.182, .066), (.205, .060), (.214, .046), (.240, .050), (.252, .062, 1), (.262, .058), (.270, .030), (.272, 0)]], [pm, pe], FM))

# 貝の飾り: 花びら形の7枚と、つけ根の玉、両わきの小さな巻き
def petal(ang, ln, wd, y0, r0=.055):
    K = FM @ T((W, y0, SP + .012)) @ Matrix.Rotation(-(ang - math.pi / 2), 4, 'Y') if False else FM @ T((W, y0, SP + .012))
    nu, nv = 14, 10; ca, sa = math.cos(ang), math.sin(ang)
    hw = lambda t: wd * (.30 + .70 * math.sin(min(1, t / .74) * math.pi / 2) ** 1.1) * (1 if t < .74 else math.sqrt(max(0, 1 - ((t - .74) / .26) ** 2)) * .985 + .015)
    def P(t, s, k, lift):                       # k: ふちからの縮み
        r = r0 + (ln - r0) * t; q = hw(t) * s
        return (ca * r - sa * q, lift, sa * r + ca * q)
    dish = lambda t, s: .012 + .020 * t + .034 * (1 - s * s) * math.sin(math.pi * min(1, t * .9 + .06)) - .010 * math.exp(-((t - .62) / .22) ** 2) * (1 - s * s)
    g = [[P(t, s, 0, dish(t, s)) for s in [j / nv * 2 - 1 for j in range(nv + 1)]] for t in [i / nu for i in range(nu + 1)]]
    o = [sheet('sh', g, shell, lambda c: (0, 1, 0), K)]
    rim = [P(t, -1, 0, dish(t, 1) + .002) for t in [i / 12 for i in range(4, 13)]] + [P(t, 1, 0, dish(t, 1) + .002) for t in [i / 12 for i in range(12, 3, -1)]]
    rim = [p for i, p in enumerate(rim) if i == 0 or (Vector(p) - Vector(rim[i - 1])).length > .004]
    o.append(tube('shr', spline(rim, 2), .0085, shelle, K, 6))
    o.append(tube('shm', [P(t, 0, 0, dish(t, 0) + .001) for t in [i / 8 for i in range(1, 6)]], .006, shelle, K, 4, radii=[.6, 1, 1, .8, .3]))
    return o
for deg, ln, wd, y in ((90, .335, .078, .034), (58, .325, .072, .024), (122, .325, .072, .024), (29, .345, .066, .016), (151, .345, .066, .016), (8, .375, .040, .010), (172, .375, .040, .010)):
    S += petal(math.radians(deg), ln, wd, y)
S.append(turn('shb', [([(.0001, .050), (.026, .044), (.040, .026), (.046, .010), (.046, 0)], shelle, 1)], FM @ T((W, .040, SP + .035)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 24))
for k in range(9):
    a = math.pi * (k + .5) / 9; S.append(turn('shd', [([(.0001, .010), (.007, .007), (.010, 0)], shelle, 1)], FM @ T((W + .064 * math.cos(a), .062, SP + .02 + .060 * math.sin(a))) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 8))
for s in (-1, 1): S.append(tube('shs', [(W + s * (.385 + .034 * math.cos(q * .55) * (1 - q / 15)), .034, SP + .036 + .032 * math.sin(q * .55) * (1 - q / 15)) for q in range(12)], .010, shelle, FM, 6))


# ---------- さいごの扉 ----------
KX, KZ = .205, 1.385                          # かぎ穴の板の中心
def keyhole(rc, zc, hn, hb, zb, na=26, nl=5):
    """丸 + すそ広がり。同じ点の数で内と外を作るので、そのまま面でつなげる"""
    # 首の線は (hn, 円との交点) から (hb, zb) へ
    z1 = zc - math.sqrt(rc * rc - hn * hn); a1 = math.atan2(z1 - zc, hn)
    p = [(rc * math.cos(a1 + (math.pi - 2 * a1) * k / na), zc + rc * math.sin(a1 + (math.pi - 2 * a1) * k / na)) for k in range(na + 1)]
    p += [(-hn + (-hb + hn) * k / nl, z1 + (zb - z1) * k / nl) for k in range(1, nl + 1)]
    p += [(-hb + 2 * hb * k / nl, zb) for k in range(1, nl + 1)]
    p += [(hb + (hn - hb) * k / nl, zb + (z1 - zb) * k / nl) for k in range(1, nl)]
    return p
kI = keyhole(.085, .085, .040, .074, -.165); kO = keyhole(.134, .085, .082, .134, -.218); kM = [((a[0] * .55 + b[0] * .45), (a[1] * .55 + b[1] * .45)) for a, b in zip(kI, kO)]


def last_door():
    r = []; yf, yb = -.018, -.078; g = .005; x0, x1, z1 = W - DW / 2 + g, W + DW / 2 - g, DH - g; pn = yf - .010
    up = ogee(W - .455, W + .455, 1.03, 2.385); lo = rect(W - .455, W + .455, .17, .945)
    out = rect(x0, x1, .010, z1)
    r.append(fill('df', out, [up, lo], yf, pm, FM)); r.append(fill('dl', lo, [], pn, pm, FM))
    hs = [[(W + s * KX + x, KZ + z) for x, z in kM] for s in (-1, 1)]
    r.append(fill('du', up, hs, pn, pm, FM)); r.append(fill('db', out, hs, yb, pm, FM, -1))
    r.append(mould('de', out, [(0, yb), (0, yf)], [pm], FM, True)) ; e = r[-1]
    # 側面は外向きに
    md = [(d - .006, h + (yf if d < .02 else pn + .001), *m) for d, h, *m in MO[:-1]] + [(.034, pn + .0004)]
    md[0] = (-.006, yf - .001)
    for q, c in ((up, 1), (lo, 1)): r.append(mould('dm', q, md, [pm, pe], FM, True))
    r.append(mould('dm2', rect(W - .400, W + .400, .225, .890), [(p[0] * .6, p[1] * .6 + pn, 1) for p in RB], [pe, pe], FM, True))
    # かぎ穴の板（本当に穴があいている）
    for s in (-1, 1):
        n = len(kI); mix = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); rows = []
        for t, h in ((0, yb - .001), (0, pn + .012), (.10, pn + .021), (.22, pn + .024), (.66, pn + .021), (.80, pn + .026), (.92, pn + .021), (1, pn + .010), (1, pn - .001)):
            rows.append([(W + s * KX + q[0], h, KZ + q[1]) for q in [mix(a, b, t) for a, b in zip(kI, kO)]])
        rows = [q + q[:1] for q in rows]
        cx = W + s * KX
        inn = sheet('kt', [rows[0], rows[1]], hole, lambda c: (cx - c.x, 0, KZ + (.085 if c.z > KZ + .01 else -.1) - c.z), FM); r.append(inn)
        o = sheet('kp', rows[1:], sv, lambda c: (0, 1, 0), FM); uv_world(o, .35); o.data.set_sharp_from_angle(angle=math.radians(28)); r.append(o)
        for a in (18, 162, 270 - 32, 270 + 32):   # とめ鋲
            rr = .1095; x, z = (rr * math.cos(math.radians(a)), .085 + rr * math.sin(math.radians(a))) if a < 200 else ((-1 if a < 270 else 1) * .104, -.19)
            r.append(turn('kr', [([(.0001, .006), (.005, .0045), (.0075, 0)], sv, 1)], FM @ T((cx + x, pn + .021, KZ + z)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 10))
    # 銀のフォーク
    K = FM @ T((W - .165, pn + .0005, 1.70)); hd = [(.0, 0, .010, .004), (.006, 0, .022, .010), (.022, 0, .036, .014), (.050, 0, .040, .017), (.085, 0, .034, .017), (.115, 0, .025, .015), (.128, 0, .029, .016), (.142, 0, .022, .014), (.20, 0, .016, .013), (.27, 0, .0125, .012), (.335, 0, .012, .012)]
    r.append(loft('fk', hd + [(.360, 0, .016, .012), (.380, 0, .028, .011), (.400, 0, .043, .011), (.422, 0, .051, .012), (.450, 0, .053, .013), (.476, 0, .0525, .013)], sv, K))
    for i in range(4):
        x = (i - 1.5) * .0277; r.append(loft('ft', [(.462, x, .0108, .013), (.476, x, .0106, .0135), (.55, x * 1.02, .0088, .013), (.62, x * 1.05, .0062, .011), (.640, x * 1.06, .0030, .007), (.645, x * 1.06, .0006, .002)], sv, K, 7))
    # ナイフ
    K2 = FM @ T((W + .165, pn + .0005, 1.70)); hk = [(.0, 0, .010, .004), (.006, 0, .020, .010), (.022, 0, .034, .015), (.050, 0, .037, .019), (.085, 0, .032, .019), (.112, 0, .025, .018), (.124, 0, .029, .019), (.138, 0, .023, .017), (.20, 0, .021, .016), (.26, 0, .023, .016), (.272, 0, .027, .018), (.284, 0, .027, .018), (.292, 0, .020, .015), (.302, 0, .024, .014), (.310, 0, .016, .010)]
    r.append(loft('nh', hk, sv, K2))
    bl = [(.308, -.004, .014, .008), (.318, -.007, .025, .009), (.34, -.007, .030, .009), (.42, -.006, .031, .009), (.50, -.004, .031, .009), (.56, .001, .028, .009), (.60, .008, .021, .008), (.63, .017, .012, .006), (.645, .024, .004, .003), (.648, .026, .0008, .001)]
    r.append(loft('nb', bl, sv, K2, 9, .45))
    for q in (K, K2):                           # 柄の彫り: しずく形と巻き
        r.append(loft('or', [(.024, 0, .002, .017), (.032, 0, .012, .021), (.055, 0, .015, .024), (.085, 0, .010, .023), (.112, 0, .002, .017)], sv, q, 7))
        r.append(loft('or2', [(.145, 0, .002, .015), (.165, 0, .006, .018), (.24, 0, .004, .017), (.262, 0, .001, .013)], sv, q, 6))
        for s in (-1, 1):
            r.append(tube('sc', [(s * (.026 + .013 * math.cos(k * .6) * (1 - k / 13)), .013, .016 + .013 * math.sin(k * .6) * (1 - k / 13)) for k in range(10)], .0042, sv, q, 4))
            r.append(tube('sc2', [(s * (.027 + .009 * math.cos(k * .6) * (1 - k / 13)), .013, .124 + .010 * math.sin(k * .6) * (1 - k / 13)) for k in range(10)], .0036, sv, q, 4))
    return join('salt_door', r, FM @ Vector((x0, (yf + yb) / 2, 0)))


door = last_door()
for z in (.72, 1.98):                         # 銀の蝶番（枠側に固定。扉の回転軸の上）
    K = FM @ T((W - DW / 2 + .002, .002, z))
    S.append(turn('hg', [([(.0001, -.150), (.008, -.146), (.011, -.138), (.007, -.130), (.018, -.124), (.018, -.045), (.0165, -.043), (.0165, -.041), (.018, -.039), (.018, .039), (.0165, .041), (.0165, .043), (.018, .045), (.018, .124), (.007, .130), (.011, .138), (.008, .146), (.0001, .150)], sv, 1)], K, 18))
    uv_world(S[-1], .35)
# 銀の文字（下の鏡板）。絵の余白を切って大きく見せる
def crop_card(name, w, m, file, M):
    from PIL import Image
    im = Image.open(TEX + '/' + file); x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox(); x0 -= 8; y0 -= 8; x1 += 8; y1 += 8
    h = w * (y1 - y0) / (x1 - x0); o = card(name, w, h, m, M); print(name, 'crop', x0, y0, x1, y1, 'h', round(h, 3))
    for l in o.data.uv_layers['UVMap'].data: u, v = l.uv; l.uv = ((x0 + u * (x1 - x0)) / im.width, 1 - (y1 - v * (y1 - y0)) / im.height)
    return o
bt2 = join('salt_backtext2', [crop_card('last', .64, img_mat('decal_last', 'd_last_front.png', .45, alpha=True), 'd_last_front.png', FM @ T((W, -.018 - .010 + .004, .558)))])

# 目: 玉の中心が原点。正面は -Y。まぶたは X 軸まわりに +50° 回すと閉じる（上のまぶた）
movable = [door, bt2]; eyes = []; _LR = .0636
def rim(a, r, h, w=.047):
    x = r * math.cos(a); z = h * max(0, 1 - (x / w) ** 2); return math.degrees(math.asin(max(-1, min(1, z / max(1e-4, r * math.sin(a))))))
def ball(name, r, h, el1, m, n=48, k=14):
    """X 軸を両はしにした球の一部。el: 正面 -Y から上への角度"""
    g = [[(r * math.cos(a), -r * math.sin(a) * math.cos(e), r * math.sin(a) * math.sin(e)) for e in [math.radians(rim(a, r, h) + (el1 - rim(a, r, h)) * j / k) for j in range(k + 1)]] for a in [math.pi * i / n for i in range(n + 1)]]
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in q] for q in g]
    for i in range(n):
        for j in range(k):
            f = bm.faces.new((V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1])); f.normal_update()
            if f.normal.dot(f.calc_center_median()) < 0: f.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    return kit._obj(name, bm, m)
EY = Vector((0, L + .176, KZ + .085 - .004))
for s, c in ((-1, 'L'), (1, 'R')):
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); nr, ns, R = 22, 40, .062
    th = [math.pi * (i / nr) ** 1.25 for i in range(nr + 1)]
    for i in range(nr):
        for j in range(ns):
            q = [(th[i], j), (th[i + 1], j), (th[i + 1], j + 1), (th[i], j + 1)]; q = q[1:] if False else q
            f = bm.faces.new([bm.verts.new((R * math.sin(t) * math.cos(2 * math.pi * k / ns), -R * math.cos(t), R * math.sin(t) * math.sin(2 * math.pi * k / ns))) for t, k in q])
            for lp, (t, k) in zip(f.loops, q): lp[uvl].uv = (.5 + t / math.pi * .5 * math.cos(2 * math.pi * k / ns), .5 + t / math.pi * .5 * math.sin(2 * math.pi * k / ns))
            f.normal_update()
            if f.normal.dot(f.calc_center_median()) < 0: f.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-6)
    e = kit._obj('salt_eye_' + c, bm, eye, uv=None); e.location = EY + Vector((s * KX, 0, 0)); eyes.append(e)
    up = join('salt_lid_' + c, [ball('u', .0634, .026, 200, lidm), tube('lash', [(_LR * math.cos(a), -_LR * math.sin(a) * math.cos(math.radians(rim(a, _LR, .026))), _LR * math.sin(a) * math.sin(math.radians(rim(a, _LR, .026)))) for a in [math.pi * i / 30 for i in range(31)]], .0016, lidm)]); up.location = e.location
    dn = join('salt_lidlow_' + c, [ball('d', .0627, -.018, -110, lidm)]); dn.location = e.location
    movable += [up, dn]; e.visible_shadow = e.visible_diffuse = False
    for q in (up, dn): q.visible_shadow = q.visible_diffuse = False

# ---------- うしろの扉（香水の部屋の扉の裏） ----------
back = Wall((-W, 0), (W, 0), ZS)
door_prev = panel_door('door_prev', back, W - PW / 2, W + PW / 2, PH, dw, br, back_plain=True, y=.06, hinge='l')
dec = [card('perf_back', .70, .90, img_mat('decal_perfume_back', 'd_perfume_back.png', .6, alpha=True), wB.M @ T((W, -.06 + .0225 + .0095, 1.525)))]
PK = wB.M @ T((W - PW / 2 + .043, -.06 + .0225 + .0065, 1.195)) @ Matrix.Rotation(math.radians(13), 4, 'Y')          # ねじ1本でぶらさがった「引」
dec += [card('pull', .074, .0495, plate_b, PK), turn('scr', [([(.0001, .003), (.003, .0024), (.0042, 0)], br, 1)], PK @ T((.031, .0005, .019)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 10)]
PM = wB.M @ T((W, .006, 2.64)); S += picture_frame('pf', PM, .66, .48, br)
pic = card('salt_picture', .66, .48, img_mat('pic_5', 'pic_5.jpg', .5), PM @ T((0, .008, 0))); S.append(pic)

# ---------- 窓 ----------
def big_window():
    M = wL.M; a, b = sorted((wx(wy0), wx(wy1))); q = []; dp = .16
    Q = lambda *c, g='x', bv=.005: q.append(box('w', *c, pm, bv, M, g))
    for l, r in ((a - .10, a), (b, b + .10)):
        Q(l, r, 0, .035, wz0 - .02, wz1 + .02, g='z'); q.append(mould('wm', rect(l + .012, r - .012, wz0 + .03, wz1 - .01), [(d, h * .6 + .034, *m) for d, h, *m in MO[:4]] + [(.022, .0352)], [pm, pe], M, True))
    Q(a - .12, b + .12, 0, .045, wz1, wz1 + .10); Q(a - .145, b + .145, 0, .07, wz1 + .10, wz1 + .13, bv=.009); q.append(mould('we', [(a - .12, wz1 + .09), (b + .12, wz1 + .09)], [(p[0], p[1] + .044, 1) for p in RB], [pe, pe], M))
    for c in ((a - .01, a + .012, -dp, .002, wz0, wz1), (b - .012, b + .01, -dp, .002, wz0, wz1), (a, b, -dp, .002, wz1 - .012, wz1 + .01), (a, b, -dp, .002, wz0 - .01, wz0 + .012)): Q(*c, bv=0)
    Q(a - .13, b + .13, -.01, .150, wz0 - .035, wz0 + .012, bv=.012); Q(a - .10, b + .10, 0, .10, wz0 - .085, wz0 - .03, bv=.014)
    q.append(mould('wse', [(a - .125, wz0 - .012), (b + .125, wz0 - .012)], [(p[0], p[1] + .148, 1) for p in RB], [pe, pe], M))
    y0, y1 = -dp + .02, -dp + .075; f = .055
    Q(a, a + f, y0, y1, wz0, wz1, g='z'); Q(b - f, b, y0, y1, wz0, wz1, g='z'); Q(a, b, y0, y1, wz1 - f, wz1); Q(a, b, y0, y1, wz0, wz0 + f)
    for i in (1, 2): c = a + (b - a) * i / 3; Q(c - .020, c + .020, y0 + .008, y1 - .006, wz0, wz1, g='z')
    for j in (1, 2, 3): c = wz0 + (wz1 - wz0) * j / 4; k = .026 if j == 2 else .020; Q(a, b, y0 + .010, y1 - .010 + (.012 if j == 2 else 0), c - k, c + k)
    return q
S += big_window()
wm_ = (wx(wy0) + wx(wy1)) / 2; RZ = 2.86
S += rod('rod', wL, wm_ - .92, wm_ + .92, RZ, br, y=.115)
def drape(name, s, full, wt, wb, zt, z0, size=.62):
    """片側に寄せて結んだレース。s=+1 で窓の右、-1 で左。外側の端は動かず、内側の端が弧をえがいて結び目へ"""
    X0 = s * .86; topz = RZ - .012; nu, nv = 76, 30; folds = 8
    def fn(u, v):
        z = topz + (z0 - topz) * v; tt = (topz - zt) / (topz - z0)
        if v < tt: q = v / tt; w = wt + (full - wt) * max(0, 1 - q ** 2.1) ** .82; am = .030 * (1 - q * .55); dr = .05 * q
        else: q = (v - tt) / (1 - tt); w = wt + (wb - wt) * math.sin(q * math.pi / 2) ** .8; am = .0145 + .030 * q; dr = .05 * (1 - q * .5)
        k = u * folds * 2 * math.pi; c = X0 - s * dr
        x = c - s * u * w + .006 * math.sin(k * 1.0 + 1) * (1 - v)
        y = .118 + am * math.sin(k + .5 * math.sin(3 * u)) + .3 * am * math.sin(2.3 * k + v * 2) + (.045 if v > tt * .9 else 0) * min(1, (v - tt * .9) / .1 if v > tt * .9 else 0)
        sag = .05 * u * math.sin(math.pi * min(1, v / tt)) if v < tt else 0
        hem = .020 * abs(math.sin(u * 13 * math.pi)) * max(0, (v - .9) / .1) + .05 * u * max(0, (v - tt) / (1 - tt)) if v > tt else 0
        return (wm_ + x, y, z - sag + hem)
    return surface(name, fn, nu, nv, lace, wL.M, uvsize=(full * 1.7 / size, (topz - z0) / size))
cu = join('salt_curtain', [drape('c1', 1, .78, .13, .33, 1.62, .80), drape('c2', -1, .78, .13, .33, 1.62, .80)])
for i in range(8):
    for s in (-1, 1):
        a = wm_ + s * (.85 - i * .105); S.append(tube('ring', [(a, .115 + .021 * math.cos(k * math.pi / 5), RZ - .006 + .021 * math.sin(k * math.pi / 5)) for k in range(10)], .003, br, wL.M, 4, True))
def bow(M):
    """赤いリボン: 帯・輪2つ・たれ2本・結び目"""
    o = [surface('bd', lambda u, v: ((.080 + .004 * math.sin(v * 9)) * math.cos(u * 2 * math.pi), .048 * math.sin(u * 2 * math.pi) - .040, (v - .5) * .062 + .010 * math.cos(u * 2 * math.pi)), 28, 3, red)]
    for s in (-1, 1):
        def lp(u, v):
            q = math.sin(math.pi * u) ** .8; x = .125 * q * (1 + .06 * math.sin(v * 3)); y = .034 * math.sin(2 * math.pi * u) * (1 if u < .5 else .7); hh = .013 + .036 * q ** 1.3
            return (s * x, .030 + y + .005 * math.sin(v * 3 * math.pi) * q, (v - .5) * 2 * hh + .030 * q - .006 * math.sin(v * math.pi) * q)
        def tl(u, v):
            z = -.26 * v * (1 if s > 0 else .84); w = .016 + .030 * v ** .7
            return (s * (.012 + .040 * v) + (u - .5) * 2 * w + .006 * math.sin(v * 7 + s), .034 - .016 * v + .012 * math.sin(u * 2 * math.pi + v * 3), z + (.030 * abs(u - .5) * 2 * -1 if v > .99 else 0))
        o += [surface('lp', lp, 26, 6, red, thickness=.003), surface('tl', tl, 6, 16, red, thickness=.003)]
    o.append(turn('kn', [([(.0001, .032), (.016, .028), (.025, .012), (.026, -.006), (.018, -.02)], red, 1)], T((0, .030, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Diagonal((1, 1.15, 1, 1)), 16))
    for q in o: q.data.transform(M)
    if M.determinant() < 0:
        for q in o: q.data.flip_normals()
    return o
for s in (-1, 1): S += bow(wL.M @ T((wm_ + s * (.86 - .05 - .065), .185, 1.62)))
bgf = 'salt_bg.jpg' if os.path.exists(TEX + '/salt_bg.jpg') else 'bg_salt.jpg'
bg = card('backdrop', 9.8, 4.9, img_mat('backdrop', bgf, 1, emit=.92), T((-3.9, 3.4, 2.3)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z'))


# ---------- 灯り ----------
def sconce(name, w, x, z):
    """花の笠の壁灯。原点は壁の取り付け"""
    o = []; RX = Matrix.Rotation(-math.pi / 2, 4, 'X')
    OV = RX @ Matrix.Diagonal((1, 1.65, 1, 1))
    o.append(turn('bp', [([(.0001, .030), (.020, .028), (.027, .021), (.036, .020), (.044, .012), (.054, .010), (.058, .004), (.058, 0)], br, 1)], OV, 32))
    arm = spline([(0, .018, -.02), (0, .058, -.045), (0, .098, -.020), (0, .108, .050), (0, .125, .135), (0, .185, .195), (0, .255, .175), (0, .285, .105), (0, .287, .075)], 6)
    o.append(tube('ar', arm, .0095, br, res=10, radii=[1.35 - .5 * i / (len(arm) - 1) for i in range(len(arm))]))
    o.append(tube('cu', [(0, .100 + .030 * math.cos(-1.9 + k * .55) * (1 - k / 14), -.062 + .030 * math.sin(-1.9 + k * .55) * (1 - k / 14)) for k in range(11)], .006, br, res=8))
    C = T((0, .287, .055))
    o.append(turn('cp', [([(.0001, .050), (.010, .047), (.016, .036), (.012, .028), (.022, .022), (.030, .012), (.026, .006), (.036, 0), (.043, -.012), (.043, -.020), (.0001, -.020)], br, 1)], C, 28))
    for q in o: uv_world(q, .35)
    N = 8
    for layer, (k, dz, rr) in enumerate(((1., 0, 1.), (.9, .012, .86))):
        pr = [(.034, -.014), (.056, -.022), (.074, -.045), (.082, -.075), (.088, -.105), (.104, -.135), (.128, -.155), (.146, -.162)]
        def fn(u, v, pr=pr, rr=rr, dz=dz, layer=layer):
            f = v * (len(pr) - 1); i = min(len(pr) - 2, int(f)); t = f - i; r = pr[i][0] * (1 - t) + pr[i + 1][0] * t; zz = pr[i][1] * (1 - t) + pr[i + 1][1] * t
            a = 2 * math.pi * u + layer * math.pi / N; pet = abs(math.cos(a * N / 2)); r *= rr * (1 + v * (-.06 + .16 * pet ** .55)); zz += dz * v - .020 * v ** 3 * pet ** .6 + .010 * v ** 4 * math.cos(a * N * 2)
            return (r * math.cos(a), r * math.sin(a), zz)
        sh = surface('sh', fn, 96 if layer == 0 else 64, 11 if layer == 0 else 6, glass, C, uvsize=(1, 1))
        for l in sh.data.uv_layers['UVMap'].data: l.uv = (l.uv[0], 1 - l.uv[1])
        o.append(sh)
    o.append(turn('bu', [([(.0001, -.140), (.018, -.135), (.030, -.115), (.032, -.092), (.022, -.066), (.014, -.045), (.012, -.02)], bulb, 1)], C, 18))
    j = join(name, o); D = w.M @ T((x, 0, z)); R = D.to_3x3()
    if R.determinant() < 0: R = R @ Matrix.Diagonal((-1, 1, 1))
    j.rotation_euler = R.to_euler(); j.location = D.translation
    return j, D @ Vector((0, .287, -.06))
SY, SZ = 4.62, 2.10
sL, pL = sconce('salt_sconce_L', wL, wx(SY), SZ); sR, pR = sconce('salt_sconce_R', wR, rx(SY), SZ)
movable += [sL, sR]

# ---------- 皿と塩入れ（形は場所ごとに共有） ----------
def dish(name, r):
    rip = lambda a, z: 1 + (.030 * (abs(math.cos(a * 6)) - .6) if z < 1 else 0)
    N, prof = 72, [(.0001, .010), (.40, .010), (.58, .011), (.645, .015), (.70, .026), (.74, .030), (.90, .034), (.985, .040), (1., .038), (.985, .032), (.80, .020), (.60, .0)]
    g = []
    for i in range(N + 1):
        a = 2 * math.pi * i / N; k = 1 + .045 * (abs(math.cos(a * 6)) ** .7 - .62)
        g.append([(r * q * (1 if q < .72 else 1 + (k - 1) * (q - .72) / .28 if q <= 1 else k) * math.cos(a), h, r * q * (1 if q < .72 else 1 + (k - 1) * (q - .72) / .28) * math.sin(a)) for q, h in prof])
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); V = [[bm.verts.new(p) for p in q] for q in g]
    for i in range(N):
        for j in range(len(prof) - 1):
            f = bm.faces.new((V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1])); f.normal_update()
            dd, dh = prof[j + 1][0] - prof[j][0], (prof[j + 1][1] - prof[j][1]) / r; am = 2 * math.pi * (i + .5) / N; want = Vector((-dh * math.cos(am), dd, -dh * math.sin(am)))
            if f.normal.dot(want) < 0: f.normal_flip()
            for lp in f.loops: c = lp.vert.co; lp[uvl].uv = (.5 - c.x / r * .5 / 1.03, .5 + c.z / r * .5 / 1.03)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-5)
    o = kit._obj(name, bm, platem, uv=None); o.data.set_sharp_from_angle(angle=math.radians(60)); return o
def shaker(name):
    """8面のガラスの塩入れ。原点は首のうしろ（壁の釘）、高さ .19"""
    rb, rt, hb = .040, .024, .118; g = []; Z0 = -.122
    ring = lambda r, z: [(r * math.cos(math.pi / 8 + i * math.pi / 4), r * math.sin(math.pi / 8 + i * math.pi / 4), z) for i in range(9)]
    rows = [ring(rb * .90, 0), ring(rb, .005), ring(rb, .012), ring(rt + .002, hb - .008), ring(rt - .001, hb)]; vs = [0, .02, .06, .95, 1.]
    b = sheet('sb', rows, shak, lambda c: (c.x, c.y, -.001), uv=lambda i, j: (j / 8, vs[i]), smooth=False)
    e = [tube('se', [(q * math.cos(math.pi / 8 + i * math.pi / 4), q * math.sin(math.pi / 8 + i * math.pi / 4), z) for q, z in ((rb, .012), (rt + .002, hb - .008))], .0016, glaze, res=4) for i in range(8)]
    c = turn('sc', [([(rt + .001, hb - .004), (rt + .006, hb - .002), (rt + .007, hb + .006), (rt + .003, hb + .010), (rt + .005, hb + .014), (rt + .006, hb + .026), (rt + .002, hb + .038), (.018, hb + .048), (.0001, hb + .053)], cap_, 1)], I4, 20); uv_world(c, .12)
    hs = [turn('sh', [([(.0001, .0006), (.0024, 0)], hole, 1)], T((.0125 * math.cos(k * math.pi / 3) * (k > 0), .0125 * math.sin(k * math.pi / 3) * (k > 0), hb + (.0503 if k else .0528))) @ (Matrix.Rotation(.32, 4, Vector((-math.sin(k * math.pi / 3), math.cos(k * math.pi / 3), 0))) if k else I4), 6) for k in range(7)]
    o = join(name, [b] + e + [c] + hs); o.data.transform(T((0, .042, Z0))); return o
# (y, z)。右の壁 皿9・塩入れ11、左の壁 皿5・塩入れ7
PR = [(4.72, 1.30), (4.02, 1.68), (4.10, 2.52), (3.36, 2.10), (3.30, 1.28), (2.62, 1.72), (2.56, 2.58), (1.86, 2.14), (1.80, 1.34)]
SR = [(4.98, 1.72), (4.66, 1.66), (4.98, 2.42), (4.34, 1.24), (4.36, 2.72), (3.72, 1.32), (3.70, 2.58), (3.02, 1.70), (2.96, 2.50), (2.24, 1.28), (2.22, 2.46)]
PL = [(4.20, 1.62), (4.72, 1.28), (4.18, 2.54), (1.34, 1.70), (1.30, 2.52)]
SL = [(4.98, 1.66), (4.62, 1.64), (4.98, 2.50), (4.24, 1.18), (3.94, 2.10), (1.62, 1.26), (.96, 2.10)]
reps, insts = [], []
def put(kind, start, spots, w, fy, mk, rot):
    groups = {}
    for i, (y, z) in enumerate(spots):
        key = 'far' if y > 3.6 else 'near'; nm = f'salt_{kind}_{start + i}'
        groups.setdefault(key, []).append((nm, y, z))
    for key, l in groups.items():
        base = mk(l[0][0]); mid = sorted(l, key=lambda q: abs(q[1] - sum(t[1] for t in l) / len(l)) + .5 * abs(q[2] - 1.9))[0]
        for nm, y, z in l:
            o = base if nm == base.name else bpy.data.objects.new(nm, base.data)
            if o is not base: bpy.context.scene.collection.objects.link(o)
            o.location = w.M @ Vector((fy(y), .001, z)); o.rotation_euler = (0, 0, rot); (reps if nm == mid[0] else insts).append(o)
put('plate', 1, PR, wR, rx, lambda n: dish(n, .150), math.pi / 2); put('plate', 10, PL, wL, wx, lambda n: dish(n, .150), -math.pi / 2)
put('shaker', 1, SR, wR, rx, shaker, math.pi / 2); put('shaker', 12, SL, wL, wx, shaker, -math.pi / 2)

# ---------- 塩のつぼと柱 ----------
JX, JY, JZ = .84, 3.62, .95
def pedestal():
    K = T((JX, JY, 0)); q = [box('pd0', -.205, .205, -.205, .205, 0, .085, stone, .014, K), box('pd1', -.180, .180, -.180, .180, .085, .115, stone, .012, K)]
    q.append(turn('pdt', [([(.150, .112), (.168, .118), (.176, .132), (.170, .148), (.154, .156), (.150, .168), (.160, .176), (.156, .184), (.149, .19)], stone, 1)], K, 48))
    n, fn = 128, 16; zs = [.186, .20, .215, .235, .26, .45, .66, .70, .725, .742, .755, .77]; g = []
    for z in zs:
        e = max(0, min(1, (z - .20) / .05)) * max(0, min(1, (.755 - z) / .05)); e = math.sqrt(e * (2 - e)) if e > 0 else 0; r = .152 - .012 * (z - .19) / .58; row = []
        for i in range(n + 1):
            a = 2 * math.pi * i / n; c = (a * fn / (2 * math.pi)) % 1; f = abs(c - .5) / .5; dp = math.sqrt(max(0, 1 - (f / .80) ** 2)) if f < .80 else 0
            k = r - .017 * dp * e; row.append((k * math.cos(a), k * math.sin(a), z))
        g.append(row)
    q.append(sheet('pdf', g, stone, lambda c: (c.x, c.y, 0), K, uv=lambda i, j: (j / n * 1.25, zs[i] / .7))); q[-1].data.set_sharp_from_angle(angle=math.radians(40))
    q.append(turn('pdc', [([(.139, .765), (.149, .772), (.151, .782), (.144, .790), (.146, .800), (.158, .815), (.172, .838), (.182, .856), (.182, .868), (.170, .874)], stone, 1)], K, 48))
    q += [box('pda', -.200, .200, -.200, .200, .868, .902, stone, .012, K), box('pdb', -.222, .222, -.222, .222, .900, JZ, stone, .014, K)]
    for o in q[2:]:
        if o.name.startswith(('pdt', 'pdc')): uv_world(o, .7)
    return q
S += pedestal()
body = [(.106, .036), (.134, .056), (.158, .086), (.170, .118), (.171, .142), (.163, .170), (.146, .194), (.130, .207)]
jar = turn('salt_jar', [([(.0001, .004), (.084, .004), (.092, 0), (.098, .006), (.096, .018)], glaze, 1), ([(.096, .018), (.097, .027)], blue, 1), ([(.097, .027), (.106, .036)], glaze, 1), (body, jarb, 2),
    ([(.130, .207), (.126, .214)], blue, 1), ([(.126, .214), (.127, .222), (.142, .229), (.150, .236), (.150, .243), (.142, .248), (.126, .248), (.118, .242), (.119, .225), (.135, .195), (.152, .150), (.140, .09), (.09, .045), (.0001, .04)], glaze, 1)], I4, 56)
jar.location = (JX, JY, JZ); jar.rotation_euler = (0, 0, math.radians(20))
lid = turn('salt_jarlid', [([(.0001, .006), (.105, .006), (.112, -.012), (.115, -.012), (.115, .001), (.136, .002), (.142, .007), (.138, .012)], glaze, 1), ([(.138, .012), (.130, .018)], blue, 1), ([(.130, .018), (.122, .030), (.100, .047), (.070, .060), (.036, .068)], jarb, 2), ([(.036, .068), (.026, .070)], blue, 1), ([(.026, .070), (.016, .074), (.014, .082), (.020, .088)], glaze, 1), ([(.020, .088), (.031, .098), (.036, .112), (.033, .127), (.021, .138), (.008, .1425), (.0001, .143)], blue, 1)], I4, 48)
lid.location = (JX, JY, JZ + .247)
def heap():
    n = 40; rs = [0, .02, .045, .07, .09, .105, .118, .124]; r2 = random.Random(3)
    g = [[(r * math.cos(2 * math.pi * j / n) if r else 0, r * math.sin(2 * math.pi * j / n) if r else 0, .188 + .058 * math.exp(-((r - .01) / .062) ** 2) + (.003 * math.sin(2 * math.pi * j / n * 5 + i) + .002 * math.sin(2 * math.pi * j / n * 11 + i * 2)) * (1 < i < 7) * (0 < j < n)) for j in range(n + 1)] for i, r in enumerate(rs)]
    o = sheet('salt_heap', g, salt, lambda c: (0, 0, 1)); return o
hp = heap(); hp.location = (JX, JY, JZ)
movable += [jar, lid, hp]

# ---------- 光 ----------
black = mat('block', color='#0a0609', rough=1)
box('block', -.9, .9, -.30, -.17, -.2, 2.9, black, 0); box('block2', -.9, .9, L + .30, L + .42, -.2, 2.9, black, 0)
dusk = light_area((-W - .30, (wy0 + wy1) / 2, 1.9), (1, .15, -.30), 1.25, 1.6, 34, (.93, .66, .92))
skyf = light_area((0, 2.4, ZS + .25), (0, 0, -1), 1.6, 3.6, 13, (1, .78, .80))
world((.8, .6, .8), 0.)
ptL, ptR = [light_point(p.x, p.y, p.z, 12, (1, .66, .42), .05) for p in (pL, pR)]
soL, soR = [light_point(p.x, p.y, p.z, .55, (1, .70, .50), .03) for p in (pL, pR)]     # 笠と腕だけを照らす弱い灯り（白くとばさない）
for ls, st_ in (((ptL, ptR), 'EXCLUDE'), ((soL, soR), 'INCLUDE')):
    c_ = bpy.data.collections.new('ll' + st_)
    for o in (sL, sR): c_.objects.link(o)
    for q in c_.collection_objects: q.light_linking.link_state = st_
    for l in ls: l.light_linking.receiver_collection = c_
fill_ = light_area((0, 2.9, ZS + .28), (0, 0, -1), 1.6, 3.8, 16, (1, .74, .60))
fill2 = light_area((0, .9, 1.9), (0, 1, -.12), 1.2, 1.4, 19, (1, .78, .68))
fill3 = light_area((0, 3.3, 2.5), (0, -1, -.25), 1.4, 1., 17, (1, .74, .62))
dec = join('salt_backtext', dec)
for o in [sL, sR]: o.visible_shadow = False
for o in [bt2, dec, cu] + [door_prev] * 0: o.visible_shadow = o.visible_diffuse = False
for o in (dusk, skyf, fill_, fill2, fill3): o.visible_camera = False
bg.visible_shadow = bg.visible_diffuse = False
bpy.context.view_layer.update()

INFO['decal_last'].update(emit='#b4b0cc', emitStrength=.30); INFO['decal_perfume_back'].update(emit='#c8a888', emitStrength=.12)
META = {'mats': INFO, 'poly': PTS, 'len': L, 'door': {'x': 0, 'y': 5.2, 'w': 1.15, 'h': 2.5}, 'eye': 1.57, 'entry': {'pos': [0, 1.25], 'yaw': 5, 'pitch': -3},
        'boxes': [[JX, JY, .30], [-1.30, wy1 + .15, .12]], 'lampPos': [0, SY, SZ],
        'spots': {'jar': [JX, JY, JZ + .13], 'jar_top': [JX, JY, JZ + .247], 'salt': [JX, JY, JZ + .235], 'jar_player': [.10, 2.95, 0], 'jar_gent': [-.35, 3.75, 0], 'lid_rest': [JX - .02, JY - .02, JZ + .247],
                  'keyhole_L': [-KX, L + .03, KZ + .085], 'keyhole_R': [KX, L + .03, KZ + .085], 'eye_L': [-KX, EY.y, EY.z], 'eye_R': [KX, EY.y, EY.z], 'door_player': [0, 3.85, 0], 'door_gent': [-.62, 4.10, 0], 'door_text': [0, L + .03, .558], 'door_hinge': [-DW / 2, L + .05, 0],
                  'back_door': [0, 0, 1.05], 'back_player': [0, 1.35, 0], 'back_gent': [.62, 1.75, 0], 'back_text': [0, .03, 1.525], 'cry_gent': [-.62, 2.60, 0], 'window': [-W, (wy0 + wy1) / 2, 1.8], 'picture': [0, 0, 2.64]}}
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    poses = {'ref': ((-.02, 1.55, 1.50), (0, 5.2, 1.52), 58), 'entry': ((0, 1.25, 1.57), (.2, 5.24, 1.36), 75), 'top': ((0, 2.2, 1.6), (0, 5.2, 2.75), 62), 'door': ((0, 3.55, 1.5), (0, 5.2, 1.75), 62),
             'low': ((0, 3.9, 1.3), (0, 5.2, .75), 62), 'keys': ((0, 4.3, 1.5), (0, 5.2, 1.45), 50), 'turn': ((0, 2.0, 1.57), (0, 0, 1.75), 75), 'jar': ((.25, 2.75, 1.55), (.84, 3.62, 1.02), 50), 'left': ((.7, 1.5, 1.6), (-1.35, 3.1, 1.6), 70),
             'sconce': ((.2, 3.7, 1.8), (1.3, 4.7, 2.0), 50), 'plates': ((-.6, 2.6, 1.6), (1.35, 3.6, 1.9), 60)}
    if '--jaropen' in sys.argv: lid.location.x -= .4
    if '--look' in sys.argv:
        i = sys.argv.index('--look')
        for p in sys.argv[i + 1].split(','):
            render(f'{out}/look_{p}.png', *poses[p][:2], int(sys.argv[i + 2]), int(sys.argv[i + 3]), poses[p][2], 24)
        print('tris', sum(len(p.vertices) - 2 for o in bpy.context.scene.objects if o.type == 'MESH' for p in o.data.polygons), 'static', sum(len(p.vertices) - 2 for o in S for p in o.data.polygons), {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in movable + reps + [cu, door_prev]})
    if '--meta' in sys.argv:
        r = json.load(open(out + '/room.json')); r.update(META); json.dump(r, open(out + '/room.json', 'w'))
    if '--bake' in sys.argv:
        t0 = time.time()
        for o in reps + insts: o.visible_shadow = o.visible_diffuse = False
        for o in (jar, lid, hp): o.visible_shadow = o.visible_diffuse = False
        st = join('salt_static', S)
        cull([st], eye_grid(-.95, .95, .25, 4.95, hs=(.6, 1.15, 1.65)) + [(0, L + 1.2, 1.6), (0, -1.2, 1.6)])
        mv = movable + [dec, door_prev, cu] + reps
        r = bake2([st] + mv, out, [dusk, skyf], [ptL, ptR, soL, soR, fill_, fill2, fill3], ((.8, .6, .8), 0.))
        r.update(id='salt', **META)
        export([st, bg] + eyes + mv + insts, out + '/room.glb')
        json.dump(r, open(out + '/room.json', 'w'))
        print('total', round(time.time() - t0), 's', r)
