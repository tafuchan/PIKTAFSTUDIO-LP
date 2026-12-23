"""Codex で描いた絵を、つなぎ目の出ない質感画像にして tex/ に書き出す"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/tex'

def load(n, s=1024): return np.asarray(Image.open(f'{SRC}/{n}.png').convert('RGB').resize((s, s), Image.LANCZOS)).astype(np.float32)
def save(a, n, q=88): Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{OUT}/{n}.jpg', quality=q); print(n, end=' ')
def flat(a, k=8):
    """大きな明暗のムラを消す"""
    s = a.shape[0]
    low = np.asarray(Image.fromarray(a.astype(np.uint8)).resize((k, k), Image.BOX).resize((s, s), Image.BICUBIC)).astype(np.float32)
    return a - low + a.mean((0, 1))
def seam(a, w=.12):
    """縁を反対側の続きと混ぜる"""
    s = a.shape[0]; b = int(s * w)
    for ax in (0, 1):
        a = np.swapaxes(a, 0, ax)
        n = s - b; t = np.linspace(0, 1, b)[:, None, None]; t = t * t * (3 - 2 * t)
        o = a[:n].copy(); o[:b] = a[:b] * t + a[n:] * (1 - t)
        a = np.swapaxes(o, 0, ax); a = np.asarray(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((s, s), Image.LANCZOS)).astype(np.float32)
    return a
def tint(a, hexa, k=1.):
    c = np.array([int(hexa[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    l = a.mean(2, keepdims=True); return c * (1 + k * (l - l.mean()) / l.mean())
def checker(n, a, b, base, grout='#cbb9b4'):
    s = 1024; h = s // 2; im = np.zeros((s, s, 3), np.float32)
    p = load(base); 
    for i in range(2):
        for j in range(2):
            src = np.roll(np.roll(p, 137 * (i * 2 + j), 0), 311 * (i + j * 3), 1)[:h, :h]
            im[i * h:(i + 1) * h, j * h:(j + 1) * h] = tint(src, a if (i + j) % 2 else b, 1.5)
    g = np.array([int(grout[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    for c in (0, h): 
        for o in range(-3, 3): im[(c + o) % s] = g; im[:, (c + o) % s] = g
    save(im, n)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n in ['m_creamwood', 'm_darkwood', 'm_plaster', 'm_gold', 'm_lacquer', 'm_bluewood', 'm_linen', 'm_tweed', 'm_breech', 'm_leather', 'm_felt', 'm_skin', 'm_hair']: save(seam(flat(load(n))), n)
    for n in ['wall_0', 'wall_1b', 'wall_2', 'wall_3b', 'wall_4b', 'wall_5b']:
        if os.path.exists(f'{SRC}/{n}.png'): save(load(n), n)
    checker('floor_check', '#fbf1e6', '#dc8c98', 'm_plaster'); checker('floor_plum', '#f3e4dc', '#6d4a62', 'm_plaster'); checker('floor_red', '#fbeedd', '#c8463f', 'm_plaster')
    p = seam(flat(load('m_plaster'))); save((p - p.mean((0, 1))) * .45 + np.array([250, 240, 230], np.float32), 'm_ceiling')
    w = load('wall_1b'); save(w * .66 + np.array([196, 222, 184], np.float32) * .34, 'wall_sage')
    r = np.random.default_rng(3); s = 512; n = r.random((s, s)).astype(np.float32)
    f = sum(np.roll(n, k, 0) for k in range(-9, 10)) / 19 + .6 * sum(np.roll(n, k, 1) for k in range(-9, 10)) / 19; f = (f - f.mean()) / f.std()
    save(np.clip(np.array([176, 128, 78], np.float32) * (1 + .22 * f[..., None]), 0, 255), 'm_coir')
    for g, k in (('bg_mirror', 'bg_mirror'), ('pic_1', 'pic_1')):
        if os.path.exists(f'{SRC}/{g}.png'):
            im = Image.open(f'{SRC}/{g}.png').convert('RGB'); im.thumbnail((1024, 1024)); im.save(f'{OUT}/{k}.jpg', quality=88)
    l = load('m_lace').mean(2); al = np.clip((l - 40) / 120, 0, 1); al = .16 + .78 * al
    Image.fromarray(np.dstack([np.full_like(l, 255), np.full_like(l, 250), np.full_like(l, 242), al * 255]).astype(np.uint8), 'RGBA').save(OUT + '/lace.png'); print('lace')
