"""貼り紙・扉の裏の文字を画像にする（文言は text.json = 原文どおり）"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/tex'
F = HERE + '/fonts/KaiseiDecol-Bold.ttf'
T = json.load(open(HERE + '/text.json'))['signs']
rng = np.random.default_rng(7)

def ink(w, h, lines, color, px, lead=1.42, cy=.5):
    """筆の濃淡がある文字レイヤー（RGBA）"""
    m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m); f = ImageFont.truetype(F, px)
    y = h * cy - (len(lines) - 1) * px * lead / 2
    for l in lines:
        # 文末の句読点は中央ぞろえの計算に入れない
        core = l.rstrip('。、'); x = w / 2 - d.textlength(core, f) / 2
        d.text((x, y), l, font=f, fill=255, anchor='lm'); y += px * lead
    n = Image.fromarray((rng.random((h // 7 + 1, w // 7 + 1)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    a = np.asarray(m).astype(np.float32) / 255 * (.86 + .14 * np.asarray(n) / 255)
    c = np.array([int(color[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    rgb = np.broadcast_to(c, (h, w, 3)) * (.92 + .16 * (np.asarray(n) / 255))[..., None]
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8), 'RGBA')

def paper(name, key, color, w, h, px, tone='#fbf1df', torn=False, bg=None):
    p = Image.open(OUT + '/m_plaster.jpg').convert('L').resize((w, h)); g = np.asarray(p).astype(np.float32); g = g / g.mean()
    c = np.array([int(tone[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    im = np.clip(c * (1 + (g[..., None] - 1) * .5), 0, 255)
    yy, xx = np.mgrid[0:h, 0:w]; e = np.minimum.reduce([xx, yy, w - xx, h - yy]) / 60.
    im = im * (1 - .16 * np.exp(-e)[..., None] * np.array([.4, .8, 1.2]))
    im = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).convert('RGBA')
    im.alpha_composite(ink(w, h, T[key]['text'].split('／'), color, px))
    im.convert('RGB').save(f'{OUT}/{name}.jpg', quality=90)

def decal(name, key, color, w, h, px, lead=1.42, dark='#1d3a52'):
    L = T[key]['text'].split('／')
    a = ink(w, h, L, color, px, lead)
    # 下に濃い影をしいて、どんな地の色でも読めるようにする
    m = np.asarray(ink(w, h, L, '#000000', px, lead))[..., 3]
    sh = np.asarray(Image.fromarray(m).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2.2))).astype(np.float32) * .62
    c = np.array([int(dark[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    b = Image.fromarray(np.dstack([np.broadcast_to(c, (h, w, 3)), sh]).astype(np.uint8), 'RGBA')
    b.alpha_composite(a)
    b.save(f'{OUT}/{name}.png')

if __name__ == '__main__':
    k = 1000  # 1m = 1000px
    paper('n_mirror_front', 'mirror_front', '#c02a35', 560, 520, 52)
    paper('n_blue_front', 'blue_front', '#f3c83a', 600, 500, 56, tone='#22426b')
    paper('n_black_front', 'black_front', '#2a1f2c', 460, 420, 58)
    paper('n_cream_front', 'cream_front', '#b8436a', 480, 520, 58, tone='#fdeeea')
    paper('n_perfume_front', 'perfume_front', '#e9bd55', 640, 720, 54, tone='#3b2430')
    for n, c, px, dk in (('blue_back', '#fff0a0', 84, '#1d3a52'), ('mirror_back', '#a8242f', 92, '#f6e3c8'), ('black_back', '#fbf3e4', 68, '#0c0810'), ('cream_back', '#b8436a', 78, '#f8e8d8'), ('perfume_back', '#fbeccf', 64, '#2a1418')):
        decal('d_' + n, n, c, 740, 950, px, dark=dk)
    for n, t, c in (('push', '押', '#7e2a40'), ('pull', '引', '#7e2a40')):
        im = Image.new('RGBA', (270, 180), '#fff6e6'); d = ImageDraw.Draw(im); d.rounded_rectangle((10, 10, 260, 170), 16, outline='#c8953f', width=7)
        d.text((135, 92), t, font=ImageFont.truetype(F, 118), fill=c, anchor='mm'); im.convert('RGB').save(f'{OUT}/p_{n}.jpg', quality=92)
    # 看板・ガラスの金文字・さいごの扉の銀文字
    decal('d_glass_front_L', 'glass_front_L', '#f0c55a', 640, 460, 74, dark='#4a2c10'); decal('d_glass_front_R', 'glass_front_R', '#f0c55a', 640, 460, 74, dark='#4a2c10')
    decal('d_glass_back_L', 'glass_back_L', '#f0c55a', 640, 460, 82, dark='#4a2c10'); decal('d_glass_back_R', 'glass_back_R', '#f0c55a', 640, 460, 82, dark='#4a2c10')
    decal('d_last_front', 'last_front', '#e6e4ea', 960, 680, 72, dark='#1c0a16')
    b = Image.open(OUT + '/board.jpg').convert('RGBA').resize((1280, 854)); L = T['board']['text'].split('／'); y = 200
    for l, px, c in zip(L, (92, 118, 84, 168), ('#fff3dc', '#ffffff', '#f0c55a', '#f7cf62')):
        for col, off in (('#2a0c1c', 5), (c, 0)): b.alpha_composite(ink(1280, 300, [l], col, px), (off, y - 150 + off))
        y += {92: 132, 118: 128, 84: 158, 168: 0}[px]
    b.convert('RGB').save(OUT + '/n_board.jpg', quality=92)
    print('ok')
