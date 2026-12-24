"""香水の部屋（sc08）。python3 room_perfume.py OUT [--look 名前 幅 高さ | --bake | --meta | --tex]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit, random
random.seed(8)


# ---------- この部屋だけの絵（塗りの絵を元に、板床・じゅうたん・瓶・壺を描く） ----------
def paint_textures(force=False):
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    P = lambda n: os.path.join(TEX, n)
    names = ['floor_honey.jpg', 'runner_rose.jpg', 'perf_amber.jpg', 'perf_gem.jpg', 'pot_lemon.jpg', 'lace_cafe.png', 'wall_lemon.jpg', 'm_rosewood.jpg', 'stone_cream.jpg']
    if not force and all(os.path.exists(P(n)) for n in names):
        return
    rng = np.random.default_rng(8)
    L_ = lambda n, s: np.asarray(Image.open(P(n)).convert('RGB').resize((s, s), Image.LANCZOS)).astype(np.float32)
    hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    sv = lambda a, n: Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(P(n), quality=93)

    def strokes(s, seed, k=1.):                       # 塗りの筆あと（しっくいの絵の明暗だけ使う）
        p = L_('m_plaster.jpg', s).mean(2); p = np.roll(p, seed * 97, 0)
        low = np.asarray(Image.fromarray(p.astype(np.uint8)).resize((8, 8), Image.BOX).resize((s, s), Image.BICUBIC)).astype(np.float32)
        p = p - low
        return (p / (p.std() + 1e-6) * k)[..., None]
    # 板の床: 8枚の板。木目は塗りの木の絵から1枚ずつ別の所を切り出す
    s = 1024; w = s // 8; src = L_('m_darkwood.jpg', s).mean(2); src = (src - src.mean()) / src.std(); im = np.zeros((s, s, 3), np.float32)
    tones = ['#b97a4c', '#c1814f', '#b27246', '#c68a58', '#b5764a', '#bd7f52', '#ae6f45', '#c28454']
    for i in range(8):
        g = np.roll(src, (int(rng.integers(s)), int(rng.integers(s))), (0, 1))[:, :w]
        cut = int((i * 397 + 120) % s); row = np.arange(s)
        a = hx(tones[i]); b = hx(tones[(i + 3) % 8]); far = ((row - cut) % s < s // 2)[:, None, None]
        base = np.where(far, a, b) * (1 + .085 * g[..., None])
        x = np.arange(w); e = np.minimum(x, w - 1 - x)[None, :, None]
        base *= np.clip(.90 + e / 60, .90, 1.0); base[:, :2] *= .50; base[:, -2:] *= .62
        for c in (cut, (cut + s // 2) % s):
            for o in (-1, 0, 1): base[(c + o) % s] *= .58
            for nx in (22, w - 23):
                for dy in (-14, 14):
                    yy, xx = np.ogrid[:s, :w]; base[(yy - (c + dy) % s) ** 2 + (xx - nx) ** 2 < 9] *= .5
        im[:, i * w:(i + 1) * w] = base
    sv(im, 'floor_honey.jpg')
    # じゅうたん: 上半分 = 端（角の花）、下半分 = まんなかの繰り返し
    q = 2; s = 1024 * q; W = Image.new('L', (s, s), 0); D = ImageDraw.Draw(W); cx = s / 2
    u = s / 1300.                                    # 1mm
    def line(d, t, **k):                             # 端から d mm の細い帯
        D.rectangle((d * u, d * u, (d + t) * u, s), fill=255); D.rectangle((s - (d + t) * u, d * u, s - d * u, s), fill=255); D.rectangle((d * u, d * u, s - d * u, (d + t) * u), fill=255)
    line(40, 17)
    def petal(x, y, a, ln, wd):
        n = 22; pts = []
        for sg in (1, -1):
            for i in range(n + 1):
                t = i / n if sg > 0 else 1 - i / n; r = wd * math.sin(math.pi * t ** .8) * sg
                pts.append((x + (ln * t * math.cos(a) - r * math.sin(a)) * u, y + (ln * t * math.sin(a) + r * math.cos(a)) * u))
        D.polygon(pts, fill=255)
    for sx in (-1, 1):
        x0, y0 = cx + sx * (650 - 128) * u, 128 * u
        for a, ln, wd in ((-2, 176, 20), (23, 112, 14), (67, 112, 14), (92, 176, 20), (45, 186, 21)):
            r = math.radians(a); r = r if sx < 0 else math.pi - r
            petal(x0 + 30 * u * math.cos(r), y0 + 30 * u * math.sin(r), r, ln, wd)
        for k in range(5):
            a = k * 2 * math.pi / 5 + .3; X, Y = x0 + 17 * u * math.cos(a), y0 + 17 * u * math.sin(a); D.ellipse((X - 13 * u, Y - 13 * u, X + 13 * u, Y + 13 * u), fill=255)
        D.ellipse((x0 - 6 * u, y0 - 6 * u, x0 + 6 * u, y0 + 6 * u), fill=90)
        for j in range(26):                          # 小さな点の列（65mm ごと。下半分は同じ間で続く）
            yy = (32.5 + j * 65) * u
            if yy < 370 * u or yy > s: continue
            X = cx + sx * (650 - 92) * u
            if j % 2: petal(X, yy - 14 * u, math.pi / 2, 28, 7)
            else: D.ellipse((X - 6 * u, yy - 6 * u, X + 6 * u, yy + 6 * u), fill=255)
    for i in range(20):
        X = (32.5 + i * 65) * u
        if 370 * u < X < s - 370 * u:
            if i % 2: petal(X - 14 * u, 92 * u, 0, 28, 7)
            else: D.ellipse((X - 6 * u, 86 * u, X + 6 * u, 98 * u), fill=255)
    m = np.asarray(W.resize((1024, 1024), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    st = strokes(1024, 1); wear = np.clip(.93 + .07 * strokes(1024, 3), .70, 1)
    c1 = hx('#c86a70') * (1 + .014 * st); weave = 1 + .022 * np.sin(np.arange(1024) * 2 * math.pi / 8)[:, None, None]
    e = np.minimum(np.arange(1024), 1023 - np.arange(1024))[None, :, None]; c1 = c1 * np.where(e < 30, .90, 1.)
    c2 = hx('#f3cd97') * (1 + .035 * st)
    h = 512; a = c1 * weave * (1 - m * wear) + c2 * m * wear
    b = 40; t = np.linspace(0, 1, b)[:, None, None]; a[-b:] = a[-b:] * (1 - t) + a[h - b:h] * t * 1. ; sv(a, 'runner_rose.jpg')
    # 瓶のガラス: たて縞のみぞは濃いこはく、ふくらみは明るい黄。下ほど明るい（中の香水が光る）
    s = 512; v = np.linspace(1, 0, s)[:, None]; x = np.arange(s)[None, :] / s; rib = np.abs(np.sin(x * math.pi * 4)) ** .75
    lum = .02 + .60 * rib + .42 * np.exp(-((v - .40) / .20) ** 2) * (.35 + .65 * rib); lum = lum - .20 * np.clip((v - .70) / .30, 0, 1) - .10 * np.clip((.16 - v) / .16, 0, 1)
    hi = np.clip(1.4 - np.abs((x * 4) % 1 - .33) / .06, 0, 1) * np.clip(1.5 - np.abs(v - .66) / .13, 0, 1)
    lum = np.clip(lum + .012 * strokes(s, 5)[..., 0], 0, 1.05)[..., None]
    ramp = [(0, '#874308'), (.25, '#b4680c'), (.52, '#dd951a'), (.78, '#fbc53c'), (1.05, '#fff2a0')]
    c = np.stack([np.interp(lum[..., 0], [r[0] for r in ramp], [hx(r[1])[k] for r in ramp]) for k in range(3)], -1)
    c = c * (1 - .75 * hi[..., None]) + hx('#fffbe0') * .75 * hi[..., None]; sv(c, 'perf_amber.jpg')
    # 栓: 切り子の面ごとに引く、ももいろの見本 4×4
    pal = ['#f7a8c4', '#ee7fa9', '#ffd3e0', '#e4669a', '#fbbdd1', '#f08fb2', '#ffe6ec', '#d95a8e', '#f59dbd', '#ffc9d9', '#e87aa6', '#fff2f4', '#f3a3c0', '#ea74a2', '#fcc4d6', '#f7b3ca']
    a = np.zeros((256, 256, 3), np.float32)
    for i, h_ in enumerate(pal):
        r, k = divmod(i, 4); g = np.linspace(-1, 1, 64)[:, None, None] * .07 + 1; a[r * 64:r * 64 + 64, k * 64:k * 64 + 64] = hx(h_) * g
    sv(a * (1 + .02 * strokes(256, 2)), 'perf_gem.jpg')
    # 壺: 生成りの磁器に、レモンひとつと葉。胴を一周（u=.5 が正面）
    q = 3; w_, h_ = 1024 * q, 384 * q; im = Image.new('RGB', (w_, h_), '#fbf0df'); D = ImageDraw.Draw(im)
    def lf(x, y, a, ln, wd, c, vein):
        for k, cc in ((1, c), (.55, vein)):
            pts = []
            for sg in (1, -1):
                for i in range(25):
                    t = i / 24 if sg > 0 else 1 - i / 24; r = (wd if k == 1 else wd * .06) * math.sin(math.pi * t ** .85) * sg
                    pts.append((x + ln * t * math.cos(a) - r * math.sin(a), y + ln * t * math.sin(a) + r * math.cos(a)))
            D.polygon(pts, fill=cc)
    for X in (w_ // 2, 0, w_):
        Y = h_ * .52
        for a, ln, wd, c in ((200, 104, 21, '#7f9a55'), (165, 90, 20, '#93ab62'), (228, 78, 18, '#6d8a4c'), (-20, 100, 20, '#86a058'), (14, 90, 19, '#99b068'), (-52, 76, 17, '#728f50')):
            lf(X, Y - 18 * q, math.radians(a), ln * q * .72, wd * q * .8, c, '#c9d59a')
        for r, c, dx, dy in ((40, '#d99a2c', 0, 0), (37, '#eeb840', -1, -1), (28, '#f8cf5c', -6, -7), (13, '#ffe48e', -12, -13)):
            D.ellipse((X + (dx - r) * q, Y + (dy - r * .92 + 12) * q, X + (dx + r) * q, Y + (dy + r * .92 + 12) * q), fill=c)
        D.ellipse((X + 26 * q, Y + 24 * q, X + 42 * q, Y + 36 * q), fill='#e3a535')
        for i in range(46):
            a, r = rng.random() * 6.28, 34 * rng.random() ** .5; x_, y_ = X + r * q * math.cos(a), Y + (12 + r * .9 * math.sin(a)) * q; D.ellipse((x_ - q, y_ - q, x_ + q, y_ + q), fill='#dfa036')
    a = np.asarray(im.resize((1024, 384), Image.LANCZOS)).astype(np.float32); st = np.asarray(Image.fromarray((np.clip(strokes(1024, 4)[..., 0], -3, 3) * 40 + 128).astype(np.uint8)).crop((0, 0, 1024, 384))).astype(np.float32)[..., None]
    sv(a * (1 + .018 * (st - 128) / 40), 'pot_lemon.jpg')

    # 壁紙: wall_4b から輪切りレモンと葉を切りぬき、承認済みの絵の間かくで散らす（1.2m 角でくり返す）
    src = L_('wall_4b.jpg', 1024); s = 1024; G = np.broadcast_to(hx('#f1c677'), (s, s, 3)) * (1 + .016 * strokes(s, 7))
    yy, xx = np.mgrid[:s, :s].astype(np.float32); lc, lr = (513, 446), 279
    d = np.hypot(xx - lc[0], yy - lc[1]); lum = src.mean(2)
    x0, y0 = lc[0] - 290, lc[1] - 290; cut = src[y0:y0 + 580, x0:x0 + 580]; al = np.clip((lr - d[y0:y0 + 580, x0:x0 + 580]) / 6, 0, 1)
    b_ = cut[..., 2]; t = np.clip((b_ - 70) / 125, 0, 1)[..., None]            # 青の量 = 白い筋・皮の内側。残りが果肉
    le = hx('#f3b233') * (1 - t) + hx('#fdeab2') * t; le = le * (1 + .55 * (cut.mean(2, keepdims=True) - cut.mean()) / 255); rr = d[y0:y0 + 580, x0:x0 + 580][..., None] / lr
    le = np.where(rr > .945, hx('#e8a02f') * (1 + .25 * (cut.mean(2, keepdims=True) - cut.mean()) / 255), le)
    lemon = Image.fromarray(np.dstack([np.clip(le, 0, 255), al * 255]).astype(np.uint8), 'RGBA')
    mk = Image.fromarray((np.clip((238 - src[..., 0]) / 14, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3))
    lv = hx('#849650') * (1 + 1.9 * (lum[..., None] - 155) / 255); LV = Image.fromarray(np.dstack([np.clip(lv, 0, 255), np.asarray(mk)]).astype(np.uint8), 'RGBA')
    sprigs = [LV.crop(b) for b in ((222, 660, 440, 856), (795, 250, 980, 492), (588, 690, 752, 825), (8, 186, 304, 436))]
    Wp = Image.fromarray(np.clip(G, 0, 255).astype(np.uint8)).convert('RGBA')
    def put(im, x, y, w, ang):
        k = w / im.width; q = im.resize((round(w), round(im.height * k)), Image.LANCZOS).rotate(ang, Image.BICUBIC, expand=True)
        for dx in (-s, 0, s):
            for dy in (-s, 0, s):
                X, Y = round(x - q.width / 2 + dx), round(y - q.height / 2 + dy)
                if X < s and Y < s and X + q.width > 0 and Y + q.height > 0:
                    lay = Image.new('RGBA', (s, s)); lay.paste(q, (X, Y)); Wp.alpha_composite(lay)
    LE = [(150, 160), (488, 78), (800, 230), (390, 370), (690, 520), (80, 560), (330, 730), (930, 800), (610, 880)]
    for i, (x, y) in enumerate(LE): put(lemon, x, y, 212 + 18 * (i % 3), i * 47)
    for i, (x, y) in enumerate(((320, 175), (640, 270), (965, 420), (190, 380), (500, 560), (880, 610), (140, 800), (405, 925), (770, 730), (985, 70), (700, 60), (760, 985), (300, 550))): put(sprigs[i % 3], x, y, (150, 118, 118)[i % 3], i * 67)
    lay = Image.new('RGBA', (s * 2, s * 2)); D = ImageDraw.Draw(lay)
    for i, (x, y) in enumerate(((290, 270), (640, 140), (930, 110), (560, 420), (30, 380), (205, 660), (480, 720), (830, 890), (60, 930), (265, 965), (860, 420), (690, 680))):
        for k in range(5): a = k * 2 * math.pi / 5 + i; X, Y = 2 * (x + 11 * math.cos(a)), 2 * (y + 11 * math.sin(a)); D.ellipse((X - 15, Y - 15, X + 15, Y + 15), fill=(255, 243, 214, 235))
        D.ellipse((2 * x - 9, 2 * y - 9, 2 * x + 9, 2 * y + 9), fill=(233, 160, 60, 255))
    Wp.alpha_composite(lay.resize((s, s), Image.LANCZOS)); sv(np.asarray(Wp.convert('RGB')).astype(np.float32) * (1 + .010 * strokes(s, 9)), 'wall_lemon.jpg')
    # 腰板・梁の木: m_darkwood の筆あとを残し、コントラストを下げて茶に寄せる
    a = L_('m_darkwood.jpg', 1024); mu = a.mean((0, 1)); sv(hx('#92503c') + (a - mu) * .62, 'm_rosewood.jpg')
    a = L_('m_ceiling.jpg', 1024); sv(hx('#efd8b4') * (1 + 1.5 * (a - a.mean((0, 1))).mean(2, keepdims=True) / 255), 'stone_cream.jpg')
    # 窓の半カーテン: 白い布に、花と葉の形の穴をあけたレース。すそは波形
    q = 3; s = 1024 * q; W = Image.new('L', (s, s), 232); D = ImageDraw.Draw(W); tl = 256 * q
    def dot(x, y, r, f=26): D.ellipse((x - r, y - r, x + r, y + r), fill=f)
    def hole(x, y, a, ln, wd, f=26):
        pts = []
        for sg in (1, -1):
            for i in range(17):
                t = i / 16 if sg > 0 else 1 - i / 16; r = wd * math.sin(math.pi * t ** .8) * sg; pts.append((x + ln * t * math.cos(a) - r * math.sin(a), y + ln * t * math.sin(a) + r * math.cos(a)))
        D.polygon(pts, fill=f)
    def flower(x, y, R):
        dot(x, y, R * 1.42, 252)
        for k in range(6): a = k * math.pi / 3 + .26; hole(x + R * .32 * math.cos(a), y + R * .32 * math.sin(a), a, R * .82, R * .25)
        dot(x, y, R * .20)
    for i in range(-1, 5):
        x = (i + .5) * tl
        D.polygon([(x - tl / 2, s)] + [(x - tl / 2 + tl * k / 24, s - (6 + 74 * (1 - math.sin(math.pi * k / 24) ** .7)) * q) for k in range(25)] + [(x + tl / 2, s)], fill=0)
        for k in range(1, 12): t = k / 12; dot(x - tl / 2 + tl * t, s - (30 + 74 * (1 - math.sin(math.pi * t) ** .7)) * q, 5.5 * q)
        flower(x, s - 150 * q, 50 * q)
        for sg in (-1, 1):
            for a, ln, wd in ((-35, 70, 15), (8, 62, 13), (-80, 58, 12)): b = math.radians(a); hole(x + sg * 80 * q * .78, s - (190 - a * .2) * q, b if sg > 0 else math.pi - b, ln * q * .62, wd * q * .72)
        flower(x + tl / 2, s - 300 * q, 32 * q)
        for k in range(4): dot(x, s - (262 + k * 26) * q, (8 - k) * q)
        for row, yy in enumerate((400, 490, 580, 670, 760, 850, 940)):
            X = x + (tl / 2 if row % 2 else 0)
            for k in range(5): a = k * 2 * math.pi / 5; dot(X + 12 * q * math.cos(a), s - yy * q + 12 * q * math.sin(a), 5.2 * q)
    for yy in (366, 372): D.line((0, s - yy * q, s, s - yy * q), fill=252, width=2 * q)
    a = np.asarray(W.resize((1024, 1024), Image.LANCZOS)).astype(np.float32); st = strokes(1024, 6)[..., 0]
    Image.fromarray(np.dstack([np.clip(255 + 3 * st, 0, 255), np.clip(247 + 4 * st, 0, 255), np.clip(236 + 4 * st, 0, 255), a]).astype(np.uint8), 'RGBA').save(P('lace_cafe.png'))


paint_textures('--tex' in sys.argv)
if '--tex' in sys.argv:
    sys.exit()

L, H = 5.2, 3.2
X0, X1 = -1.4, 1.4
PTS = [(X0, 0), (X1, 0), (X1, L), (X0, L)]
reset()
wp = mat('wall', 'wall_lemon', size=1.2, rough=.88)
dw = mat('dark', 'm_rosewood', size=.7, rough=.45)
dd = mat('doorwood', 'm_darkwood', size=.7, rough=.42)      # 扉だけは、次の塩の部屋の扉と同じ木
pl = mat('plaster', 'm_ceiling', size=1.9, rough=.95)
cw = mat('creamdoor', 'm_creamwood', size=.9, rough=.48)
br = mat('brass', 'm_gold', size=.35, rough=.3)
gold = mat('goldorn', 'm_gold', size=.16, rough=.24, metal=.35, emit='#ff9d20', emit_strength=.10)
fl = mat('floor', 'floor_honey', size=1.0, rough=.42)
stone = mat('stone', 'stone_cream', size=.9, rough=.8)
lace = mat('lace_cafe', alpha='lace_cafe', rough=.95)
INFO['lace_cafe'].update(emit='#ffcfa6', emitStrength=.16)      # 西日がすけて見える分
lmat = mat('lacemat', alpha='lace', rough=.95); INFO['lacemat'].pop('cloth', None)
china = mat('china', color='#fbf0df', rough=.22)
china_l = mat('china_lemon', 'pot_lemon', rough=.22)
green = mat('greenline', color='#7d9468', rough=.35)
creamf = mat('creamfill', color='#fff4dc', rough=.5)
amber = mat('amber', 'perf_amber', rough=.10, emit='#ffa31c', emit_strength=.28)
gem = mat('gem', 'perf_gem', rough=.07, emit='#ff6f9f', emit_strength=.10)
shade = mat('shade', color='#ffe9d6', rough=.35, emit='#ffc58c', emit_strength=.60, two_sided=True)
rim = mat('shaderim', color='#f3a9a6', rough=.35, emit='#ff9c8c', emit_strength=.16)
bulb = mat('bulb', color='#fff4dc', emit='#fff0cf', emit_strength=4)
rug = mat('runner', 'runner_rose', rough=.96)
plate_a = img_mat('plate_push', 'p_push.jpg', .3); plate_b = img_mat('plate_pull', 'p_pull.jpg', .3)
T = Matrix.Translation

wB, wR, wF, wL = room_poly(PTS, H)          # うしろ・右・正面・左
S = []
DW, DH = .95, 2.15
fx = 0 - X0; wF.hole(fx - DW / 2, fx + DW / 2, 0, DH)
bx = 0 - X0; wB.hole(bx - DW / 2, bx + DW / 2, 0, DH)
# どちらの長い壁も「室内から見て左端から」の距離で書く
wy = lambda y: L - y                        # 右の壁
ly = lambda y: y                            # 左の壁
if abs((wL.M @ Vector((0, 0, 0))).y) > .01: ly = lambda y: L - y
if abs((wR.M @ Vector((0, 0, 0))).y - L) > .01: wy = lambda y: y
Z0, Z1, WAIN = .95, 2.75, .95
WINS = [(1.1, 2.5), (2.8, 4.2)]
for a, b in WINS:
    u0, u1 = sorted((ly(a), ly(b))); wL.hole(u0, u1, Z0, Z1)
for n, w in zip('BRFL', (wB, wR, wF, wL)):
    S.append(w.skin('wall' + n, wp)); S += w.wainscot('ws' + n, dw, h=WAIN, panel=.52)
S.append(slab('floor', PTS, 0, fl)); S.append(slab('ceil', PTS, H, pl, up=False))
S.append(box('sillF', -DW / 2 - .02, DW / 2 + .02, L - .005, L + .17, -.01, .006, dw, .003, grain='x')); S.append(box('sillB', -DW / 2 - .02, DW / 2 + .02, -.17, .005, -.01, .006, dw, .003, grain='x'))
S += door_trim('tF', wF, fx - DW / 2, fx + DW / 2, DH, dw, w=.125) + door_trim('tB', wB, bx - DW / 2, bx + DW / 2, DH, dw, w=.125)

# 天井: まわりの太い桁と、たて2本・よこの梁
prof = [(0, 3.0), (.012, 3.0), (.02, 3.012), (.095, 3.012), (.105, 3.024), (.105, 3.10), (.125, 3.115), (.13, H)]
S.append(sweep('girt', prof, PTS, dw, closed=True))
for x in (-.55, .55):
    S.append(box('bmL', x - .06, x + .06, .1, L - .1, 3.06, H + .01, dw, .012, grain='y'))
for y in (.95, 2.05, 3.15, 4.2):
    S.append(box('bmT', X0 + .1, X1 - .1, y - .05, y + .05, 3.09, H + .01, dw, .010, grain='x'))


# ---------- 扉 ----------
def plate(M_, y_, t, x, m, face):
    return card('pl', .09, .06, m, M_ @ T((x, y_ + face * (t / 2 + .003), 1.19)) @ (I4 if face > 0 else Matrix.Rotation(math.pi, 4, 'Z')))


door_next = panel_door('door_next', wF, fx - DW / 2, fx + DW / 2, DH, dd, br, extra=[lambda M_, y_, t: plate(M_, y_, t, fx + DW / 2 - .055, plate_a, 1)])
note = join('perfume_note', pinned('perfume_note', wF.M, fx, 1.575, .43, .484, img_mat('note', 'n_perfume_front.jpg', .9), br, y=-.035))
back = Wall((X0, 0), (X1, 0), H)

def mould(M_, x0, x1, z0, z1, w, y0, h):
    """書き板のまわりの細い額縁（角は留め継ぎ。箱を重ねると角が黒く焼けるため）"""
    from ornate import _mesh
    pf = [(0, 0), (0, h - .005), (.002, h - .0015), (.006, h), (w - .006, h), (w - .002, h - .0015), (w, h - .005), (w, 0)]; v = []; f = []; n = len(pf)
    for sx, sz in ((x0, z0), (x1, z0), (x1, z1), (x0, z1)):
        ix, iz = (1 if sx == x0 else -1), (1 if sz == z0 else -1); v += [(sx + ix * d, y0 - e, sz + iz * d) for d, e in pf]
    for i in range(4):
        for j in range(n - 1): f.append((i * n + j, ((i + 1) % 4) * n + j, ((i + 1) % 4) * n + j + 1, i * n + j + 1))
    o = _mesh('mould', v, f, cw, M_); o.data.set_sharp_from_angle(angle=math.radians(40)); return o


def hide_inner(o):
    """外からぜったいに見えない面（板の合わせ目の中）を消す"""
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new(); bm.from_mesh(o.data); tree = BVHTree.FromBMesh(bm); c0 = Vector((.471, 0, 1.07)); kill = []
    eyes = [c0 + Vector((4 * math.cos(a) * math.cos(e), 4 * math.sin(a) * math.cos(e), 4 * math.sin(e))) for a in [k * math.pi / 12 + .06 for k in range(24)] for e in (-.35, 0, .5, 1.3)]
    for f in bm.faces:
        c = f.calc_center_median(); pts = [c] + [v.co.lerp(c, q) for v in f.verts for q in (.04, .5)]; n = f.normal
        if not any((e - p).dot(n) > 0 and tree.ray_cast(p + n * .0004, (e - p).normalized())[0] is None for p in pts for e in eyes): kill.append(f)
    print(o.name, 'inner', len(kill), '/', len(bm.faces)); bmesh.ops.delete(bm, geom=kill, context='FACES'); bm.to_mesh(o.data); bm.free()


_box = kit.box
kit.box = lambda n_, *a, **k: None if n_.startswith('door_prevbf') else _box(n_, *a, **k)
_yb = lambda y_, t: y_ - t / 2 - .0035
door_prev = panel_door('door_prev', back, bx - DW / 2, bx + DW / 2, DH, cw, br, back_plain=True, y=.06, hinge='l',
                       extra=[lambda M_, y_, t: mould(M_, bx - .39, bx + .39, 1.0, 2.05, .03, _yb(y_, t), .0115), lambda M_, y_, t: mould(M_, bx - DW / 2 + .104, bx + DW / 2 - .104, .2, .875, .025, _yb(y_, t), .0115)])
kit.box = _box
hide_inner(door_prev); hide_inner(door_next)
dec = [card('cream_back', .70, .90, img_mat('decal_cream_back', 'd_cream_back.png', .6, alpha=True), wB.M @ T((bx, -.06 + .0225 + .0095, 1.525)))]
dec.append(card('pull', .09, .06, plate_b, wB.M @ T((bx + DW / 2 - .06, -.06 + .0225 + .006, 1.2))))
dec = join('perfume_backtext', dec)


# ---------- 窓: 上に3つの小窓、下に2×2。間は太い柱 ----------
def window2(nm, wall, x0, x1):
    M = wall.M; r = []
    B = lambda s, *c, gr='x', bv=.006: r.append(box(nm + s, *c, dw, bv, M, gr))
    d = .16; w = .105
    B('tl', x0 - w, x0, 0, .04, WAIN, Z1 + .02, gr='z'); B('tr', x1, x1 + w, 0, .04, WAIN, Z1 + .02, gr='z')
    B('tt', x0 - w - .015, x1 + w + .015, 0, .05, Z1, Z1 + .12); B('tt2', x0 - w - .035, x1 + w + .035, 0, .075, Z1 + .12, Z1 + .15, bv=.01)
    for s, c, gr in (('jl', (x0 - .01, x0 + .014, -d, .002, Z0, Z1), 'z'), ('jr', (x1 - .014, x1 + .01, -d, .002, Z0, Z1), 'z'), ('jt', (x0, x1, -d, .002, Z1 - .014, Z1 + .01), 'x'), ('jb', (x0, x1, -d, .002, Z0 - .01, Z0 + .014), 'x')):
        B(s, *c, gr=gr, bv=0)
    B('sill', x0 - w - .03, x1 + w + .03, -.01, .125, Z0 - .012, Z0 + .026, bv=.012)
    B('sillb', x0 - w, x1 + w, 0, .075, Z0 - .05, Z0 - .010, bv=.012)
    f = .05; yy = (-d + .03, -d + .08); zt = 2.26
    B('trn', x0, x1, -d + .02, -.035, zt - .045, zt + .045, bv=.010)
    for za, zb, cols, rows in ((zt + .045, Z1, 3, 1), (Z0 + .014, zt - .045, 2, 2)):
        B('fl', x0 + .01, x0 + f, *yy, za, zb, gr='z'); B('fr', x1 - f, x1 - .01, *yy, za, zb, gr='z')
        B('ft', x0 + f, x1 - f, *yy, zb - f, zb); B('fb', x0 + f, x1 - f, *yy, za, za + f)
        for i in range(1, cols):
            c = x0 + (x1 - x0) * i / cols; k = .024 if cols == 2 else .014
            B('v', c - k, c + k, yy[0] + .006, yy[1] + (.006 if cols == 2 else -.006), za + f * .8, zb - f * .8, gr='z')
        for j in range(1, rows):
            c = za + (zb - za) * j / rows; B('h', x0 + f * .8, x1 - f * .8, yy[0] + .010, yy[1] - .008, c - .015, c + .015)
    return r


def cafe(name, wall, x0, x1, z0, z1, m, y=.075, folds=11, amp=.017):
    W = x1 - x0
    def fn(u, v):
        t = 1 - v; ph_ = u * folds * 2 * math.pi; a = amp * (.75 + .5 * t)
        yy = y + a * math.sin(ph_ + .6 * math.sin(4 * u)) + .3 * a * math.sin(2.3 * ph_ + t * 2)
        return (x0 + W * u + .006 * math.sin(ph_ * 1.3 + 3) * t, yy, z0 + (z1 - z0) * v)
    return surface(name, fn, 108, 14, m, wall.M, uvsize=(W * 1.30 / .62, 1))


def face(o, d):
    """光は面の表に焼かれるので、布の表を見る側へ向ける"""
    if sum(p.normal.dot(Vector(d)) * p.area for p in o.data.polygons) < 0: o.data.flip_normals()
    return o


curt = []
RZ = 1.60
for i, (a, b) in enumerate(WINS):
    u0, u1 = sorted((ly(a), ly(b)))
    S += window2(f'win{i}', wL, u0, u1)
    S += rod(f'rod{i}', wL, u0 + .035, u1 - .035, RZ, br, y=.075)
    for k in range(12):
        a_ = u0 + .07 + (u1 - u0 - .14) * k / 11
        S.append(tube('ring', [(a_, .075 + .019 * math.cos(q * math.pi / 5), RZ - .003 + .019 * math.sin(q * math.pi / 5)) for q in range(10)], .0028, br, wL.M, 4, True))
    curt.append(face(cafe(f'perf_curtain_{i + 1}', wL, u0 + .045, u1 - .045, 1.0, RZ - .008, lace), (1, 0, 0)))

# 景色: 窓の外をぐるりと囲む一枚絵（内側だけ見える）
BG = 'bg_perfume_b.jpg' if os.path.exists(TEX + '/bg_perfume_b.jpg') else 'bg_perfume.jpg'
bgm = img_mat('backdrop', BG, 1, emit=.92)
def arc(u, v):
    a = math.radians(88 - 176 * u)                  # u=0 が左（y の大きい側ではなく、室内から見て左 = 手前側）
    return (X0 - .06 - 3.0 * math.cos(a), 2.65 - 3.7 * math.sin(a), -1.6 + 6.7 * v)
bg = surface('backdrop', arc, 40, 12, bgm)
for q in bg.data.uv_layers['UVMap'].data: q.uv[1] = max(.004, (q.uv[1] * 6.7 - 1.6) / 5.1)       # 下は草の色のまま続ける

# ---------- 床のじゅうたん ----------
RW, RY0, RY1, RT = 1.30, 1.16, 5.08, .010
def runner():
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); half = RW / 2
    mid = RY1 - RY0 - 2 * half; n = round(mid / half); segs = [(RY1 - half, RY1, .5, 1.)] + [(RY0 + half + mid * k / n, RY0 + half + mid * (k + 1) / n, 0., .5) for k in range(n)] + [(RY0, RY0 + half, 1., .5)]
    nx = 12
    for a, b, va, vb in segs:
        m = 5
        for i in range(nx):
            for j in range(m):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; vs = []
                for p, r in q:
                    x = -half + RW * p / nx; y = a + (b - a) * r / m
                    vs.append(bm.verts.new((x, y, RT + .0016 * math.sin(x * 9 + y * 5) + .0012 * math.sin(y * 13))))
                f = bm.faces.new(vs)
                for lp, (p, r) in zip(f.loops, q): lp[uvl].uv = (p / nx, va + (vb - va) * r / m)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    edge = [e for e in bm.edges if len(e.link_faces) == 1]           # ふちの厚み
    r = bmesh.ops.extrude_edge_only(bm, edges=edge)
    for v in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]:
        v.co.x += .004 * (1 if v.co.x > half - .01 else -1 if v.co.x < -half + .01 else 0); v.co.z = .001
    for f in bm.faces:
        if abs(f.normal.z) < .5 or f.calc_area() < .003:
            for lp in f.loops: lp[uvl].uv = (.012, .3)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return kit._obj('runner', bm, rug, uv=None)
S.append(runner())


# ---------- 白い台（みぞのある柱） ----------
PX, PY, PH = 0., 3.3, 1.0
def pedestal():
    M = T((PX, PY, 0)); o = []; R = .152
    o.append(box('pb', -.205, .205, -.205, .205, .001, .085, stone, .012, M, seg=3))
    o.append(lathe('pb2', [(.0001, .084), (.192, .084), (.199, .092), (.203, .106), (.199, .120), (.190, .128), (.176, .131), (.172, .137), (.172, .146), (.181, .150), (.185, .160), (.181, .170), (.168, .175), (.158, .188), (.1535, .206)], stone, M, 56))
    z0, z1 = .206, .845; F = 18; na = F * 10
    zs = [z0, z0 + .022] + [z0 + .024 + .032 * (1 - math.cos(k * math.pi / 8)) for k in range(1, 5)] + [.36, .50, .64] + [z1 - .024 - .032 * (1 - math.cos(k * math.pi / 8)) for k in range(4, 0, -1)] + [z1 - .022, z1]
    hw = math.pi * R / F * .76                        # みぞの半分の幅
    def cut(a, z):
        d = ((a * F / (2 * math.pi)) % 1 - .5) * 2 * math.pi * R / F
        za, zb = z0 + .024 + hw, z1 - .024 - hw; e = max(za - z, z - zb, 0)
        q = 1 - (math.hypot(d, e) / hw) ** 2
        return .017 * math.sqrt(q) if q > 0 else 0
    bm = bmesh.new(); g = []
    for i in range(na):
        a = 2 * math.pi * i / na; row = []
        for z in zs:
            r = R - .006 * ((z - z0) / (z1 - z0)) - cut(a, z); row.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        g.append(row)
    for i in range(na):
        for j in range(len(zs) - 1): bm.faces.new((g[i][j], g[(i + 1) % na][j], g[(i + 1) % na][j + 1], g[i][j + 1]))
    sh = kit._obj('shaft', bm, stone, M); sh.data.set_sharp_from_angle(angle=math.radians(42)); o.append(sh)
    o.append(lathe('pt', [(.146, .845), (.150, .852), (.160, .855), (.163, .862), (.160, .869), (.151, .873), (.152, .885), (.165, .892), (.185, .902), (.196, .915), (.199, .925), (.199, .932), (.0001, .932)], stone, M, 56))
    o.append(box('pt2', -.225, .225, -.225, .225, .930, PH, stone, .012, M, seg=3))
    return o
S += pedestal()

# ---------- 香水の瓶 ----------
BP = [(.055, .0), (.066, .004), (.086, .016), (.108, .036), (.124, .060), (.131, .086), (.129, .110), (.118, .134), (.100, .154), (.076, .171), (.055, .182), (.044, .190)]
def smooth(P, n):                                    # なめらかな断面
    out = []
    for i in range(n + 1):
        t = i / n * (len(P) - 1); k = min(len(P) - 2, int(t)); f = t - k
        p = [Vector(P[min(len(P) - 1, max(0, k + q))]) for q in (-1, 0, 1, 2)]
        out.append(tuple(.5 * ((2 * p[1]) + (-p[0] + p[2]) * f + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * f * f + (-p[0] + 3 * p[1] - 3 * p[2] + p[3]) * f ** 3)))
    return out
BN = 18
BS = smooth(BP, BN)
NR = 16
def rz(z):
    for (r0, a), (r1, b) in zip(BS, BS[1:]):
        if a <= z <= b: return r0 + (r1 - r0) * (z - a) / max(1e-6, b - a)
    return BS[-1][0]
def ribk(a, z):
    t = max(0, min(1, z / .19)); m = math.sin(math.pi * min(1, max(0, t * .94 + .05))) ** .6
    return 1 - .05 * m * (1 - abs(math.sin(a * NR / 2)) ** .7)
def sleaf(m, M, ln, w, lift, _):
    """瓶にはりつく小さな葉（表だけ）"""
    from ornate import _mesh
    v = []; f = []; nu = 5
    for i in range(nu + 1):
        t = i / nu; ww = w * .5 * math.sin(math.pi * min(1, t * .9 + .1)) ** .8
        for q in (-1, 0, 1): v.append((ln * t, (.0045 + lift * math.sin(t * math.pi * .9)) if q == 0 else .0005, q * ww))
    for i in range(nu):
        for j in range(2): a = i * 3 + j; f.append((a, a + 1, a + 4, a + 3))
    o = _mesh('leaf', v, f, m, M); me = o.data
    c = M.translation - Vector((0, 0, M.translation.z)); 
    if sum((p.normal.dot(c) for p in me.polygons)) < 0: me.flip_normals()
    return o


def bottle():
    o = []
    def fn(u, v):
        r, z = BS[round(v * BN)]; a = u * 2 * math.pi + math.pi / 2; k = ribk(a, z); return (r * k * math.cos(a), r * k * math.sin(a), z + .004)
    o.append(surface('glass', fn, NR * 6, BN, amber, uvsize=(NR / 4, 1)))
    o.append(lathe('foot', [(.0001, .0005), (.056, .0005), (.068, .003), (.070, .008), (.066, .013), (.060, .012)], gold, steps=48))
    o.append(lathe('neck', [(.050, .186), (.052, .192), (.048, .198), (.040, .201), (.034, .206), (.032, .216), (.032, .236), (.036, .241), (.047, .243), (.051, .249), (.050, .256), (.045, .261), (.036, .262), (.030, .260), (.028, .245), (.0001, .240)], gold, steps=48))
    # 花づなの飾り: 8つのたるみ。つなぎ目に葉とつぶ
    N = 8
    pt = lambda a, z, d: (lambda r: (r * math.cos(a), r * math.sin(a), z + .004))(rz(z) * ribk(a, z) + d)
    wave = lambda a: abs(math.sin(a * N / 2))
    for dz, rr, amp in ((0, .0040, .030), (-.013, .0024, .026), (.013, .0022, .031)):
        path = [pt(a, .086 + dz - amp * wave(a) ** .85, .0035) for a in [2 * math.pi * k / 128 for k in range(128)]]
        o.append(tube('swag', path, rr, gold, res=4, cyclic=True))
    def fr(a, z, d=.003):
        tg = Vector((-math.sin(a), math.cos(a), 0)); r1, r2 = rz(z - .008), rz(z + .008)
        up = Vector(((r2 - r1) * math.cos(a), (r2 - r1) * math.sin(a), .016)).normalized(); no = tg.cross(up).normalized()
        p = pt(a, z, d); return Matrix(((tg.x, no.x, up.x, p[0]), (tg.y, no.y, up.y, p[1]), (tg.z, no.z, up.z, p[2]), (0, 0, 0, 1)))
    bead = [(.0001, .0065), (.0042, .005), (.0065, 0), (.005, -.003)]
    for k in range(N):
        a = 2 * math.pi * k / N; K = fr(a, .092)
        for ang, ln, w in ((90, .036, .017), (38, .026, .013), (142, .026, .013), (-90, .030, .015), (-40, .021, .012), (-140, .021, .012)):
            o.append(sleaf(gold, K @ Matrix.Rotation(-math.radians(ang), 4, 'Y') @ T((.002, .001, 0)), ln, w, .005, .35))
        o.append(lathe('bd', bead, gold, K @ T((0, .007, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 10))
        a2 = a + math.pi / N; K = fr(a2, .054)
        for ang, ln, w in ((-90, .020, .011), (0, .022, .011), (180, .022, .011), (90, .017, .010)):
            o.append(sleaf(gold, K @ Matrix.Rotation(-math.radians(ang), 4, 'Y'), ln, w, .004, .3))
        o.append(lathe('bd', bead, gold, K @ T((0, .005, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Scale(.75, 4), 8))
        for q in (-1, 1):
            a3 = a + q * math.pi / N * .5; o.append(lathe('bd', bead, gold, fr(a3, .086 - .030 * wave(a3) ** .85, .006) @ Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Scale(.7, 4), 8))
    return join('perf_bottle', o)


def stopper():
    """切り子の栓。原点は瓶の口（軸の中心・下）"""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); n = 8
    rings = [(.020, .020, 0), (.047, .040, .5), (.060, .070, 0), (.050, .100, .5), (.026, .123, 0)]; g = []
    for r, z, o_ in rings: g.append([bm.verts.new((r * math.cos(2 * math.pi * (k + o_) / n), r * math.sin(2 * math.pi * (k + o_) / n), z)) for k in range(n)])
    top = bm.verts.new((0, 0, .139)); fs = []
    for i in range(len(g) - 1):
        a, b = g[i], g[i + 1]
        for k in range(n):
            if rings[i][2] == 0: fs += [(a[k], a[(k + 1) % n], b[k]), (a[(k + 1) % n], b[(k + 1) % n], b[k])]
            else: fs += [(a[k], a[(k + 1) % n], b[(k + 1) % n]), (a[k], b[(k + 1) % n], b[k])]
    fs += [(g[-1][k], g[-1][(k + 1) % n], top) for k in range(n)]
    for i, f in enumerate(fs):
        F_ = bm.faces.new(f); c = (i * 7 + (i // 5) * 3) % 16; x, y = c % 4, c // 4
        for lp, (u, v) in zip(F_.loops, ((.15, .15), (.85, .15), (.5, .85))): lp[uvl].uv = ((x + u) / 4, (y + v) / 4)
    bm.faces.new(g[0][::-1])
    o = [kit._obj('gem', bm, gem, uv=None, smooth=False)]
    o.append(lathe('st', [(.0001, -.016), (.022, -.016), (.025, 0), (.025, .010), (.021, .014), (.021, .021)], gem, steps=16))
    o.append(lathe('stg', [(.024, .001), (.031, .002), (.033, .006), (.031, .010), (.024, .011)], gold, steps=32))
    return join('perf_stopper', o)


bot = bottle(); bot.location = (PX, PY, PH + .0005)
stp = stopper(); stp.location = (PX, PY, PH + .2625)

# ---------- 小さな台・レースの敷物・レモンの壺 ----------
TX, TY, TH = -.80, 3.92, .76
def stand():
    M = T((TX, TY, 0)); o = []
    top = lambda s, c: [(-s + c, -s), (s - c, -s), (s, -s + c), (s, s - c), (s - c, s), (-s + c, s), (-s, s - c), (-s, -s + c)]
    R_ = Matrix.Rotation(math.pi / 2, 4, 'X')
    for s, c, z, t, bv in ((.195, .055, TH - .015, .030, .008), (.165, .048, TH - .044, .028, .010), (.128, .038, TH - .070, .026, .010)):
        o.append(extrude('tt', top(s, c), t, dw, M @ T((0, 0, z)) @ R_, bv, 3, grain='x'))
    leg = [(.090, TH - .083), (.088, TH - .100), (.070, TH - .112), (.050, TH - .122), (.046, TH - .135), (.058, TH - .144), (.063, TH - .156), (.058, TH - .168), (.044, TH - .177), (.039, TH - .190), (.043, TH - .24), (.054, TH - .32), (.062, TH - .39), (.060, TH - .44), (.046, TH - .485), (.036, TH - .505), (.037, TH - .515), (.052, TH - .524), (.056, TH - .536), (.052, TH - .548), (.040, TH - .557), (.042, TH - .572), (.075, TH - .590), (.082, TH - .600), (.082, .125), (.074, .112), (.050, .100)]
    o.append(lathe('leg', leg, dw, M, 32))
    prof_ = [(.05, .145), (.10, .140), (.15, .105), (.185, .055), (.215, .040), (.228, .024), (.222, .001), (.196, .001), (.180, .022), (.150, .050), (.110, .085), (.05, .098)]
    for k in range(4):
        o.append(extrude('ft', prof_, .042, dw, M @ Matrix.Rotation(math.pi / 4 + k * math.pi / 2, 4, 'Z'), .008, 2))
    return o
S += stand()


def doily():
    """四角いレースの敷物。ふちは台から垂れて波うつ"""
    def fn(u, v):
        x, y = (u - .5) * 2, (v - .5) * 2; m = max(abs(x), abs(y)); s = .200; full = .262
        d = m * full; a = math.atan2(y, x); k = 8
        cr = 1 - .10 * (min(abs(x), abs(y)) / max(1e-6, m)) ** 4                 # 角を少し丸める
        over = max(0, d - s); rr = min(d, s + .006 * math.sin(min(1, over / .02) * math.pi / 2)) + over * .22
        z = TH + .0025 - max(0, over * .93 - .004) - (.010 * (1 - abs(math.sin(a * 14))) if m > .97 else 0) * -1
        w = 1 + (.045 * math.sin(a * 22) * min(1, over / .05) if over else 0)
        f = rr * w * cr / max(1e-6, m); return (TX + x * f, TY + y * f, z)
    return surface('perf_lacemat', fn, 48, 48, lmat, uvsize=(.95, .95))
doi = face(doily(), (0, 0, 1))

PZ = TH + .0045
def pot():
    """壺。原点は底の中心"""
    P = [(.050, .002), (.056, .0), (.060, .004), (.058, .012), (.070, .020), (.090, .040), (.102, .066), (.103, .090), (.094, .112), (.082, .126), (.078, .134), (.082, .142), (.088, .146)]
    G = smooth(P, 28); o = []
    def fn(u, v):
        r, z = G[round(v * 28)]; a = u * 2 * math.pi + math.pi / 2; return (r * math.cos(a), r * math.sin(a), z)
    o.append(surface('body', fn, 48, 28, china_l, uvsize=(1, 1)))
    o.append(lathe('lip', [(.088, .146), (.090, .149), (.087, .152), (.081, .150), (.078, .140), (.082, .128)], china, steps=48))
    o.append(lathe('ln', [(.0885, .1445), (.0905, .1465), (.0895, .1485)], green, steps=48))
    o.append(lathe('cr', [(.081, .132), (.066, .1335), (.050, .1375), (.042, .1345), (.028, .137), (.018, .146), (.008, .151), (.0001, .154)], creamf, steps=32, ripple=lambda a, t: 1 + .05 * math.sin(a * 2 + t * 9)))
    for s in (-1, 1):
        o.append(tube('hd', [(s * x, 0, z) for x, z in ((.088, .118), (.100, .130), (.118, .138), (.134, .132), (.140, .114), (.134, .094), (.120, .076), (.106, .064), (.097, .062))], .0075, china, res=10, radii=[1.3, 1.1, 1, 1, 1, 1, 1, 1.1, 1.35]))
        o.append(tube('hc', [(s * x, 0, z) for x, z in ((.134, .130), (.146, .137), (.150, .128), (.144, .121))], .0045, china, res=6))
    return join('perf_pot', o)
def potlid():
    """ふた。原点はふちの下の中心"""
    o = [lathe('ld', [(.0001, -.002), (.074, -.002), (.076, .0), (.088, .001), (.0905, .004), (.088, .008), (.080, .012), (.066, .022), (.046, .031), (.026, .036), (.018, .038), (.014, .042), (.012, .046), (.017, .050), (.021, .056), (.021, .063), (.016, .070), (.008, .074), (.0001, .075)], china, steps=48),
         lathe('ll', [(.0845, .0094), (.0835, .0112), (.0815, .0122)], green, steps=48)]
    return join('perf_potlid', o)
pt_ = pot(); pt_.location = (TX, TY, PZ); pt_.rotation_euler = (0, 0, .30)
lid = potlid(); lid.location = (TX, TY, PZ + .1525)

# ---------- 掛け板と前かけ ----------
HY, HZ = 4.60, 1.75
HM = wR.M @ T((wy(HY), 0, HZ))
S.append(box('hb', -.235, .235, 0, .032, -.070, .070, dw, .010, HM, 'x', 3))
for s in (-1, 1):
    S.append(lathe('hs', [(.0001, .013), (.010, .0115), (.017, .006), (.019, 0)], br, HM @ T((s * .155, .031, .004)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 16))
hk = lathe('perf_hook', [(.0001, .099), (.014, .097), (.026, .089), (.031, .078), (.029, .068), (.019, .060), (.0125, .052), (.0115, .040), (.0125, .012), (.018, .009), (.027, .006), (.029, 0)], br, HM.to_3x3().to_4x4() @ Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Rotation(.0, 4, 'Y'), 24)
hk.location = HM @ Vector((0, .031, .0))
apm = img_mat('apron', 'apron.png', .92, alpha=True); INFO['apron']['cut'] = 1
AH, AW = .90, .675
def apron():
    """前かけ。原点は掛け具（ひもの輪の内側の上）。輪をすぼめて掛け、布はひだを作って壁の腰板にそって垂れる"""
    def fn(u, v):
        t = 1 - v; x = (.5 - u) * AW; z = -t * AH + .024
        k = 1 - .62 * max(0, 1 - t / .24) ** 1.15                # ひもは上へいくほど寄る
        x *= k * (1 - .06 * math.sin(math.pi * min(1, max(0, (t - .2) / .8))))
        b = max(0, min(1, (t - .42) / .5)); f = u * 2 * math.pi
        y = .046 + .030 * min(1, t / .25)
        y += b * (.017 * math.sin(f * 4.0 + .6) + .008 * math.sin(f * 7.3 + 1.7)) + .010 * math.sin(math.pi * u) * (1 - b)
        y += .006 * math.sin(f * 3 + 9 * t) * min(1, t / .3) + .030 * b * math.sin(math.pi * u) ** 2
        y += .016 * max(0, (t - .9) / .1) * math.sin(f * 13)
        y -= .020 * (abs(u - .5) * 2) ** 3 * (1 - b)
        return (-x, max(y, .012 if t < .2 else .066 if t > .82 else .016), z)
    return surface('perf_apron', fn, 60, 40, apm, HM.to_3x3().to_4x4() @ T((0, 0, -.0)) @ Matrix.Diagonal((-1, 1, 1, 1)))
ap = face(apron(), (-1, 0, 0)); ap.location = HM @ Vector((0, 0, -.010))

# ---------- ランプ: 花びらの笠・ももいろのふち ----------
LX, LY, LZ = 0., 4.2, 3.09
def plamp():
    o, sh, bl = lamp('lp', 0, 0, 0, br, shade, bulb, drop=.555, r=.21)
    bpy.data.objects.remove(sh); d = .555; N = 10
    pr = [(.048, .0), (.084, -.006), (.132, -.024), (.175, -.052), (.207, -.086), (.228, -.120), (.244, -.150), (.256, -.170)]
    G = smooth(pr, 14); pet = lambda a: abs(math.sin(a * N / 2))
    def fn(u, v):
        t = 1 - v; r, z = G[round(t * 14)]; a = u * 2 * math.pi; p = pet(a)
        return (r * (1 - .085 * t * (1 - p ** .6)) * math.cos(a), r * (1 - .085 * t * (1 - p ** .6)) * math.sin(a), -d + z - .030 * t ** 4 * p ** .8)
    o.append(surface('sh', fn, N * 10, 14, shade))
    o.append(tube('rm', [fn(k / 140, 0) for k in range(140)], 0.0062, rim, res=6, cyclic=True))
    o.append(tube('rm2', [(lambda q: (q[0] * 1.004, q[1] * 1.004, q[2] + .002))(fn(k / 100, .62)) for k in range(100)], .0018, rim, res=4, cyclic=True))
    bl.data.transform(T((0, 0, .0)))
    return join('perf_lamp', o + [bl])
lampo = plamp(); lampo.location = (LX, LY, LZ)

# ---------- うしろの扉の上の絵 ----------
from ornate import picture_frame
PM = wB.M @ T((bx, .006, 2.70))
S += picture_frame('pf', PM, .66, .48, br)
pic = card('perf_picture', .66, .48, img_mat('pic_4', 'pic_4.jpg', .5), PM @ T((0, .008, 0)))

# ---------- 光 ----------
sun = light_sun((.76, -.50, -1.0), 15, (1, .74, .44), 1.0)
sun2 = light_sun((.92, -.24, -.36), 2.3, (1, .70, .40), 1.4)                    # 右の壁へ長くのびる、低い西日
sky = [light_area((X0 - .20, (a + b) / 2, 1.85), (1, 0, -.10), 1.35, 1.75, 60, (1, .84, .80)) for a, b in WINS]
day_world = ((1, .7, .6), 0.)
black = mat('block', color='#0a0609', rough=1)
for w, x in ((wF, fx), (wB, bx)):
    box('block', x - .9, x + .9, -.30, -.17, -.2, 2.6, black, 0, w.M)
# 壁の裏の目かくし: 見えない面を消したすき間から、日が床のふちへもれないようにする
u_ = sorted(sorted((ly(a), ly(b))) for a, b in WINS)
for c in ((-.3, L + .3, -.2, Z0 - .012), (-.3, L + .3, Z1 + .012, H + .3), (-.3, u_[0][0] - .012, Z0 - .02, Z1 + .02), (u_[0][1] + .012, u_[1][0] - .012, Z0 - .02, Z1 + .02), (u_[1][1] + .012, L + .3, Z0 - .02, Z1 + .02)):
    box('block', c[0], c[1], -.13, -.02, c[2], c[3], black, 0, wL.M)
box('block', X0 - .3, X1 + .3, -.3, L + .3, H + .02, H + .1, black, 0); box('block', X0 - .3, X1 + .3, -.3, L + .3, -.2, -.02, black, 0)
box('block', X1 + .01, X1 + .1, -.3, L + .3, -.2, H + .3, black, 0)
world(*day_world)
pt = light_point(LX, LY, LZ - .555 - .10, 17, (1, .82, .64), .05)
glow = [light_point(PX, PY, PH + .17, .45, (1, .66, .28), .09), light_point(PX, L - .50, 1.12, 14.0, (1, .56, .24), .12)]
fill = light_area((0, 2.0, 3.0), (0, 0, -1), 1.6, 2.4, 27, (1, .85, .80))
for o in (lampo, bot, stp, lid, note, dec, ap, hk):
    o.visible_shadow = False
for o in (bot, stp, lid, note, dec, ap, hk):    # 動かす物の影は焼きつけない
    o.visible_diffuse = False
bg.visible_shadow = False; bg.visible_diffuse = False
bpy.context.view_layer.update()

r3 = lambda v: [round(float(c), 3) for c in v]
SPOTS = {
    'bottle': [PX, PY, PH + .10], 'bottle_base': [PX, PY, PH], 'stopper': r3(stp.location), 'stopper_top': [PX, PY, PH + .40],
    'pot': [TX, TY, round(PZ + .08, 3)], 'potlid': r3(lid.location), 'pot_cream': [TX, TY, round(PZ + .15, 3)], 'table_top': [TX, TY, TH],
    'apron': r3(HM @ Vector((0, .07, -.50))), 'hook': r3(hk.location), 'lamp': [LX, LY, round(LZ - .65, 3)],
    'note': [0, round(L + .03, 3), 1.575], 'door_next_knob': [round(DW / 2 - .055, 3), round(L + .03, 3), 1.05], 'backtext': [0, -.03, 1.525], 'picture': [0, .02, 2.70],
    'window_1': [X0, 1.8, 1.85], 'window_2': [X0, 3.5, 1.85],
    'player_bottle': [.12, 2.45, 0], 'player_pot': [-.62, 3.10, 0], 'player_door': [.10, 4.35, 0], 'player_apron': [.70, 4.25, 0], 'player_turn': [0, 2.0, 0],
    'gent_wait': [.80, 2.55, 0], 'gent_pot': [-.70, 3.32, 0], 'gent_bottle': [.52, 3.05, 0], 'gent_door': [.42, 4.55, 0], 'gent_apron': [.80, 4.35, 0],
    'way_right': [[.78, 2.7], [.78, 3.9], [.10, 4.45]],
}
META = {'mats': INFO, 'poly': PTS, 'len': L, 'eye': 1.57, 'entry': {'pos': [0, 1.25], 'yaw': 0, 'pitch': -8},
        'boxes': [[PX, PY, .22], [TX, TY, .20]], 'lampPos': [LX, LY, round(LZ - .65, 3)], 'spots': SPOTS}
if __name__ == '__main__':
    out = sys.argv[1]
    poses = {'ref': ((.02, .75, 1.42), (.0, 5.2, 1.22), 62), 'entry': ((0, 1.25, 1.57), (0, 5.2, 1.015), 75),
             'turn': ((0, 2.0, 1.57), (0, 0, 1.85), 75), 'bottle': ((.16, 2.62, 1.35), (0, 3.3, 1.10), 50), 'ped': ((.5, 2.2, 1.3), (0, 3.3, .6), 60),
             'pot': ((-.45, 3.15, 1.35), (-.80, 3.92, .74), 55), 'apron': ((.35, 3.75, 1.45), (1.4, 4.6, 1.3), 62), 'win': ((.75, 1.0, 1.5), (-1.4, 3.1, 1.65), 65), 'floor': ((.6, 1.3, 1.6), (-.1, 3.4, 0), 70)}
    if '--look' in sys.argv:
        i = sys.argv.index('--look')
        for p in sys.argv[i + 1].split(','):
            render(f'{out}/look_{p}.png', *poses[p][:2], int(sys.argv[i + 2]), int(sys.argv[i + 3]), poses[p][2], 24)
    if '--meta' in sys.argv:
        r = json.load(open(out + '/room.json')); r.update(META); json.dump(r, open(out + '/room.json', 'w'))
    if '--bake' in sys.argv:
        t0 = time.time()
        movable = [dec, pic, door_next, door_prev, note, *curt, lampo, bot, stp, pt_, lid, doi, ap, hk]
        st = join('perf_static', S)
        cull([st], eye_grid(-1.1, 1.1, .3, 4.9))
        q = dict(sizeA=1024, sizeB=512, samples=(10, 12)) if '--test' in sys.argv else {}
        r = bake2([st] + movable, out, [sun, sun2, *sky], [pt, fill, *glow], day_world, **q)
        r.update(id='perfume', **META)
        export([st, bg] + movable, out + '/room.glb')
        json.dump(r, open(out + '/room.json', 'w'))
        print('total', round(time.time() - t0), 's', r)
