"""鏡の部屋（sc04）。python3 room_mirror.py OUT [--look 名前 幅 高さ | --bake]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import random
random.seed(4)
L, H = 5.2, 3.2
PTS = [(-1.5, 0), (1.5, 0), (1.5, L), (-.2, L), (-1.5, 3.9)]
reset()
wp = mat('wall', 'wall_sage', size=.72, rough=.88)
cw = mat('cream', 'm_creamwood', size=.9, rough=.48)
pl = mat('plaster', 'm_ceiling', size=1.9, rough=.95)
dw = mat('dark', 'm_darkwood', size=.7, rough=.34)
br = mat('brass', 'm_gold', size=.35, rough=.3)
blue = mat('blue', 'm_bluewood', size=.9, rough=.5)
fl = mat('floor', 'floor_check', size=.68, rough=.2)
lace = mat('lace', alpha='lace', rough=.95)
glass = mat('shade', color='#ffe6c0', rough=.35, emit='#ffd39a', emit_strength=.55, two_sided=True)
bulb = mat('bulb', color='#fff4dc', emit='#fff0cf', emit_strength=5)
hole = mat('hole', color='#120c10', rough=1)
iron = mat('iron', color='#3a3238', rough=.45)
coir = mat('coir', 'm_coir', size=.35, rough=1)
bris = mat('bristle', color='#f0dfb4', rough=.8)
plate_a = img_mat('plate_push', 'p_push.jpg', .3); plate_b = img_mat('plate_pull', 'p_pull.jpg', .3)

wB, wR, wF, wD, wL = room_poly(PTS, H)      # うしろ・右・正面・斜め・左
S = []
# 扉の位置（各壁の左端からの距離）。正面 x=+0.60、うしろ x=0
DW, DH = .95, 2.15
fx = .60 - (-.2); wF.hole(fx - DW / 2, fx + DW / 2, 0, DH)
bx = 1.5; wB.hole(bx - DW / 2, bx + DW / 2, 0, DH)
wy = lambda y: L - y                        # 右の壁は奥から手前へ
wR.hole(wy(3.4), wy(1.9), .95, 2.6)
for n, w in zip('BRFDL', (wB, wR, wF, wD, wL)):
    S.append(w.skin('wall' + n, wp)); S += w.wainscot('ws' + n, cw, panel=.5)
S.append(slab('floor', PTS, 0, fl))
S.append(box('sillF', .60 - DW / 2 - .02, .60 + DW / 2 + .02, L - .005, L + .17, -.01, .006, dw, .003, grain='x')); S.append(box('sillB', -DW / 2 - .02, DW / 2 + .02, -.17, .005, -.01, .006, dw, .003, grain='x')); S.append(slab('ceil', PTS, H, pl, up=False))
S.append(crown_poly('crown', PTS, H, cw, .15))
S += door_trim('tF', wF, fx - DW / 2, fx + DW / 2, DH, cw, w=.125) + door_trim('tB', wB, bx - DW / 2, bx + DW / 2, DH, cw, w=.125)


def plate(M_, y_, t, x, m, face):           # 「押」「引」の小さな琺瑯板
    return card('pl', .09, .06, m, M_ @ Matrix.Translation((x, y_ + face * (t / 2 + .003), 1.19)) @ (I4 if face > 0 else Matrix.Rotation(math.pi, 4, 'Z')))


door_next = panel_door('door_next', wF, fx - DW / 2, fx + DW / 2, DH, cw, br, extra=[lambda M_, y_, t: plate(M_, y_, t, fx + DW / 2 - .055, plate_a, 1)])
note = pinned('mirror_note', wF.M, fx, 1.54, .43, .40, img_mat('note', 'n_mirror_front.jpg', .9), br, y=-.035)
note = join('mirror_note', note)
# うしろの扉は青い扉の裏。室内側が平らな書き板なので、表裏を入れかえて作る
back = Wall((-1.5, 0), (1.5, 0), H)          # 反対側から見た同じ壁（+Y が外）
door_prev = panel_door('door_prev', back, bx - DW / 2, bx + DW / 2, DH, blue, br, back_plain=True, y=.06, hinge='l')
dec = [card('blue_back', .70, .90, img_mat('decal_blue_back', 'd_blue_back.png', .6, alpha=True), wB.M @ Matrix.Translation((bx, -.06 + .0225 + .0095, 1.525)))]
dec.append(card('pull', .09, .06, plate_b, wB.M @ Matrix.Translation((bx + DW / 2 - .06, -.06 + .0225 + .006, 1.2))))

# 窓とレース
S += window('win', wR, wy(3.4), wy(1.9), .95, 2.6, cw, cols=3, rows=4, depth=.16)
S += rod('rod', wR, wy(3.78), wy(1.52), 2.84, br, y=.12)
rings = []
for i in range(7):
    for a in (wy(3.70) + i * .085, wy(2.12) + i * .085):
        rings.append(tube('ring', [(a, .12 + .021 * math.cos(k * math.pi / 6), 2.836 + .021 * math.sin(k * math.pi / 6)) for k in range(12)], .003, br, wR.M, 4, True))
S += rings
c1 = curtain('mirror_curtain_1', wR, wy(3.74), wy(3.16), .62, 2.815, lace, y=.12, folds=5, amp=.032, blow=.34, size=.62)
c2 = curtain('mirror_curtain_2', wR, wy(2.16), wy(1.56), .55, 2.815, lace, y=.12, folds=5, amp=.034, size=.62)
bg = card('backdrop', 8.4, 4.2, img_mat('backdrop', 'bg_mirror.jpg', 1, emit=1.), Matrix.Translation((4.4, 4.3, 2.0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))

# ランプ
lo, sh, bl = lamp('lamp', 0, 0, 0, br, glass, bulb, drop=.60, r=.21)
lampo = join('mirror_lamp', lo + [sh, bl]); lampo.data.transform(Matrix.Translation((0, 0, 0))); lampo.location = (.1, 3.6, H)

# 鏡（斜めの壁）
mid = wD.L / 2
MD = wD.M @ Matrix.Translation((mid, 0, 0))
from ornate import oval_mirror
silver = mat('mirrorglass', color='#cfe0d8', rough=.02, metal=1.)
mfr, mgl = oval_mirror('mirror_frame', MD @ Matrix.Translation((0, .004, 1.80)), .335, .505, br, silver)
S.append(mfr)
# 棚とブラシ
S.append(box('shelf', mid - .475, mid + .475, 0, .24, .97, 1.0, dw, .010, wD.M, 'x'))
S.append(box('shelf2', mid - .44, mid + .44, 0, .205, .945, .97, dw, .008, wD.M, 'x'))
sc = [(0, 0), (.185, 0), (.185, -.03), (.165, -.045), (.13, -.055), (.105, -.085), (.095, -.125), (.07, -.165), (.04, -.185), (.03, -.215), (.012, -.235), (0, -.235)]
for x in (mid - .33, mid + .33):
    K = wD.M @ Matrix.Translation((x, 0, .945)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')
    S.append(extrude('brk', sc, .035, dw, K, .005))
    S.append(tube('scr', [(.05 + .026 * (1 - k / 22) * math.cos(k * .62), 0, -.07 + .026 * (1 - k / 22) * math.sin(k * .62)) for k in range(20)], .006, dw, K, 6))


def brush():
    o = []
    head = [(.055 * math.sin(a) * (1 + .1 * math.cos(a)), .075 * -math.cos(a)) for a in [k * 2 * math.pi / 28 for k in range(28)]]
    P = Matrix.Rotation(-math.pi / 2, 4, 'X')
    # 柄は輪郭、頭は楕円。どちらも角を大きく丸める
    n = 26; hd = []
    prof = lambda t: .012 + .005 * math.sin(t * math.pi) + (.008 if t > .9 else 0) * math.sin((t - .9) * 10 * math.pi / 2)
    pts = [(x, z) for x, z in head if z < .058]
    top = [(prof(t), .065 + .22 * t) for t in [k / 12 for k in range(13)]]
    left = [p for p in pts if p[0] <= 0]; right = [p for p in pts if p[0] > 0]
    right.sort(key=lambda p: p[1]); left.sort(key=lambda p: -p[1])
    outl = right + top + [(.008, .292), (-.008, .292)] + [(-x, z) for x, z in top[::-1]] + left
    o.append(extrude('bbody', outl, .022, dw, P, .008, 3))
    pad = [(.046 * math.cos(a), .064 * math.sin(a)) for a in [k * 2 * math.pi / 28 for k in range(28)]]
    o.append(extrude('bpad', pad, .012, mat('pad', color='#b06a4a', rough=.7), Matrix.Translation((0, 0, .015)) @ P, .004, 2))
    bm = bmesh.new()
    for i in range(-6, 7):
        for j in range(-9, 10):
            x, y = i * .0068 + (j % 2) * .0034, j * .0066
            if (x / .042) ** 2 + (y / .06) ** 2 > 1:
                continue
            lx, ly = x * 1.14 + random.uniform(-.002, .002), y * 1.12 + random.uniform(-.002, .002)
            hgt = .046 + random.uniform(-.003, .002) - .008 * ((x / .042) ** 2 + (y / .06) ** 2)
            a = [bm.verts.new((x + .0022 * c, y + .0022 * s, .018)) for c, s in ((1, 0), (0, 1), (-1, 0), (0, -1))]
            b = [bm.verts.new((lx + .0026 * c, ly + .0026 * s, .018 + hgt)) for c, s in ((1, 0), (0, 1), (-1, 0), (0, -1))]
            for q in range(4):
                bm.faces.new((a[q], a[(q + 1) % 4], b[(q + 1) % 4], b[q]))
            bm.faces.new(b)
    import kit
    o.append(kit._obj('bbris', bm, bris, smooth=False))
    return join('mirror_brush', o, (0, 0, 0))


bru = brush()
bru.data.transform(Matrix.Rotation(math.radians(-82), 4, 'Z') @ Matrix.Translation((0, -.08, .011)))
bru.location = wD.M @ Vector((mid + .06, .125, 1.0)); bru.rotation_euler = (0, 0, -math.pi / 4 + math.pi)

# 泥落とし（コイアマットと鉄のスクレーパー）
mt = []
mt.append(box('mat', -.40, .40, -.25, .25, .001, .022, coir, .008))
mt.append(box('matr', -.36, .36, -.21, .21, .02, .028, mat('coir2', 'm_coir', size=.2, rough=1), .004))
matt = join('mirror_mat', mt, (0, 0, 0)); matt.location = (.60, 4.56, 0)
sc_ = [box('scb', -.19, .19, -.006, .006, .10, .135, iron, .002)]
for s in (-1, 1):
    sc_.append(tube('scp', [(s * .19, 0, 0), (s * .19, 0, .13)] + [(s * (.19 + .035 - .035 * math.cos(k * .5)), 0, .135 + .035 * math.sin(k * .5)) for k in range(1, 9)], .008, iron))
    sc_.append(box('scf', s * .19 - .03, s * .19 + .03, -.03, .03, 0, .012, iron, .003))
scr = join('scraper', sc_); scr.data.transform(Matrix.Translation((1.23, 4.75, 0)) @ Matrix.Rotation(math.radians(80), 4, 'Z')); S.append(scr)

# うしろの扉の上の絵
from ornate import picture_frame
PM = wB.M @ Matrix.Translation((bx, .006, 2.735))
S += picture_frame('pf', PM, .66, .48, br)
if os.path.exists(TEX + '/pic_1.jpg'):
    S.append(card('mirror_picture', .66, .48, img_mat('pic_1', 'pic_1.jpg', .5), PM @ Matrix.Translation((0, .008, 0))))

# 光
sun = light_sun((-.40, .90, -.56), 8.0, (1, .85, .64), .8)
sky = light_area((1.62, 2.65, 1.8), (-1, 0, -.12), 1.45, 1.6, 50, (.78, .88, 1))
day_world = ((.55, .70, 1.), 0.)           # 空の光は窓の面光源だけ。部屋の外から光がもれないようにする
black = mat('block', color='#0a0609', rough=1)
for w, x in ((wF, fx), (wB, bx)):          # 扉のうらの目かくし（書き出さない）
    box('block', x - .9, x + .9, -.30, -.17, -.2, 2.6, black, 0, w.M)
world(*day_world)
pt = light_point(.1, 3.6, H - .60 - .10, 17, (1, .82, .62), .05)
fill = light_area((0, 1.9, H - .25), (0, 0, -1), 1.6, 1.6, 12, (1, .90, .82))
lampo.visible_shadow = False
dec = join('mirror_backtext', dec)
for o in (bru, note, dec):                     # 動かす物の影は焼きつけない
    o.visible_shadow = o.visible_diffuse = False
bg.visible_shadow = False; bg.visible_diffuse = False
bpy.context.view_layer.update()

META = {'mats': INFO, 'poly': PTS, 'len': L, 'eye': 1.57, 'entry': {'pos': [0, 1.25], 'yaw': -3, 'pitch': -5},
        'boxes': [[-1.0, 4.35, .33], [1.23, 4.75, .1]], 'lampPos': [.1, 3.6, 2.5]}
if __name__ == '__main__':
    out = sys.argv[1]
    poses = {'ref': ((-.05, .35, 1.5), (.02, 5.2, 1.38), 62), 'entry': ((0, 1.25, 1.57), (-.21, 5.24, 1.22), 75),
             'turn': ((0, 2.0, 1.57), (0, 0, 1.85), 75), 'shelf': ((-.35, 3.75, 1.5), (-.95, 4.6, 1.05), 60), 'mat': ((.5, 3.7, 1.5), (.75, 4.7, 0), 62)}
    if '--look' in sys.argv:
        i = sys.argv.index('--look')
        for p in sys.argv[i + 1].split(','):
            render(f'{out}/look_{p}.png', *poses[p][:2], int(sys.argv[i + 2]), int(sys.argv[i + 3]), poses[p][2], 24)
    if '--meta' in sys.argv:
        r = json.load(open(out + '/room.json')); r.update(META); json.dump(r, open(out + '/room.json', 'w'))
    if '--bake' in sys.argv:
        t0 = time.time()
        movable = [dec, mgl, door_next, door_prev, note, c1, c2, lampo, bru, matt]
        st = join('mirror_static', S)
        cull([st], eye_grid(-1.2, 1.2, .3, 3.7) + eye_grid(-.1, 1.2, 3.9, 4.9))
        r = bake2([st] + movable, out, [sun, sky], [pt, fill], day_world)
        r.update(id='mirror', **META)
        export([st, bg] + movable, out + '/room.glb')
        json.dump(r, open(out + '/room.json', 'w'))
        print('total', round(time.time() - t0), 's', r)
