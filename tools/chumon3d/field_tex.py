"""野原（field）だけで使う絵を tex/ に作る: python3 field_tex.py <codeximg のフォルダ>"""
import sys, os
import numpy as np
from scipy.ndimage import uniform_filter
from PIL import Image, ImageFilter
sys.argv = [sys.argv[0], sys.argv[1]]
import textures as T
from textures import load, save, flat, seam, OUT, SRC
A = lambda im: np.asarray(im).astype(np.float32)
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
S01 = lambda n: Image.open(f'{SRC}/{n}.png').convert('RGB')


def key(n, ch, size, grow=0, crop=True, soft=(30, 110)):
    """青・緑の地を抜き、すき間の色を近くの色で埋める"""
    a = A(S01(n)); o = [c for c in (0, 1, 2) if c != ch]; mx = np.maximum(a[..., o[0]], a[..., o[1]])
    sp = a[..., ch] - mx; al = np.clip(1 - (sp - soft[0]) / soft[1], 0, 1); a[..., ch] = np.minimum(a[..., ch], mx + 6)
    if crop:
        ys, xs = np.where(al > .3); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; a, al = a[y0:y1, x0:x1], al[y0:y1, x0:x1]
    w = (np.asarray(Image.fromarray(((al > .97) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) > 0).astype(np.float32); c = a * w[..., None]; cc, ww = c, w                # 地の色を引きのばす
    for r in (3, 9, 27, 81):
        bl = lambda q: uniform_filter(q, 2 * r + 1)
        b = np.dstack([bl(c[..., k]) for k in range(3)]); bw = bl(w); f = b / np.maximum(bw, 1e-4)[..., None]; m = (ww <= 0) & (bw > .002)
        cc = np.where(m[..., None], f, cc); ww = np.where(m, 1, ww)
    rgb = np.where(ww[..., None] > 0, cc, a[al > .95].mean(0)); rgb = np.where(w[..., None] > 0, a, rgb)
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8), 'RGBA')
    im.thumbnail((size, size), Image.LANCZOS)
    if grow:
        r, g, b, l = im.split(); l = l.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.6)); im = Image.merge('RGBA', (r, g, b, l))
    return im


def grade(im, mul=(1, 1, 1), sat=1., gam=1., to=None, k=0.):
    a = A(im); c = a[..., :3]; l = c.mean(2, keepdims=True); c = l + (c - l) * sat; c = 255 * (np.clip(c, 0, 255) / 255) ** gam * np.array(mul, np.float32)
    if to: c = c * (1 - k) + (hexc(to) * (.35 + .65 * l / 150)) * k
    a = a.copy(); a[..., :3] = np.clip(c, 0, 255); return Image.fromarray(a.astype(np.uint8), im.mode)


def out(im, n): im.save(f'{OUT}/{n}.png'); print(n, im.size)


# --- くり返しの質感 ---
b = load('m_brick'); l = b.mean(2, keepdims=True); save(np.clip((l + (b - l) * .55) * .60 + 246 * .40, 0, 255), 'fd_brick')
r = load('m_brick').mean(2, keepdims=True); save(hexc('#b4604c') * (r / r.mean()) ** 1.6, 'fd_redbrick')
for n, m, s in (('fd_roofmetal', (1.0, .96, 1.02), 1.0), ('fd_greenwood', (1.02, 1.03, 1.12), .72), ('fd_stone', (1.04, 1.0, 1.0), .9), ('fd_bark', (.80, .86, .90), .55), ('fd_path', (1.05, 1.08, .97), .80), ('fd_ground', (1., 1., 1.), 1.)):
    a = load(n); l = a.mean(2, keepdims=True); save(seam(flat((l + (a - l) * s) * np.array(m, np.float32))), n)
b = load('m_plaster'); l = b.mean(2, keepdims=True); save(seam(flat(np.clip((l + (b - l) * .7) * np.array([.985, .95, .97], np.float32) + 2, 0, 255))), 'fd_brick2')
save(seam(T.tint(load('m_darkwood'), '#8a5f78', .8)), 'fd_trim'); save(seam(T.tint(load('m_leather'), '#a83238', 1.1)), 'fd_redleather'); save(seam(T.tint(load('m_felt'), '#a98c70', 1.0)), 'fd_felt'); save(seam(T.tint(load('m_leather'), '#7d4a36', 1.3)), 'fd_shoe')
b = seam(flat(load('m_tweed'))); l = b.mean(2, keepdims=True); save(np.clip(hexc('#84705f') * (1 + 1.25 * (l - l.mean()) / l.mean()) + (b - l) * .18, 0, 255), 'fd_tweed')
# --- 透ける絵 ---
def ragged(im, w=.13):
    """左右の切り口を、葉の形にぎざぎざにする"""
    a = A(im); H, W = a.shape[:2]; r = np.random.default_rng(2); L = r.random(H // 14 + 2); f = np.interp(np.arange(H) / 14, np.arange(len(L)), L); L2 = r.random(H // 14 + 2); g2 = np.interp(np.arange(H) / 14, np.arange(len(L2)), L2)
    x = np.arange(W)[None] / W; y = np.arange(H)[:, None] / H; k = np.clip((y - .30) / .3, 0, 1)
    a[..., 3] *= np.clip((x - k * w * f[:, None]) * 90, 0, 1) * np.clip((1 - x - k * w * g2[:, None]) * 90, 0, 1); return Image.fromarray(a.astype(np.uint8), 'RGBA')
def shade(im, k=.62, col='#6d5a86'):
    """根もとへ行くほど紫の影に沈める"""
    a = A(im); H = a.shape[0]; t = np.clip((np.arange(H) / H - .30) / .7, 0, 1)[:, None, None] ** 1.2 * k; a[..., :3] = a[..., :3] * (1 - t) + a[..., :3] * hexc(col) / 150 * t; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
out(shade(grade(ragged(key('fd_clump', 2, 768, 1)), mul=(.95, .90, .86))), 'fd_clump'); out(shade(grade(ragged(key('fd_clump2', 2, 768, 1)), mul=(1.0, .95, .95), sat=.62)), 'fd_clump2'); out(key('susuki_a', 2, 768, 1), 'fd_plume'); out(grade(key('fd_low', 2, 640, 1), mul=(1.08, 1.0, .90), sat=.72), 'fd_low'); out(grade(key('fd_shrub', 2, 640, 1), mul=(.88, .95, 1.1), sat=.72), 'fd_shrub')
out(shade(key('fd_band', 2, 1536, 1), .3), 'bg_fd_band')
out(grade(key('fd_hills_mid', 1, 1536), mul=(.80, .86, .86), sat=.66), 'bg_fd_mid'); out(grade(key('hills_far', 1, 1536), mul=(.84, .87, .93), sat=.8), 'bg_fd_far')
out(grade(key('hills_near', 1, 1536), sat=.7, gam=.72, to='#7f7fbe', k=.62), 'bg_fd_near')
for n, w in (('fd_window', 1536), ('fd_curtain', 768)):
    im = grade(S01(n), mul=(1.06, 1.02, .92), gam=.70 if 'cur' in n else .85); im.thumbnail((w, w), Image.LANCZOS); im.save(f'{OUT}/bg_{n}.jpg', quality=90)
# --- 空: 左右2枚にわけ、天頂へ向けて色をそろえる ---
s = A(grade(S01('sky_pano'), mul=(.99, 1.05, 1.07), sat=1.02, gam=.84)); h = s.shape[0]; g = np.linspace(0, 1, h)[:, None, None]; l = s.mean(2, keepdims=True) / 165; m_ = s.mean((0, 1)); w_ = uniform_filter(s, (h // 3, h, 1)); s = w_ + (s - w_) * np.array([1.25, 1.5, 1.45], np.float32); l = s.mean(2, keepdims=True) / 165; s = s * (1 - .34 * (1 - g) ** 1.4) + hexc('#b795da') * l * .34 * (1 - g) ** 1.4; s = s * (1 - .45 * g ** 1.7) + hexc('#ffb488') * l * .45 * g ** 1.7; top = s[:h // 12].mean((0, 1)); t = np.clip(np.linspace(1.0, -4, h), 0, 1)[:, None, None]; s = s * (1 - t) + top * t; W = s.shape[1] // 2
s = s * (np.array([.94, 1.12, 1.06], np.float32) * (1 - np.linspace(0, 1, h)[:, None, None]) + np.array([.98, 1.0, .95], np.float32) * np.linspace(0, 1, h)[:, None, None])
k_ = np.clip((s.mean(2, keepdims=True) - 176) / 60, 0, 1); s = s * (1 - k_ * (1 - np.array([1.0, .81, .85], np.float32)))          # 明るい雲は桃色・だいだいに
for k, q in (('a', s[:, :W]), ('b', s[:, W:])): Image.fromarray(np.clip(q, 0, 255).astype(np.uint8)).save(f'{OUT}/bg_fd_sky_{k}.jpg', quality=90)
# --- 扉のガラス: うすい緑、筆のあとの白いすじ ---
rng = np.random.default_rng(5); p = A(Image.fromarray((load('m_plaster').mean(2) - 170).clip(0, 80).astype(np.uint8)).resize((900, 1800)).rotate(24, Image.BICUBIC).crop((194, 388, 706, 1412))); p = (p - p.min()) / (np.ptp(p) + 1e-3)
y, x = np.mgrid[0:1024, 0:512]; d = (x * .9 + y * .42); st = np.exp(-((d - 330) / 46) ** 2) * .20 + np.exp(-((d - 455) / 16) ** 2) * .15 + np.exp(-((d - 690) / 60) ** 2) * .10
al = .10 + st * (.6 + .6 * p) + .03 * p; Image.fromarray(np.dstack([np.full_like(al, 214), np.full_like(al, 232), np.full_like(al, 222), al * 255]).astype(np.uint8), 'RGBA').save(OUT + '/fd_glass.png')
# --- 道のふち: 草が土へかぶさる帯（下=草、上=土がわ） ---
g = A(Image.open(OUT + '/fd_ground.jpg'))[:256]; n = rng.random((1, 1024)); X = np.arange(1024); e = np.zeros((256, 1024), np.float32)
hgt = 70 + 34 * np.sin(X * 2 * np.pi / 1024 * 3 + 1) + 22 * np.sin(X * 2 * np.pi / 1024 * 7) + 10 * np.sin(X * 2 * np.pi / 1024 * 17 + 2)
e = (np.arange(256)[:, None] > 256 - hgt[None]).astype(np.float32)
for _ in range(1500):                                     # 草の葉を1本ずつ
    cx = rng.integers(0, 1024); base = 256 - hgt[cx] + rng.uniform(-6, 26); ln = rng.uniform(16, 74); an = rng.uniform(-.7, .7); w0 = rng.uniform(1.6, 3.6); m = 26
    for k in range(m):
        t = k / m; yy = int(base - ln * t); xx = cx + an * ln * t + .5 * an * ln * t * t; ww = w0 * (1 - t) + .4
        if 0 <= yy < 256:
            for q in range(int(xx - ww), int(xx + ww) + 1): e[max(0, yy - 1):yy + 2, q % 1024] = 1
sh = 1 - .25 * A(Image.fromarray((e * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)))[..., None] / 255 * (e[..., None] < 1)
Image.fromarray(np.dstack([g * 1.04, A(Image.fromarray((e * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8)))]).clip(0, 255).astype(np.uint8), 'RGBA').save(OUT + '/fd_edge.png')
# --- 草の絵を1枚にまとめる（材質1つで済むように） ---
W = Image.new('RGBA', (1024, 1024), (120, 112, 120, 0)); box = {}
for n, (x, y, w, h) in dict(fd_clump2=(8, 8, 608, 640), fd_plume=(632, 8, 384, 640), fd_low=(8, 664, 1008, 268)).items():
    im = Image.open(f'{OUT}/{n}.png').resize((w, h), Image.LANCZOS); a = A(im); bg = np.array([120, 112, 120, 0], np.float32) * 0; W.paste(im, (x, y)); box[n] = (x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024)
W.save(OUT + '/bg_fd_grass.png'); print(box)
# --- 扉の文字: 下に濃い影をしいて、どんな景色の前でも読めるように ---
for q in 'LR':
    im = Image.open(f'{OUT}/d_glass_front_{q}.png'); a = A(im); l = a[..., :3].mean(2); al = a[..., 3] / 255; t = al * np.clip((l - 90) / 60, 0, 1)
    sh = np.clip(A(Image.fromarray((t * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(5))) / 255 * .92, 0, 1); o = t + sh * (1 - t)
    rgb = (np.array([255, 222, 120], np.float32) * t[..., None] + hexc('#3a2010') * (sh * (1 - t))[..., None]) / np.maximum(o, 1e-3)[..., None]; Image.fromarray(np.dstack([rgb, o * 255]).clip(0, 255).astype(np.uint8), 'RGBA').save(f'{OUT}/d_fd_text_{q}.png')
print('ok')
