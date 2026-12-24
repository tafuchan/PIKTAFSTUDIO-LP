"""金庫の部屋だけで使う質感（既にある塗りの絵から色を作りかえる／切り抜きレース・ガラス・房）: python3 safe_tex.py"""
import os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
T = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex')
def lum(n):
    a = np.asarray(Image.open(f'{T}/{n}.jpg').convert('L')).astype(np.float32); a = (a - a.mean()) / a.std(); return np.clip(a, -2.6, 2.6)
def ramp(l, stops):
    """stops: [(値, '#rrggbb')...]"""
    xs = [s[0] for s in stops]; cs = np.array([[int(s[1][i:i + 2], 16) for i in (1, 3, 5)] for s in stops], np.float32)
    return np.stack([np.interp(l, xs, cs[:, k]) for k in range(3)], -1)
def save(a, n): Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{T}/{n}.jpg', quality=90)
def fnoise(s, k, seed):
    """つなぎ目のない、ゆるいムラ"""
    r = np.random.RandomState(seed); f = np.fft.fft2(r.randn(s, s)); x = np.fft.fftfreq(s) * s; d = np.hypot(*np.meshgrid(x, x)); g = np.real(np.fft.ifft2(f * np.exp(-(d / k) ** 2))); return (g - g.mean()) / g.std()
S = 1024
if __name__ == '__main__':
    st = lum('m_plaster'); fel = lum('m_felt'); wd = lum('m_darkwood'); n1 = fnoise(S, 5, 1); n2 = fnoise(S, 26, 2); n3 = fnoise(S, 11, 3)
    save(ramp(st * .8 + n1 * .5 + n3 * .3, [(-2, '#141014'), (-.4, '#201a20'), (.7, '#2f262d'), (1.6, '#4e4248'), (2.6, '#786868')]), 'safe_black')
    save(ramp(st * .9 + n2 * .7, [(-1.2, '#3c3443'), (.2, '#6a5f6e'), (1.4, '#a2959f'), (2.6, '#d8ccd0')]), 'safe_edge')
    save(ramp(st * .8 + n3 * .5, [(-2, '#3a3036'), (0, '#54464c'), (1.6, '#75646a')]), 'safe_lining')
    save(ramp(wd * .75 + n1 * .35, [(-2.2, '#912f45'), (-.6, '#b8475f'), (.6, '#cf6076'), (2, '#ea8f98')]), 'safe_rose')
    save(ramp(fel * .6 + n3 * .5, [(-2, '#8a2238'), (0, '#ad3850'), (2, '#d0607a')]), 'safe_velvet')
    save(ramp(wd * .8 + n1 * .4, [(-2.6, '#5c3035'), (-.8, '#824448'), (.5, '#9c5650'), (2.4, '#c48068')]), 'safe_mahog')
    save(ramp(wd * .8 + n3 * .3, [(-2.4, '#4f2119'), (-.8, '#7c3a22'), (.5, '#a45630'), (2.2, '#dc9858')]), 'safe_bent')
    # 奥の間の床板と、くすませた壁紙2種
    rr = np.random.RandomState(21); o = np.zeros((S, S), np.float32); seamm = np.zeros((S, S), np.float32); pw = S // 6
    for i in range(6):                       # 6枚の細い板。1枚ごとに木目の場所・明るさ・継ぎ目をずらす
        x0 = i * pw; x1 = S if i == 5 else x0 + pw; j0 = rr.randint(0, S); w_ = np.roll(wd, (rr.randint(0, S), rr.randint(0, S)), (0, 1))[:, x0:x1]
        e = np.minimum(np.arange(x1 - x0), np.arange(x1 - x0)[::-1])[None, :]; o[:, x0:x1] = w_ * .55 + rr.uniform(-.55, .55); y = np.abs((np.arange(S) - j0 + S // 2) % S - S // 2)[:, None]
        k2 = S // 2 - 70 + 40 * i; y = np.minimum(y, np.abs((np.arange(S)[:, None] - j0) % S - k2)); o[:, x0:x1] += .3 * np.sign((np.arange(S)[:, None] - j0) % S - k2); seamm[:, x0:x1] = np.clip(np.maximum(1 - e / 3.5, 1 - y / 3.), 0, 1)
    save(ramp(o + n3 * .22, [(-2.4, '#5a2c32'), (-.8, '#884850'), (.5, '#a65c58'), (2.4, '#d6968a')]) * (1 - .62 * seamm)[..., None], 'safe_boards')
    for a, b, c, k in (('wall_3b', 'safe_wall', (222, 172, 160), .36), ('wall_3c', 'safe_wall2', (228, 170, 164), .42)):
        w = np.asarray(Image.open(f'{T}/{a}.jpg').convert('RGB')).astype(np.float32); save(w * (1 - k) + np.array(c, np.float32) * k, b)
    save(ramp(st * .8 + n3 * .4, [(-2, '#bda5a2'), (0, '#cfbcb8'), (2, '#e2d3cc')]), 'safe_white')
    save(ramp(st * .7, [(-2, '#dccbbc'), (0, '#e8dacb'), (2, '#f4eadc')]), 'safe_linen')
    # 黒板: 消し跡
    im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im); r = np.random.RandomState(5)
    for i in range(70):
        cx, cy, w = r.randint(0, S), r.randint(0, S), r.randint(120, 420); a0 = r.uniform(180, 220); d.arc([cx - w, cy - w * .5, cx + w, cy + w * .5], a0, a0 + r.uniform(40, 100), fill=int(r.uniform(50, 160)), width=int(r.uniform(8, 46)))
    g = np.asarray(im.filter(ImageFilter.GaussianBlur(9))).astype(np.float32) / 255 * (.55 + .45 * np.clip(st * .5 + .5, 0, 1.5))
    save(ramp(st * .5 + n1 * .4, [(-2, '#22343a'), (0, '#2e4448'), (2, '#3d565a')]) + (g * 58)[..., None], 'safe_board')
    # クリーム: ゆるくうねる筆のあと
    vv = 1 - (np.arange(S)[:, None] + .5) / S; q = np.fft.fftfreq(S) * S; ln = np.real(np.fft.ifft2(np.fft.fft2(np.random.RandomState(4).randn(S, S)) * np.exp(-(q[None] / 5) ** 2 - (q[:, None] / 60) ** 2))); ln /= ln.std()   # 横=渦にそって流れるすじ、縦=谷→山
    f = np.broadcast_to(vv, (S, S)) + .045 * ln + .05 * fnoise(S, 5, 7) * np.sin(vv * math.pi) + .035 * np.sin(vv * 46 + 1.5 * fnoise(S, 3, 8))
    save(ramp(f, [(0, '#ac9078'), (.14, '#c2a88e'), (.34, '#d5c0a8'), (.62, '#e2d2bc'), (.92, '#eee3d0')]), 'safe_cream')
    # 切り抜きレースのテーブルかけ: v=1 が天板側、v=0 が裾（画像の下）。横に3回くり返し
    W, H, k = 1536, 768, 3; A = Image.new('L', (W * 2, H * 2), 255); d = ImageDraw.Draw(A); u = W * 2 // k; hh = H * 2
    d.rectangle([0, hh - 100, W * 2, hh], fill=0)
    for i in range(-1, k * 2 + 1):          # 波形の裾
        c = (i + .5) * u / 2; d.ellipse([c - u * .262, hh - 330, c + u * .262, hh - 8], fill=255)
    def petal(cx, cy, r0, r1, a, w):
        x0, y0, x1, y1 = cx + r0 * math.cos(a), cy + r0 * math.sin(a), cx + r1 * math.cos(a), cy + r1 * math.sin(a); p = []
        for t in np.linspace(0, 1, 14): q = w * math.sin(math.pi * t ** .8); p.append((x0 + (x1 - x0) * t - q * math.sin(a), y0 + (y1 - y0) * t + q * math.cos(a)))
        for t in np.linspace(1, 0, 14): q = w * math.sin(math.pi * t ** .8); p.append((x0 + (x1 - x0) * t + q * math.sin(a), y0 + (y1 - y0) * t - q * math.cos(a)))
        d.polygon(p, fill=0)
    for i in range(k * 2):
        c = (i + .5) * u / 2; cy = hh - 190
        for q in range(8): petal(c, cy, 26, 100, q * math.pi / 4 + .39, 19)
        d.ellipse([c - 12, cy - 12, c + 12, cy + 12], fill=0)
        for q in range(9): a = math.pi * (.06 + .88 * q / 8); x, y = c + 215 * math.cos(a), cy + 32 + 118 * math.sin(a); d.ellipse([x - 11, y - 11, x + 11, y + 11], fill=0)
        e = i * u / 2
        for q in range(6): petal(e % (W * 2), hh - 400, 16, 58, q * math.pi / 3 + .52, 13)
        for dx in (-.5, .5): petal(c + dx * 96, hh - 372, 0, 74, -math.pi / 2 + dx * .9, 15)
        for q in range(8): x = e + (q + .5) * u / 16; d.ellipse([x - 9, hh - 512, x + 9, hh - 494], fill=0)
    al = np.asarray(A.resize((W, H), Image.LANCZOS)).astype(np.float32)
    sh = np.asarray(A.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255
    base = ramp(np.tile(st, (1, 2))[:H, :W] * .7, [(-2, '#dccbbc'), (0, '#e8dacb'), (2, '#f4eadc')]) * (.80 + .20 * sh)[..., None]
    Image.fromarray(np.dstack([np.clip(base, 0, 255), al]).astype(np.uint8)).save(f'{T}/safe_cloth.png')
    # 房（金の糸）
    W, H = 512, 256; im = Image.new('RGBA', (W, H), (226, 170, 72, 0)); d = ImageDraw.Draw(im); r = np.random.RandomState(9)
    n = 64
    for i in range(n):
        x = (i + .5) * W / n; c = [(236, 184, 88), (214, 152, 56), (250, 212, 128)][i % 3]
        for q in range(3): xx = x + (q - 1) * 2.2; d.line([(xx, 40), (xx + r.uniform(-3, 3), H - 8 - r.uniform(0, 26))], fill=(*[int(v * (.86 + .14 * q)) for v in c], 255), width=3)
    d.rectangle([0, 0, W, 46], fill=(208, 146, 54, 255))
    for i in range(32): x = i * 16; d.ellipse([x + 1, 6, x + 15, 40], fill=(244, 200, 110, 255), outline=(176, 112, 40, 255))
    im.save(f'{T}/safe_fringe.png')
    # ガラス: 横=ぐるり1周、縦=下から上。うすい地＋白い光のすじ＋縁の緑
    S2 = 1024; v = 1 - (np.arange(S2) + .5)[:, None] / S2; uu = (np.arange(S2) + .5)[None, :] / S2
    al = np.full((S2, S2), .045, np.float32); col = np.tile(np.array([226, 240, 234], np.float32), (S2, S2, 1))
    edge = np.exp(-((v - 0) / .06) ** 2) * .55 + np.exp(-((v - .74) / .035) ** 2) * .30 + np.exp(-((v - 1) / .06) ** 2) * .45; edge = np.broadcast_to(edge, (S2, S2)); al = al + edge
    col = col * (1 - .45 * np.clip(edge * 2, 0, 1))[..., None] + np.array([110, 146, 124], np.float32) * (.45 * np.clip(edge * 2, 0, 1))[..., None]
    hi = np.zeros((S2, S2), np.float32); wob = fnoise(S2, 5, 11) * .004
    def streak(u0, w, v0, v1, k, bend=0.):
        t = np.clip((v - v0) / (v1 - v0), 0, 1); c = u0 + bend * (t - .5) ** 2 + wob; du = np.abs((uu - c + .5) % 1 - .5); ww = w * np.sin(np.pi * np.clip(t, .02, .98)) ** .55
        m = np.clip((ww - du) / .004 + .5, 0, 1) * np.clip((v - v0) / .02, 0, 1) * np.clip((v1 - v) / .02, 0, 1); np.maximum(hi, m * k, out=hi)
    for c in (.665, .165, .915, .415):      # 四方どこから見ても、左肩に窓の映りこみ
        streak(c, .024, .32, .63, .85, .10); streak(c + .042, .008, .28, .61, .7, .10); streak(c + .165, .008, .24, .60, .55, -.12); streak(c - .03, .004, .10, .40, .3, .1); streak(c + .02, .012, .76, .95, .34)
    wh = hi.copy(); hi[:] = 0
    for c in (.665, .165, .915, .415): streak(c - .030, .0035, .22, .64, .5, .12); streak(c + .062, .003, .22, .62, .45, .10); streak(c + .150, .004, .12, .60, .42, -.12); streak(c - .055, .010, .05, .20, .3, .0)
    dk = np.clip(hi - wh, 0, 1); hi[:] = 0
    for c in (.60, .10, .85, .35): streak(c + .20, .030, .26, .58, .34, -.10)
    lv = np.clip(hi - wh - dk, 0, 1); hi = wh; a_ = al + dk + lv; col = (col * al[..., None] + np.array([128, 146, 130], np.float32) * dk[..., None] + np.array([206, 194, 232], np.float32) * lv[..., None]) / np.maximum(a_, 1e-4)[..., None]; al = a_
    al = np.clip(al + hi, 0, 1); col = col * (1 - hi[..., None]) + np.array([255, 253, 246], np.float32) * hi[..., None]
    Image.fromarray(np.dstack([np.clip(col, 0, 255), al * 255]).astype(np.uint8)).save(f'{T}/safe_glass.png')
    # 太いガラス（口の縁と取っ手）: 横=管のまわり、縦=長さ
    u4 = uu * 2 * math.pi; g = .27 + .42 * np.clip(np.cos(u4 * 2 + .6), 0, 1) ** 2 + .0 * v; hi = np.clip(np.cos(u4 - 1.9), 0, 1) ** 40 * .95 + np.clip(np.cos(u4 - 4.4), 0, 1) ** 60 * .6 + np.clip(np.cos(u4 - 3.1), 0, 1) ** 90 * .4
    brk = np.clip(.72 + .4 * np.sin(v * 2 * math.pi * 3 + 1.5 * np.sin(v * 2 * math.pi * 5)), .25, 1); hi = np.broadcast_to(hi, (S2, S2)) * brk; g = np.broadcast_to(g, (S2, S2))
    dk = np.clip(np.cos(u4 * 2 + .6), 0, 1)[..., None]; col = np.array([222, 236, 228], np.float32) * (1 - dk * .85) + np.array([112, 144, 126], np.float32) * dk * .85; col = np.broadcast_to(col, (S2, S2, 3)) * (1 - hi[..., None]) + 255 * hi[..., None]
    Image.fromarray(np.dstack([col, np.clip(g + hi, 0, 1) * 255]).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f'{T}/safe_glassrim.png')
