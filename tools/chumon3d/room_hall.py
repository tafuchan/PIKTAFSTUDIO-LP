"""桃色の廊下（sc03）。python3 room_hall.py OUT [--tex 絵のフォルダ | --look 名前 幅 高さ | --bake | --meta]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit, random
from ornate import leaf, _mesh


# ---------- この部屋だけの絵（壁紙・ばら色の木・緑の扉・レース・景色） ----------
def make_tex(src):
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    rng = np.random.default_rng(5)
    hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    ld = lambda n, s=1024: np.asarray(Image.open(f'{TEX}/{n}.jpg').convert('RGB').resize((s, s), Image.LANCZOS)).astype(np.float32)
    sv = lambda a, n, q=90: Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{TEX}/{n}.jpg', quality=q)

    def ramp(l, cols):                       # 明暗 0..1 を色の並びに置きかえる
        l = np.clip(l, 0, 1) * (len(cols) - 1); i = np.minimum(l.astype(int), len(cols) - 2); t = (l - i)[..., None]; c = np.stack([hx(k) for k in cols])
        return c[i] * (1 - t) + c[i + 1] * t

    def norm(a, k=2.2):
        l = a.mean(2); return .5 + (l - l.mean()) / (l.std() * 2 * k)

    def loopnoise(s, ky, kx):                # つながるぼかしノイズ
        n = rng.random((ky, kx)); n = np.pad(n, ((2, 2), (2, 2)), 'wrap'); f = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize(((kx + 4) * s // kx, (ky + 4) * s // ky), Image.BICUBIC)).astype(np.float32) / 255
        oy, ox = 2 * s // ky, 2 * s // kx; return f[oy:oy + s, ox:ox + s]
    # 壁紙: 太さのちがう桃色の縦じま。1枚 = 0.96m
    s = 1024; br = ld('m_plaster'); b = norm(br)
    v = np.asarray(Image.fromarray((b.clip(0, 1) * 255).astype(np.uint8)).resize((s, s // 4), Image.LANCZOS)); v = np.tile(v, (4, 1)).astype(np.float32) / 255
    streak = loopnoise(s, 10, 256) * .6 + loopnoise(s, 24, 128) * .4
    cream = ramp(.55 * v + .45 * streak, ['#f3d2b4', '#f9dfc4', '#fde9d2', '#fff2e0'])
    pink = ramp(.5 * v + .5 * streak, ['#ea98a4', '#f2a8b1', '#f8b8bd', '#fccbca'])
    blush = ramp(.5 * v + .5 * streak, ['#f3c0b4', '#f9cfc2', '#fcdccd', '#fee6d8'])
    yy, xx = np.mgrid[0:s, 0:s].astype(np.float32)
    wob = (loopnoise(s, 8, 8) - .5) * 5 + (loopnoise(s, 160, 16) - .5) * 3
    def band(c0, c1):
        a, d = c0 / 96 * s, c1 / 96 * s; x = xx + wob; e = 2.5; return np.clip((x - a) / e + .5, 0, 1) * np.clip((d - x) / e + .5, 0, 1)
    im = cream
    for c0, c1, col, k in ((4, 11.5, pink, 1.), (15.5, 17.8, pink, .85), (17.8, 24, blush, .5), (40, 45, pink, .95), (60, 68, pink, 1.), (72, 74, pink, .8), (74, 79, blush, .45)):
        m = (band(c0, c1) * k * (.82 + .18 * np.clip(streak * 1.6, 0, 1)))[..., None]; im = im * (1 - m) + col * m
    sv(im, 'wall_hall')
    # ばら色の木
    w = ld('m_darkwood'); l = norm(w, 3.0); l = .55 * l + .20 * loopnoise(s, 6, 60) + .25 * b.clip(0, 1)
    sv(ramp(l, ['#965058', '#af6167', '#c07376', '#cd8786', '#e2aba3']), 'hall_rosewood')
    # 額の中の地: ななめの筆あと
    p = Image.fromarray((np.tile(b.clip(0, 1), (2, 2)) * 255).astype(np.uint8)).resize((2048, 900)).rotate(33, Image.BICUBIC).crop((560, 100, 1460, 800)).resize((1024, 1024))
    p = np.asarray(p).astype(np.float32) / 255; sv(ramp(.8 * p + .2 * loopnoise(s, 5, 5), ['#a9566f', '#bd687c', '#ca7a88', '#d38b92', '#dfa3a4']), 'hall_rosepaint')
    # 金の額: 縦 = くぼみ(暗) → 稜線(明)、横 = 筆のむら
    k = np.linspace(1, 0, s)[:, None] + (loopnoise(s, 14, 40) - .5) * .15 + (loopnoise(s, 60, 90) - .5) * .10
    sv(ramp(k, ['#6e3f1c', '#96601f', '#c28a2c', '#dda93c', '#f0c659', '#fbe08c', '#fff2bd']), 'hall_goldramp')
    # 皿の絵つけ: 縁の浮き彫りと見込みの段に、うすい藤色のかげ
    y2, x2 = (np.mgrid[0:s, 0:s] + .5) / s * 2 - 1; r2 = np.hypot(x2, y2); an = np.arctan2(y2, x2); lit = (x2 * -.6 + y2 * -.8) / np.maximum(r2, 1e-3)      # lit: 左上が +
    g1 = lambda c, w: np.exp(-((r2 - c) / w) ** 2); rk = r2 / .95
    fl = np.cos(an * 14); e = np.clip((rk - .70) / .28, 0, 1)
    t = .74 + .10 * b.clip(0, 1) + .05 * loopnoise(s, 6, 6)
    t -= .30 * g1(.95 * .62, .020) * np.clip(.55 + .6 * lit, 0, 1); t += .16 * g1(.95 * .665, .014) * np.clip(.6 - .6 * lit, 0, 1); t -= .13 * g1(.95 * .70, .016) * np.clip(.5 - .7 * lit, 0, 1)
    t -= .17 * np.sin(math.pi * e) * np.clip(-fl, 0, 1) ** 1.5; t += .10 * np.sin(math.pi * e) * np.clip(fl, 0, 1) ** 2
    t -= .16 * np.exp(-((rk - (.80 + .035 * np.abs(np.cos(an * 7)))) / .010) ** 2); t += .10 * np.exp(-((rk - (.815 + .035 * np.abs(np.cos(an * 7)))) / .010) ** 2)      # 縁の内がわの波
    t -= .05 * np.clip(-lit, 0, 1) * (rk < .6) * rk
    t = .72 + (t - .77) * 1.7; sv(ramp(t, ['#8f7f9c', '#ab9bb2', '#c9b9c6', '#dfd0d2', '#ece0dc', '#f6ede6']), 'hall_china')
    # 緑の扉
    g = norm(ld('m_bluewood').transpose(1, 0, 2), 1.7); sv(ramp(.8 * g + .2 * loopnoise(s, 5, 40), ['#3f6a58', '#4f8069', '#64957b', '#7da98a', '#a9c295']), 'hall_greenwood')
    # 窓の景色（左右2枚で180度）と、入口のガラスのむこうの夕ぐれ
    if src:
        v = Image.open(src + '/view_hall.png').convert('RGB').transpose(Image.FLIP_LEFT_RIGHT).crop((0, 0, 1420, 887)).resize((2048, 1024), Image.LANCZOS)
        v.crop((0, 0, 1024, 1024)).save(f'{TEX}/bg_hall_l.jpg', quality=90); v.crop((1024, 0, 2048, 1024)).save(f'{TEX}/bg_hall_r.jpg', quality=90)
        d = Image.open(src + '/view_dusk.png').convert('RGB'); d.thumbnail((1024, 1024)); d.save(f'{TEX}/bg_dusk.jpg', quality=88)
    # ガラス: ほとんど透明。ななめの映りこみだけ
    n = loopnoise(512, 3, 3); y2, x2 = np.mgrid[0:512, 0:512] / 512.; d = (x2 + y2 * .5) % 1.
    g = .55 * np.exp(-((d - .30) / .05) ** 2) + .35 * np.exp(-((d - .43) / .02) ** 2); a = .17 + .05 * n + .02 * g
    Image.fromarray(np.dstack([c0 + (c1 - c0) * g for c0, c1 in ((34, 226), (54, 244), (62, 234))] + [a * 255]).clip(0, 255).astype(np.uint8), 'RGBA').save(TEX + '/glass_hall.png')
    # 裾にしゅうの入ったレース。1枚 = 横 .36m（波3つ） × 丈いっぱい
    S = 2048; al = Image.new('L', (S, S), 0); D = ImageDraw.Draw(al); n = 3; pw = S / n; hem = int(S * .70); edge = S * .925
    pts = [(-9, 20)]
    base = np.zeros((S, S), np.float32)
    X = np.arange(S); sc = edge + S * .062 * np.abs(np.sin(X / pw * math.pi)) ** .55
    Y = np.arange(S)[:, None]; inside = (Y < sc[None]) & (Y > S * .012)
    big = lambda ky, kx: np.asarray(Image.fromarray((loopnoise(1024, ky, kx) * 255).astype(np.uint8)).resize((S, S), Image.BICUBIC)).astype(np.float32) / 255
    fold = big(2, 40); weave = big(256, 256)
    base[:] = .52 + .30 * fold + .10 * weave
    hm = np.clip((Y - hem) / 30., 0, 1); base = base * (1 - hm) + (.84 + .08 * weave) * hm
    hd = (Y < S * .05); base = np.where(hd, .95, base)
    hol = Image.new('L', (S, S), 0); H = ImageDraw.Draw(hol); rim = Image.new('L', (S, S), 0); R = ImageDraw.Draw(rim)
    def petal(cx, cy, ang, r0, r1, wd):
        P = []
        for k in range(24):
            t = k / 24 * 2 * math.pi; u = r0 + (r1 - r0) * (.5 - .5 * math.cos(t)); q = wd * math.sin(t) * (.55 + .45 * (u - r0) / (r1 - r0)); P.append((cx + u * math.cos(ang) - q * math.sin(ang), cy + u * math.sin(ang) + q * math.cos(ang)))
        for off in (-S, 0, S):
            Q = [(x + off, y) for x, y in P]; H.polygon(Q, fill=255); R.line(Q + Q[:2], fill=255, width=13, joint='curve')
    for i in range(n):
        cx = (i + .5) * pw; cy = S * .865
        for k in range(5): petal(cx, cy, -math.pi / 2 + k * 2 * math.pi / 5, 34, 118, 34)
        for sg in (-1, 1):
            petal(cx + sg * 178, cy + 6, -math.pi / 2 + sg * .55, -46, 46, 24); petal(cx + sg * 232, cy - 78, -math.pi / 2 - sg * .5, -46, 46, 24)
            petal(cx + sg * 150, cy - 158, sg * .35 + (math.pi if sg < 0 else 0), -40, 40, 20)
        for k in range(4): petal(cx - pw / 2 + (k + .5) * pw / 4, hem + 62, 0, -17, 17, 17)
        petal(cx, cy + 172 if cy + 172 < S * .955 else cy + 150, 0, -15, 15, 15)
    h = np.asarray(hol).astype(np.float32) / 255; r = np.asarray(rim).astype(np.float32) / 255
    a = base * (1 - .93 * h); a = np.maximum(a, r * .98)
    cord = np.abs(Y - (sc[None] - 16)) < 15; line = (np.abs(Y - hem) < 9) | (np.abs(Y - hem - 118) < 6)
    a = np.where(cord | line, .99, a); a = np.where(inside, a, 0.)
    tone = 1 - .14 * (1 - fold) - .05 * weave - .12 * np.where(cord | line, 0, hm) * .5
    rgb = np.dstack([255 * tone, 248 * tone, 246 * (tone * .8 + .2)])
    im = Image.fromarray(np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA').resize((1024, 1024), Image.LANCZOS); im.save(TEX + '/lace_hall.png')
    print('tex ok')


if '--tex' in sys.argv:
    make_tex(sys.argv[sys.argv.index('--tex') + 1])
    if '--look' not in sys.argv and '--bake' not in sys.argv: sys.exit()

random.seed(3)
L, H = 6.0, 3.4
X0, X1 = -1.30, 1.30
PTS = [(X0, 0), (X1, 0), (X1, L), (X0, L)]
reset()
wp = mat('wall', 'wall_hall', size=.96, rough=.9)
rw = mat('rose', 'hall_rosewood', size=.8, rough=.5)
pl = mat('plaster', 'm_plaster', size=1.7, rough=.95)
br = mat('brass', 'm_gold', size=.35, rough=.3)
gd = mat('gold', 'm_gold', size=.45, rough=.34)
blue = mat('blue', 'm_bluewood', size=.9, rough=.5)
green = mat('green', 'fd_greenwood' if os.path.exists(TEX + '/fd_greenwood.jpg') else 'hall_greenwood', size=.9, rough=.5)     # 野原の玄関と同じ板
gr = mat('goldpaint', 'hall_goldramp', size=.5, rough=.36)
fl = mat('floor', 'floor_check', size=.72, rough=.2)
rp = mat('rosepaint', 'hall_rosepaint', size=1.05, rough=.85)
china = mat('china', 'hall_china', size=.60, rough=.28)            # 皿。まん中が UV の中心（dish の中で直す）
silver = mat('silver', color='#d8d2df', rough=.26); INFO['silver']['metal'] = .35       # 焼くときは金属にしない（黒くなるため）
tape = mat('tape', color='#f6ede8', rough=.95, two_sided=True)      # 棒にかける布の輪
lace = mat('lace_hall', alpha='lace_hall', rough=.95)
glass = mat('glass_door', alpha='glass_hall', size=.9, rough=.06)
shade = mat('shade', color='#ffe8bd', rough=.35, emit='#ffce86', emit_strength=.50, two_sided=True)
shpink = mat('shadepink', color='#ee9aa4', rough=.4, emit='#ff8f9c', emit_strength=.16, two_sided=True)
bulb = mat('bulb', color='#fff4dc', emit='#fff0cf', emit_strength=1.4)
plate_a = img_mat('plate_push', 'p_push.jpg', .3)

wB, wR, wF, wL = room_poly(PTS, H)
S = []
DW, DH = .95, 2.15; fx = -X0                        # 正面の扉 x=0
EW, EH = 1.80, 2.40                                 # 入口のガラス扉
wF.hole(fx - DW / 2, fx + DW / 2, 0, DH)
bx = X1; wB.hole(bx - EW / 2, bx + EW / 2, 0, EH)
WZ = .95; WT = 2.72; WIN = [(1.75, 3.05), (4.15, 5.45)]   # 窓（左の壁。左の壁は手前から奥へ = y がそのまま横の位置）
for a, b in WIN: wL.hole(a, b, WZ, WT)


def planks(name, w, h=.95, pw=.19):
    """縦板の腰板: 幅木・板・笠木（窓台とひと続き）"""
    out = []; spans = []; x = 0.
    for o in sorted(o for o in w.open if o[2] < .1):
        spans.append((x, o[0] - .127)); x = o[1] + .127        # 扉の額縁の外側で止める
    spans.append((x, w.L)); fit = name[-1] in 'BF'          # 正面とうしろの板は、左右の壁の板に突きあてる
    for si, (a, b) in enumerate(spans):
        if b - a < .03: continue
        def B(s, p, q, y0, y1, *c, g='x', bv=.004, seg=2):
            if fit and p < .001: p = y1 - .001
            if fit and q > w.L - .001: q = w.L - y1 + .001
            out.append(box(f'{name}{si}{s}', p, q, y0, y1, *c, rw, bv, w.M, g, seg))
        B('base', a, b, 0, .040, -.012, .125, bv=.006); B('base2', a, b, 0, .028, .125, .152, bv=.010)
        n = max(1, round((b - a) / pw)); q = (b - a) / n
        for i in range(n): B(f'p{i}', a + i * q, a + (i + 1) * q, 0, .016 + .0015 * (i % 3), .14, h - .10, g='z', bv=.0065, seg=1)
        B('rail', a, b, 0, .030, h - .115, h - .045, bv=.006); B('cove', a, b, 0, .046, h - .052, h - .030, bv=.010); B('cap', a, b, -.012, .075, h - .034, h, bv=.010)
    return out


for n, w in zip('BRFL', (wB, wR, wF, wL)):
    S.append(w.skin('wall' + n, wp)); S += planks('ws' + n, w)
S += [slab('floor', PTS, 0, fl), slab('ceil', PTS, H, pl, up=False), crown_poly('crown', PTS, H, rw, .17)]
S.append(box('sillF', -DW / 2 - .02, DW / 2 + .02, L - .005, L + .17, -.01, .006, rw, .003, grain='x'))
S.append(box('sillB', -EW / 2 - .02, EW / 2 + .02, -.17, .012, -.01, .008, rw, .003, grain='x'))
S += door_trim('tF', wF, fx - DW / 2, fx + DW / 2, DH, blue, w=.125) + door_trim('tB', wB, bx - EW / 2, bx + EW / 2, EH, rw, w=.13)

for w, c, dw_, dh_, m in ((wF, fx, DW, DH, blue), (wB, bx, EW, EH, rw)):            # 額縁と戸あたりの細いすきまをふさぐ
    for s_ in (-1, 1): S.append(box('jp', *sorted((c + s_ * (dw_ / 2 + .012), c + s_ * (dw_ / 2 - .0012))), -.034, .026, 0, dh_, m, 0, w.M, 'z'))
    S.append(box('jpt', c - dw_ / 2, c + dw_ / 2, -.034, .030, dh_ - .0012, dh_ + .012, m, 0, w.M, 'x'))


# ---------- 青い扉と貼り紙（鏡の部屋の door_prev と同じ組み方） ----------
def plate(M_, y_, t, x, m, face):
    return card('pl', .09, .06, m, M_ @ Matrix.Translation((x, y_ + face * (t / 2 + .003), 1.19)) @ (I4 if face > 0 else Matrix.Rotation(math.pi, 4, 'Z')))


door_next = panel_door('door_next', wF, fx - DW / 2, fx + DW / 2, DH, blue, br, extra=[lambda M_, y_, t: plate(M_, y_, t, fx + DW / 2 - .055, plate_a, 1)])
note = join('hall_note', pinned('hall_note', wF.M, fx, 1.56, .50, .417, img_mat('note', 'n_blue_front.jpg', .9), br, y=-.030))


# ---------- 入口のガラスの両開き ----------
def loop_mould(name, prof, x0, x1, z0, z1, m, M):
    """四角く回る縁。prof: (内側へ, 手前へ)"""
    v = []; f = []; n = len(prof)
    for sx, sz in ((0, 0), (1, 0), (1, 1), (0, 1)):
        v += [((x1 - d) if sx else (x0 + d), y, (z1 - d) if sz else (z0 + d)) for d, y in prof]
    for i in range(4):
        for j in range(n - 1): f.append((i * n + j, ((i + 1) % 4) * n + j, ((i + 1) % 4) * n + j + 1, i * n + j + 1))
    o = _mesh(name, v, f, m, M); o.data.set_sharp_from_angle(angle=math.radians(40)); return o


def curl(ln, k0, ka, kb, n=26, p=4):
    """曲がり方を足していって描く唐草の線。真ん中が原点で +X 向き。ka,kb = 端の巻き"""
    m = n // 2; out = {m: (0., 0.)}
    for dr in (1, -1):
        x = z = th = 0.
        for i in range(1, m + 1):
            t = i / m; k = k0 + (kb if dr > 0 else ka) * t ** p; th += dr * k * ln / n; x += dr * math.cos(th) * ln / n; z += dr * math.sin(th) * ln / n; out[m + dr * i] = (x, z)
    return [out[i] for i in range(2 * m + 1)]


def place(P, x, z, ang=0., sx=1, sc=1.):
    c, s = math.cos(ang), math.sin(ang); return [(x + sx * sc * (a * c - b * s), z + sc * (a * s + b * c)) for a, b in P]


def loft(name, secs, m, M, n=10, sup=1.):
    """secs: (x, y, z, 半幅, 半厚)。z に沿う楕円断面の棒"""
    v = []; f = []
    for x, y, z, a, b in secs:
        for k in range(n):
            t = 2 * math.pi * k / n; c, s = math.cos(t), math.sin(t); v.append((x + a * math.copysign(abs(c) ** sup, c), y + b * math.copysign(abs(s) ** sup, s), z))
    for i in range(len(secs) - 1):
        for k in range(n): q = (k + 1) % n; f.append((i * n + k, i * n + q, i * n + n + q, i * n + n + k))
    f += [tuple(range(n))[::-1], tuple(range((len(secs) - 1) * n, len(secs) * n))]
    return _mesh(name, v, f, m, M)


def lobe(m, M, ln, w, h, bow=0.):
    """貝がらのひと房。先が丸く太い"""
    return loft('lobe', [(0, bow * math.sin(t * 3), ln * t, w * a, h * b) for t, a, b in ((0, .30, .3), (.25, .48, .6), (.5, .72, .85), (.72, .95, 1.), (.88, .92, .95), (.96, .62, .7), (1, .12, .2))], m, M, 8)


def tear(m, M, ln, w, h, y=0., both=False):
    """しずく形のふくらみ。+Z へ伸びる"""
    r = [(0, y, ln * t, max(.0006, w * math.sin(math.pi * t ** .62) ** .9), max(.0006, h * math.sin(math.pi * t ** .7) ** .8)) for t in (0, .08, .22, .4, .6, .78, .92, 1)]
    return loft('tear', r, m, M, 8)


def glass_leaf(name, s):
    """s=-1 左(x<0), +1 右。蝶番の線が原点。すべて LX: 蝶番 0 → 召し合わせ .897"""
    M = Matrix.Diagonal((-s, 1, 1, 1)); r = []; W, T, top = .8985, .025, 2.392
    B = lambda n, *c, g='z', bv=.004: r.append(box(name + n, *c, green, bv, M, g))
    gx0, gx1, gz0, gz1 = .118, .772, .745, 2.225       # 野原の玄関（room_field.py leaf_door）と同じ割りつけ
    B('a', .004, gx0, -T, T, .008, top); B('b', gx1, W, -T, T, .008, top)
    B('t', gx0, gx1, -T, T, gz1, top, g='x'); B('m', gx0, gx1, -T, T, .605, gz0, g='x'); B('k', gx0, gx1, -T, T, .008, .20, g='x')
    B('p', gx0, gx1, -.010, .010, .19, .62, g='x', bv=0)
    for sd in (1, -1):
        F = M @ Matrix.Diagonal((1, sd, 1, 1))
        prof = [(-.020, .024), (-.016, .034), (-.004, .036), (.002, .030), (.008, .031), (.016, .022), (.020, .004)]
        r.append(loop_mould('gm', prof, gx0, gx1, gz0, gz1, gd, F)); r.append(loop_mould('gm', prof[:-1] + [(.020, .008)], gx0, gx1, .20, .605, gd, F))
        r.append(box('pn', gx0 + .055, gx1 - .055, .008, .017, .250, .555, green, .009, F, 'x'))
        # 長い真鍮の取っ手
        hx = .834; zc = 1.12
        ol = [(-.021, -.20), (.021, -.20), (.026, -.165), (.017, -.13), (.017, .13), (.026, .165), (.021, .20), (.012, .222), (0, .23), (-.012, .222), (-.021, .20), (-.026, .165), (-.017, .13), (-.017, -.13), (-.026, -.165)]
        ol = [p for p in ol if p != (0, .23)] + []
        r.append(extrude('hp', [(x, z) for x, z in ol[:7]] + [(.012, .222), (0, .232), (-.012, .222)] + ol[8:] + [(-.021, -.20)][:0] + [], .008, br, F @ Matrix.Translation((hx, T + .003, zc)), .002, 1))
        G = F @ Matrix.Translation((hx, T + .052, zc))
        r.append(lathe('hg', [(.0001, -.165), (.010, -.162), (.013, -.150), (.008, -.140), (.015, -.130), (.018, -.118), (.013, -.106), (.009, -.098), (.013, -.080), (.0175, -.035), (.0185, .005), (.016, .050), (.011, .085), (.009, .098), (.013, .106), (.018, .118), (.015, .130), (.008, .140), (.013, .150), (.010, .162), (.0001, .165)], br, G, 14))
        for dz in (-.118, .118): r.append(tube('hs', [(hx, T, zc + dz), (hx, T + .052, zc + dz)], .009, br, F))
        for dz in (-.205, .205): r.append(lathe('hd', [(.0001, .007), (.006, .005), (.008, 0)], br, F @ Matrix.Translation((hx, T + .007, zc + dz)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 8))
    for hz in (.25, 1.2, 2.12): r.append(tube('hg', [(0, T + .004, hz - .06), (0, T + .004, hz + .06)], .009, br, M))
    # ガラスと、両面から見える金の唐草
    r.append(_mesh('gl', [(gx0, 0, gz0), (gx1, 0, gz0), (gx1, 0, gz1), (gx0, 0, gz1)], [(0, 1, 2, 3)], glass, M))
    # 唐草は絵（sc02）の左の扉から写した線。野原の玄関と同じ数字を使い、すりかわっても形が変わらないようにする
    PXX = lambda p: (gx0 + (p[0] - 288) / 418 * (gx1 - gx0), gz1 - (p[1] - 25) / 743 * 1.48)
    def vine(pts, rr=.0062, sub=2):
        P = [Vector((*PXX(p), 0)) for p in pts]; q = []; n = len(P)
        for i in range(n - 1):
            a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(n - 1, i + 2)]
            for k in range(sub): w = k / sub; q.append(.5 * ((2 * b) + (c - a) * w + (2 * a - 5 * b + 4 * c - d) * w * w + (3 * b - a - 3 * c + d) * w ** 3))
        q.append(P[-1]); m = len(q); r.append(tube('scr', [(p.x, 0, p.y) for p in q], rr, gd, M @ Matrix.Diagonal((1, .62, 1, 1)), 4, radii=[.45 + .75 * math.sin(math.pi * min(1, i / (m - 1))) ** .5 if 0 < i < m - 1 else .45 for i in range(m)]))
    vine([(402, 196), (394, 208), (378, 206), (372, 192), (382, 178), (402, 182), (410, 200), (396, 216), (366, 214), (345, 196), (346, 170), (372, 151), (410, 148), (452, 158), (500, 176), (552, 198), (602, 209), (640, 198), (655, 174), (640, 154), (616, 154), (606, 172), (618, 188), (632, 180)])
    vine([(462, 186), (452, 180), (440, 188), (444, 206), (466, 211), (500, 196), (536, 172), (554, 150), (544, 138), (520, 139), (498, 152), (500, 168), (528, 186), (560, 202)], .0052)
    vine([(326, 256), (334, 246), (328, 236), (314, 240), (312, 254), (330, 264), (346, 262), (353, 280), (344, 316), (322, 366), (307, 420), (308, 476), (324, 524), (341, 556), (338, 580), (320, 586), (308, 574), (314, 562), (326, 566)])
    vine([(332, 584), (312, 612), (300, 650), (306, 686), (326, 710), (360, 719), (404, 712), (452, 698), (500, 684), (540, 672), (590, 668), (640, 676), (674, 694), (668, 712), (630, 718), (580, 712), (534, 696), (510, 676), (490, 656), (500, 648), (520, 654), (524, 672), (508, 690), (470, 692), (420, 676), (380, 672), (352, 684), (356, 700), (372, 694)])
    vine([(346, 652), (338, 662), (326, 656), (328, 640), (344, 638), (352, 654), (340, 676), (322, 690)], .005)
    for f_ in (lambda p: p, lambda p: (994 - p[0], p[1])):           # 上のすみの飾り
        vine([f_(p) for p in ((392, 40), (376, 36), (368, 46), (350, 48), (330, 40), (312, 42), (302, 56), (306, 72), (318, 70), (316, 60))], .0052)
        vine([f_(p) for p in ((302, 58), (304, 82), (312, 92), (306, 108), (300, 134))], .0046)
    def petal(px, pz, a, ln, w):
        c, q0 = PXX((px, pz)); r.append(lobe(gd, M @ Matrix.Translation((c, 0, q0)) @ Matrix.Rotation(math.radians(90 - a), 4, 'Y'), ln, w, .006))
    for a, l in ((90, .098), (62, .090), (118, .090), (32, .076), (148, .076)): petal(497, 104, a, l, .0135)
    for a, l in ((-90, .080), (-62, .066), (-118, .066)): petal(497, 706, a, l, .011)
    o = join(name, r, (0, 0, 0)); o.location = (s * .90, -.06, 0); return o


door_prev = [glass_leaf('door_prev_L', -1), glass_leaf('door_prev_R', 1)]
# 中から読む金文字。中から見ると左右が入れかわるので、文のはじめ（絵 _L）は x>0 の扉に貼る。部品名の L/R は、ついている扉に合わせる
backs = []
for k, pn, x in (('L', 'R', .45), ('R', 'L', -.45)):
    o = card('hall_backtext_' + pn, .64, .46, img_mat('decal_glass_back_' + k, f'd_glass_back_{k}.png', .4, alpha=True, emit=1.7), Matrix.Translation((0, .008, 1.475))); o.location = (x, -.06, 0); backs.append(o)
outside = card('hall_outside', 7.46, 5.6, img_mat('dusk', 'bg_dusk.jpg', 1, emit=.55), Matrix.Translation((0, -1.9, 1.25)))

# ---------- 窓・真鍮の棒・裾レース ----------
curtains = []
for i, (a, b) in enumerate(WIN):
    n = f'win{i}'; S += window(n, wL, a, b, WZ, WT, rw, cols=3, rows=4, depth=.16, sill=False)
    B = lambda s, *c, g='z', bv=.006: S.append(box(n + s, *c, rw, bv, wL.M, g))
    B('bl', a - .125, a - .080, 0, .052, WZ, WT + .10); B('br', b + .080, b + .125, 0, .052, WZ, WT + .10)          # 太い額縁
    B('hd', a - .14, b + .14, 0, .062, WT + .06, WT + .15, g='x'); B('hc', a - .165, b + .165, 0, .095, WT + .15, WT + .185, g='x', bv=.012)
    B('st', a - .02, b + .02, -.155, .078, WZ - .012, WZ + .016, g='x', bv=.007)                                     # 窓台
    zr = 1.80; ry = .085
    S.append(tube('rod', [(a - .085, ry, zr), (b + .085, ry, zr)], .0125, br, wL.M, 12))
    for x, s in ((a - .085, -1), (b + .085, 1)):
        S.append(lathe('fin', [(.0001, .052), (.014, .049), (.025, .038), (.029, .024), (.025, .010), (.015, .003), (.018, -.004), (.018, -.012), (.012, -.016)], br, wL.M @ Matrix.Translation((x, ry, zr)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Y'), 18))
        S.append(tube('rb', [(x - s * .012, .04, zr), (x - s * .012, ry, zr)], .009, br, wL.M))
        S.append(lathe('rc', [(.0001, .010), (.018, .008), (.024, 0)], br, wL.M @ Matrix.Translation((x - s * .012, .052, zr)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 14))
    W = b - a; nl = 11; z0, z1 = 1.005, zr - .006; fo = nl

    def fn(u, v, a=a, W=W):
        t = 1 - v; ph = (u * fo - .5) * 2 * math.pi; amp = .010 + .024 * min(1, t * 2.2)
        x = a + .012 + (W - .024) * u + .010 * math.sin(ph * .5 + 1) * t; y = ry - .010 + amp * math.cos(ph) + .010 * t * math.sin(u * 9 + 2 * t) + .02 * t
        return (x, y, z0 + (z1 - z0) * v - .010 * (1 - math.cos(ph)) * .5 * (v > .97) + .010 * math.sin(u * 7 + i) * t)
    c = surface(f'c{i}', fn, 88, 14, lace, wL.M, uvsize=(5., .985)); parts = [c]
    for k in range(nl):                          # 棒にかけた布の輪
        x = a + .012 + (W - .024) * (k + .5) / nl + random.uniform(-.004, .004); w = .015
        parts.append(surface('lp', lambda u, v, x=x: (x + w * (v * 2 - 1) * (1 + .35 * math.cos(u * 2 * math.pi)), ry + .0175 * math.sin(u * 2 * math.pi) , zr - .004 + .021 * math.cos(u * 2 * math.pi)), 12, 1, tape, wL.M))
    curtains.append(join(f'hall_curtain_{i + 1}', parts))

# 景色: 窓ごとに半円の幕。どの向きから見ても同じ方角に同じ山が見える
bgm = [img_mat('backdrop', 'bg_hall_l.jpg', 1, emit=1.), img_mat('backdrop_r', 'bg_hall_r.jpg', 1, emit=1.)]
bgs = []
for a, b in WIN:
    c = (a + b) / 2; R = .97; zlo, zhi = 1.10, 3.50
    for h in (0, 1):                            # h=0: 手前(-y)側 = 絵の左半分（窓の外を向くと左が -y）
        bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); n = 14; Z = [(-1.6, .02), (zlo - .34, .145), (zlo, .002), (zhi, .998), (6.6, 1.)]; g = []
        for i in range(n + 1):
            u = i / n; th = -math.pi / 2 + (h + u) * math.pi / 2; g.append([bm.verts.new((X0 - .165 - .90 * math.cos(th), c + R * math.sin(th), z)) for z, _ in Z])
        for i in range(n):
            for j in range(4):
                f = bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
                for lp, (p, q) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): lp[uvl].uv = (.001 + .998 * p / n, Z[q][1])
        o = kit._obj('bd', bm, bgm[h], uv=None)
        if o.data.polygons[0].normal.x < 0: o.data.flip_normals()
        bgs.append(o)
bg = join('backdrop', bgs)


# ---------- 花びらのランプ ----------
def flower_lamp(x, y, zb):
    """zb: 笠の下の高さ。原点は天井の掛け具"""
    o = []; N = 10; dz = zb - H                  # dz: 笠の下端（負）
    top = dz + .235
    o.append(lathe('can', [(.0001, 0), (.062, 0), (.064, -.010), (.050, -.022), (.030, -.040), (.012, -.050), (.0001, -.050)], br, I4, 22))
    o.append(lathe('cap', [(.0001, top + .060), (.010, top + .058), (.016, top + .046), (.012, top + .038), (.030, top + .030), (.062, top + .022), (.070, top + .012), (.074, top + .002), (.070, top - .012), (.060, top - .016)], br, I4, 26))
    n = int((-top - .10) / .036); st = (-top - .108) / n
    for i in range(n + 1):
        zz = -.055 - i * st; P = [(.0095 * math.cos(a), 0, zz + .0235 * math.sin(a)) for a in [k * math.pi / 5 for k in range(10)]]
        o.append(tube('ch', [(0, p[0], p[2]) for p in P] if i % 2 else P, .0036, br, I4, 4, True))
    lob = lambda a, off: abs(math.cos(N / 2 * a + off)) ** .6
    def tier(r0, r1, z0, z1, sc, off, pw):
        def f(u, v):
            a = u * 2 * math.pi; t = v; k = lob(a, off); r = (r0 + (r1 - r0) * math.sin(t * math.pi / 2) ** pw) * (1 + .055 * k * t); z = z0 + (z1 - z0) * (1 - math.cos(t * math.pi / 2)) ** .92 - sc * k * t ** 3
            return (r * math.cos(a), r * math.sin(a), z)
        g = surface('sh', f, 100, 7, shade, I4)
        bm = bmesh.new(); bm.from_mesh(g.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(g.data); bm.free()
        if sum(p.normal.x * p.center.x + p.normal.y * p.center.y for p in g.data.polygons) < 0: g.data.flip_normals()
        for p in g.data.polygons: p.use_smooth = True
        o.append(g); o.append(tube('pipe', [f(i / 100, 1) for i in range(100)], .0062, shpink, I4, 4, True))
        for q in range(N): o.append(tube('rib', [tuple(c * (1.004 if j < 2 else 1) for j, c in enumerate(f((q + .5 - off / math.pi) / N, v / 7))) for v in range(0, 8)], .0032, shpink, I4, 4))
    tier(.150, .232, top - .080, dz + .036, .036, math.pi / 2, .9)
    tier(.062, .205, top, dz + .112, .034, 0, .85)
    o.append(lathe('bulb', [(.0001, dz + .012), (.022, dz + .017), (.036, dz + .036), (.040, dz + .058), (.034, dz + .085), (.018, dz + .115), (.015, dz + .15)], bulb, I4, 18))
    o.append(lathe('sock', [(.020, dz + .125), (.022, dz + .19), (.012, dz + .22)], br, I4, 14))
    r = join('hall_lamp', o); r.location = (x, y, H); return r


LX, LY, LZ = .05, 3.55, 2.36
lampo = flower_lamp(LX, LY, LZ)


# ---------- 金の大きな額と、皿・フォーク・ナイフの浮き彫り ----------
def rel(P, w, h, m, M, y=0., wf=None):
    """線 P(x,z) に沿った、まん中に溝のある盛り上がり（唐草の一本）"""
    sec = ((-1, 0), (-.72, .72), (-.32, 1.), (0, .74), (.32, 1.), (.72, .72), (1, 0)); v = []; f = []; n = len(P)
    for i, (x, z) in enumerate(P):
        a, b = P[max(0, i - 1)], P[min(n - 1, i + 1)]; d = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; nx, nz = -(b[1] - a[1]) / d, (b[0] - a[0]) / d; t = i / (n - 1)
        k = wf(t) if wf else .35 + .65 * math.sin(math.pi * t) ** .8
        for s, q in sec: v.append((x + nx * s * w * k, y + h * q * (.55 + .45 * k) - .004 * (q == 0), z + nz * s * w * k))
    for i in range(n - 1):
        for j in range(6): f.append((i * 7 + j, i * 7 + 7 + j, i * 7 + 8 + j, i * 7 + 1 + j))
    f += [tuple(range(7))[::-1], tuple(range((n - 1) * 7, n * 7))]
    return _mesh('rel', v, f, m, M)


def knob(m, M, x, z, r, y): return lathe('kn', [(.0001, r), (r * .6, r * .85), (r * .95, r * .45), (r, 0)], m, M @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 10)


def rococo(M, w, h):
    """w,h: 絵の大きさ"""
    prof = [(.004, .010), (.000, .030), (-.010, .034), (-.018, .026), (-.030, .030), (-.050, .052), (-.074, .074), (-.094, .080), (-.108, .072), (-.116, .058), (-.128, .054), (-.140, .036), (-.146, .014), (-.146, -.002)]
    o = [loop_mould('fr', prof, -w / 2, w / 2, -h / 2, h / 2, gr, M)]
    X, Z = w / 2 + .100, h / 2 + .100; Y = .066
    def cs(x, z, ang, ln, w_, k=(5, 26, 26), m=1, y=Y, hh=.030, n=20):          # C の巻き
        o.append(rel(place(curl(ln, *[q * .30 / ln for q in k], n, 3), x, z, ang, m), w_, hh, gr, M, y))
    def lf(x, z, ang, ln, w_, lift=.02, y=Y + .012): o.append(leaf(gr, M @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(-ang, 4, 'Y'), ln, w_, lift, .35))
    P2 = math.pi / 2
    for sx in (1, -1):
        for sz in (1, -1):
            K = M; q = lambda a: math.atan2(sz * math.sin(a), sx * math.cos(a)); x, z = sx * X, sz * Z          # 角
            def cq(ax, az, a, ln, w_, k):                                      # 角ごとに左右・上下を返す
                P = place(curl(ln, *[c * .30 / ln for c in k], 20, 3), ax, az, a); o.append(rel([(sx * u, sz * v) for u, v in P], w_, .032, gr, M, Y))
            cq(X - .150, Z + .038, 0, .34, .021, (-5, -26, -30)); cq(X + .038, Z - .150, P2, .34, .021, (5, 30, 26))    # 外へふくらむ C 二つ
            cq(X - .11, Z - .036, .12, .24, .016, (4, 26, 24)); cq(X - .036, Z - .11, P2 - .12, .24, .016, (-4, -24, -26))
            for a, l_, w_ in ((45, .125, .062), (12, .105, .050), (78, .105, .050), (-24, .080, .040), (114, .080, .040)): lf(x - sx * .035, z - sz * .035, q(math.radians(a)), l_, w_, .026)
            lf(x - sx * .06, z - sz * .02, q(math.radians(172)), .13, .042); lf(x - sx * .02, z - sz * .06, q(math.radians(-82)), .13, .042)
            o.append(knob(gr, M, x - sx * .03, z - sz * .03, .021, Y + .022))
    def crest(R, hw, sc, long):
        """辺のまん中の貝がら。R: 辺の座標（+Z が外）"""
        for k in range(-3, 4):
            o.append(lobe(gr, R @ Matrix.Translation((0, Y + .010, -.030 * sc)) @ Matrix.Rotation(k * .40, 4, 'Y'), (.142 - .010 * abs(k)) * sc, .0265 * sc, .019, .012))
        o.append(knob(gr, R, 0, -.030 * sc, .023 * sc, Y + .018))
        for m in (1, -1):
            for x, z, a, ln, w_, k in ((.135, .030, -.10, .30, .021, (-6, -34, -24)), (.088, -.034, .25, .20, .015, (5, 30, 30)), (hw, .034, 0, .30, .016, (-4, 20, -26)), (hw + .10, -.030, .1, .22, .013, (4, 26, -20)))[:4 if long else 3]:
                P = place(curl(ln * sc, *[c * .30 / (ln * sc) for c in k], 20, 3), x * sc, z * sc, a); o.append(rel([(m * u, v) for u, v in P], w_, .030, gr, R, Y))
            for x, z, a, ln, w_ in ((.05, -.02, -.25, .13, .045), (.24, .012, .15, .12, .040), (.27, -.012, -.45, .09, .034), (hw * sc + .15, .010, .1, .10, .034)):
                b = a if m > 0 else math.pi - a; o.append(leaf(gr, R @ Matrix.Translation((m * x * (sc if x < .2 else 1), Y + .010, z)) @ Matrix.Rotation(-b, 4, 'Y'), ln, w_, .020, .35))
    crest(M @ Matrix.Translation((0, 0, Z)), .37, 1.12, True); crest(M @ Matrix.Translation((0, 0, -Z)) @ Matrix.Rotation(math.pi, 4, 'Y'), .37, 1.0, True)
    crest(M @ Matrix.Translation((X, 0, 0)) @ Matrix.Rotation(P2, 4, 'Y'), .28, .80, False); crest(M @ Matrix.Translation((-X, 0, 0)) @ Matrix.Rotation(-P2, 4, 'Y'), .28, .80, False)
    return o


def paint_relief(objs, M):
    """くぼみは暗い金、稜線と上向きの面は明るい金。UV の縦で塗りわける（絵の筆づかいの代わり）"""
    Mi = M.inverted(); N3 = Mi.to_3x3()
    for o in objs:
        me = o.data; co = [Mi @ v.co for v in me.vertices]; y0 = min(c.y for c in co); y1 = max(c.y for c in co); base = o.name.startswith('fr'); l = me.uv_layers['UVMap'].data; r = random.random()
        for p in me.polygons:
            for li in p.loop_indices:
                vi = me.loops[li].vertex_index; c = co[vi]; n = N3 @ me.vertices[vi].normal; h = (c.y - y0) / max(1e-4, y1 - y0)
                if base: h = .10 + .62 * max(0, c.y / .080) ** 1.5
                else: h = .16 + .56 * h ** 1.2
                h += .20 * n.normalized().z + .04 * r; l[li].uv = ((c.x + c.z) / .5 + r, min(.985, max(.015, h)))


def dish(M, R=.285):
    """波形の縁の白い皿。+Y が表"""
    n = 96; N = 14; prof = [(0, .012), (.30, .012), (.555, .012), (.60, .015), (.635, .026), (.66, .034), (.69, .034), (.80, .040), (.90, .050), (.955, .056), (.985, .056), (1.0, .049), (.97, .038), (.60, .002)]
    v = []; f = []
    for i, (r, y) in enumerate(prof[1:]):
        for k in range(n):
            a = 2 * math.pi * k / n; e = max(0, (r - .66) / .34); lob_ = abs(math.cos(a * N / 2)) ** .7; q = r * R * (1 + .060 * e * (lob_ - .55)); em = .0060 * math.sin(math.pi * min(1, e * 1.05)) * math.cos(a * N) if i < 9 else 0
            v.append((q * math.cos(a), y + em, q * math.sin(a)))
    v.append((0, .012, 0)); c = len(v) - 1; m = len(prof) - 1
    f += [(c, k, (k + 1) % n) for k in range(n)]
    for i in range(m - 1):
        for k in range(n): q = (k + 1) % n; f.append((i * n + k, i * n + n + k, i * n + n + q, i * n + q))
    o = _mesh('dish', v, f, china, M); me = o.data; Mi = M.inverted(); l = me.uv_layers['UVMap'].data
    for p in me.polygons:
        for li in p.loop_indices: c_ = Mi @ me.vertices[me.loops[li].vertex_index].co; l[li].uv = (.5 + c_.x / (2 * R) * .95, .5 + c_.z / (2 * R) * .95)
    return [o]


def handle(M, x, z0, ln, m, k=1.):
    """根もとが細く、先へふくらむ柄（下が先）"""
    s = [(0, .0005, .0005), (.012, .012, .006), (.05, .0185, .0085), (.12, .0195, .009), (.20, .0165, .008), (.235, .0145, .0075), (.25, .0170, .0095), (.268, .0150, .0085), (.42, .0112, .007), (.70, .0080, .006), (.90, .0070, .0055), (.94, .0095, .007), (.97, .0080, .006), (1, .0065, .005)]
    o = [loft('hd', [(x, .021, z0 + t * ln, a * k, b * k) for t, a, b in s], m, M, 12)]
    for q in (.075, .13, .175): o.append(knob(m, M, x, z0 + q * ln, .0062 * k, .021 + .0072 * k))
    for sg in (1, -1): o.append(rel([(x + sg * .0115 * k * math.sin(math.pi * t) ** .6 * (1 - .25 * t), z0 + (.03 + .19 * t) * ln) for t in [i / 8 for i in range(9)]], .0028 * k, .0045, m, M, .026 * 1.0))
    return o


def fork(M, x, zc):
    o = handle(M, x, zc - .245, .275, silver)
    o.append(loft('fk', [(x, .021, zc + .028, .0066, .005), (x, .020, zc + .055, .010, .005), (x, .017, zc + .080, .0245, .005), (x, .015, zc + .100, .0300, .005), (x, .015, zc + .118, .0305, .0045), (x, .0155, zc + .126, .0300, .004)], silver, M, 12))
    for i in range(4): q = x + (i - 1.5) * .0172; o.append(loft('ti', [(q, .0155, zc + .118, .0050, .0042), (q, .017, zc + .16, .0044, .0036), (q, .021, zc + .21, .0036, .003), (q, .025, zc + .242, .0010, .0010)], silver, M, 8))
    return o


def knife(M, x, zc):
    o = handle(M, x, zc - .285, .250, silver, 1.12)
    s = [(-.036, .0085, 0), (-.026, .0150, 0), (-.015, .0150, 0), (-.008, .0095, 0), (.004, .0150, .002), (.03, .0185, .003), (.09, .0200, .003), (.17, .0205, .002), (.225, .0185, -.001), (.262, .0120, -.007), (.283, .0045, -.0135), (.288, .0008, -.017)]
    o.append(loft('bl', [(x + dx, .020, zc + z, a, .0065 if z < 0 else .0040) for z, a, dx in s], silver, M, 12)); return o


PY, PZ, PW, PH_ = 4.45, 1.90, 1.32, .90
PM = wR.M @ Matrix.Translation((L - PY, .004, PZ))
pic = [box('pg', -PW / 2 - .02, PW / 2 + .02, 0, .008, -PH_ / 2 - .02, PH_ / 2 + .02, rp, 0, PM)]
fr_ = rococo(PM, PW, PH_); bpy.context.view_layer.update(); paint_relief(fr_, PM)
pic += fr_ + dish(PM @ Matrix.Translation((0, .010, .0))) + fork(PM @ Matrix.Translation((-.455, 0, -.01)) @ Matrix.Diagonal((1.42, 1.25, 1.14, 1)), 0, 0) + knife(PM @ Matrix.Translation((.455, 0, .015)) @ Matrix.Diagonal((1.60, 1.35, 1.26, 1)), 0, 0)
picture = join('hall_picture', pic)
if picture.data.polygons and '--debug' in sys.argv: print('picture tris', sum(len(p.vertices) - 2 for p in picture.data.polygons))

# ---------- 光 ----------
sun = light_sun((.80, -.20, -.56), 7.0, (1, .85, .68), .8)
sky = [light_area((X0 - .20, (a + b) / 2, 1.85), (1, 0, -.10), 1.25, 1.7, 41, (.96, .92, .92)) for a, b in WIN]
porch = light_area((0, -1.5, 1.35), (0, 1, 0), 1.9, 2.4, 24, (1, .82, .78))          # 入口のガラスからの夕あかり
day_world = ((.55, .70, 1.), 0.)
black = mat('block', color='#0a0609', rough=1)
box('block', fx - .9, fx + .9, -.30, -.17, -.2, 2.6, black, 0, wF.M)
world(*day_world)
pt = light_point(LX, LY, LZ + .05, 17, (1, .82, .64), .06)
glow = light_point(LX, LY - .05, LZ - .16, .55, (1, .80, .58), .10)      # 笠だけにあてる弱い光（下ほど明るく）
def link(light, objs, keep):
    c = bpy.data.collections.new(light.name + '_rx')
    for o in objs: c.objects.link(o)
    light.light_linking.receiver_collection = c
    for co in c.collection_objects: co.light_linking.link_state = 'INCLUDE' if keep else 'EXCLUDE'
link(pt, [lampo], False); link(glow, [lampo], True)
fill_b = light_area((0, 3.1, 2.75), (0, -1, -.38), 1.7, .9, 23, (1, .88, .82))     # ふりむいた時の扉と壁
link(sun, curtains, False)
for q in sky: link(q, curtains, False)
veil = [light_area((X0 - .20, (a + b) / 2, 1.5), (1, 0, 0), 1.3, 1.1, 12, (.95, .92, .98)) for a, b in WIN]      # うしろから透ける布のあかり
for q in veil: link(q, curtains, True)
fill = light_area((0, 2.6, H - .22), (0, 0, -1), 1.7, 4.4, 26, (1, .88, .82))
lampo.visible_shadow = False
movable = [door_next, *door_prev, note, *curtains, lampo]
for o in (note, *backs, *door_prev, *curtains): o.visible_shadow = o.visible_diffuse = False
for o in (bg, outside): o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
bpy.context.view_layer.update()

META = {'mats': INFO, 'poly': PTS, 'len': L, 'eye': 1.57, 'entry': {'pos': [0, 1.25], 'yaw': 8, 'pitch': -3}, 'boxes': [], 'door': {'x': 0, 'y': L, 'w': DW, 'h': DH}, 'lampPos': [LX, LY, LZ + .08],
        'spots': {'door_next': [0, L, 1.05], 'note': [0, L - .03, 1.56], 'read_note_player': [.22, 4.35, 0], 'read_note_gent': [-.42, 4.75, 0], 'picture': [X1 - .06, PY, PZ], 'picture_player': [-.45, 3.55, 0], 'picture_gent': [.50, 3.75, 0],
                  'window_1': [X0, 2.40, 1.8], 'window_2': [X0, 4.80, 1.8], 'window_gent': [-.60, 2.75, 0], 'door_prev': [0, 0, 1.2], 'backtext_R': [.45, -.052, 1.475], 'backtext_L': [-.45, -.052, 1.475], 'read_back_player': [0, 2.0, 0], 'read_back_gent': [.62, 1.65, 0],
                  'handle_L': [-.066, .01, 1.12], 'handle_R': [.066, .01, 1.12], 'lamp': [LX, LY, LZ]}}
if __name__ == '__main__':
    out = sys.argv[1]
    poses = {'ref': ((-.02, .55, 1.62), (-.06, 6.0, 1.50), 62), 'entry': ((0, 1.25, 1.57), (.66, 5.95, 1.32), 75), 'turn': ((0, 2.0, 1.57), (0, 0, 1.62), 75), 'pic': ((-.55, 3.9, 1.6), (1.3, 4.5, 1.88), 50),
             'win': ((.7, 1.5, 1.6), (-1.3, 2.7, 1.5), 60), 'lamp': ((-.1, 2.3, 1.7), (.05, 3.55, 2.5), 40), 'leaf': ((.3, 1.2, 1.5), (.5, 0, 1.45), 62), 'door': ((0, 4.0, 1.5), (0, 6, 1.2), 62)}
    if '--look' in sys.argv:
        i = sys.argv.index('--look')
        for p in sys.argv[i + 1].split(','): render(f'{out}/look_{p}.png', *poses[p][:2], int(sys.argv[i + 2]), int(sys.argv[i + 3]), poses[p][2], 24)
    if '--meta' in sys.argv:
        r = json.load(open(out + '/room.json')); r.update(META); json.dump(r, open(out + '/room.json', 'w'))
    if '--tris' in sys.argv:
        for o in [join('hall_static', S), picture, *movable]: print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons))
    if '--bake' in sys.argv:
        t0 = time.time()
        st = join('hall_static', S)
        cull([st], eye_grid(-1.0, 1.0, .3, 5.7) + eye_grid(-.7, .7, .6, 5.4, hs=(1.2, 2.1)))
        cull([picture], eye_grid(-.8, .95, 2.6, 5.7, .45, (1.2, 1.6, 2.0)))
        q_ = '--trial' in sys.argv
        r = bake2([st, picture] + movable, out, [sun, porch] + sky + veil, [pt, glow, fill, fill_b], day_world, *((1024, 512, (8, 10)) if q_ else (2048, 1024, (44, 56))))
        r.update(id='hall', **META)
        export([st, picture, bg, outside, *backs] + movable, out + '/room.glb')
        json.dump(r, open(out + '/room.json', 'w'))
        print('total', round(time.time() - t0), 's', r)
