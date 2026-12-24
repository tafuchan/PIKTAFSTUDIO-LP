"""鉄砲の部屋（sc05）。python3 room_gun.py OUT [--look 名前 幅 高さ | --bake | --meta]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit, random, re
import numpy as np
from skimage import measure
from PIL import Image
random.seed(5)
A = np.array
L, H, BZ = 5.6, 3.3, 3.12
X0, X1 = -1.35, 1.30
PTS = [(X0, 0), (X1, 0), (X1, L), (X0, L)]
DW, DH, EX = .95, 2.15, -.40


# ---------- この部屋だけの質感の絵（元の絵の色を変えて作る） ----------
def _noise(n, k, seed):
    r = np.random.default_rng(seed); out = np.zeros((n, n))
    for o, w in ((k, .5), (k * 2, .3), (k * 4, .2)):
        g = r.random((o, o)); g = np.pad(g, ((0, 1), (0, 1)), 'wrap'); y = np.linspace(0, o, n, endpoint=False); i = y.astype(int); f = y - i; f = f * f * (3 - 2 * f)
        a = g[i][:, i]; b = g[i + 1][:, i]; c = g[i][:, i + 1]; d = g[i + 1][:, i + 1]; fy = f[:, None]; fx = f[None]
        out += w * ((a * (1 - fy) + b * fy) * (1 - fx) + (c * (1 - fy) + d * fy) * fx)
    return out


def make_tex(force=False):
    ld = lambda f: np.asarray(Image.open(f'{TEX}/{f}').convert('RGB').resize((1024, 1024)), np.float32) / 255
    hx = lambda h: A([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    def sv(n, a, q=92): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{TEX}/{n}.jpg', quality=q)
    def tone(src, dark, mid, light, gain=1.):          # 明るさのむらを残して、3つの色のあいだに置きなおす
        a = ld(src); l = a @ A([.3, .59, .11]); l = np.clip((l - np.percentile(l, 1)) / (np.percentile(l, 99) - np.percentile(l, 1)), 0, 1)[..., None] ** gain
        return np.where(l < .5, hx(dark) + (hx(mid) - hx(dark)) * l * 2, hx(mid) + (hx(light) - hx(mid)) * (l * 2 - 1)), l
    todo = lambda n: force or not os.path.exists(f'{TEX}/{n}.jpg')
    if todo('gun_plum'): a, _ = tone('m_darkwood.jpg', '#5a3440', '#865058', '#ac6d66'); sv('gun_plum', a)
    if todo('gun_plum_edge'):
        a, _ = tone('m_darkwood.jpg', '#643a46', '#935c5e', '#b9806c'); n = _noise(1024, 14, 3)[..., None]; k = np.clip((n - .585) / .08, 0, 1); sv('gun_plum_edge', a * (1 - k) + (hx('#d9a071') * (.85 + .3 * _noise(1024, 40, 9)[..., None])) * k)
    if todo('gun_lacquer'):                                 # 絵の黒漆: 縦の筆あとに、茶とすみれ色の映りこみ
        st = lambda k, seed: np.asarray(Image.fromarray((_noise(1024, k, seed)[:72] * 255).astype(np.uint8)).resize((1024, 1024), Image.BICUBIC), np.float32) / 255; st2 = lambda k, seed: np.minimum(1, .5 * st(k, seed) + .5 * np.roll(st(k, seed)[::-1], 0, 0))
        a = np.broadcast_to(hx('#0d080b'), (1024, 1024, 3)).copy(); big = _noise(1024, 4, 41)
        for col, k, seed, th, am in (('#2b1d1d', 26, 51, .54, .7), ('#2a2540', 22, 52, .57, .7), ('#5e4029', 44, 53, .66, .7), ('#9c8a88', 50, 54, .70, .6)): m = np.clip((st2(k, seed) - th + (big - .5) * .45) / .06, 0, 1)[..., None] * am; a = a * (1 - m) + hx(col) * m
        sv('gun_lacquer', a)
    if todo('gun_lacquer_edge'):
        a = ld('m_lacquer.jpg') + .03; n = _noise(1024, 16, 7)[..., None]; k = np.clip((n - .54) / .08, 0, 1); sv('gun_lacquer_edge', a * (1 - k) + (hx('#b07a45') * (.7 + .6 * _noise(1024, 44, 5)[..., None])) * k)
    if todo('gun_wall'):                                    # 絵にあわせて、明るい縞を桃色によせ、筆のかすれを足す
        a = ld('wall_2.jpg'); l = a @ A([.3, .59, .11]); sat = a.max(-1) - a.min(-1); fw = np.clip((.092 - sat) / .02, 0, 1) * np.clip((l - .80) / .05, 0, 1); k = np.clip((l - .67) / .11, 0, 1); br_ = np.repeat(_noise(1024, 30, 12)[:64], 16, 0); br_ = (_noise(1024, 30, 12) * .5 + br_ * .5)
        c = hx('#c49acb') + (hx('#e6bfdb') - hx('#c49acb')) * k[..., None]; c = c + (hx('#f3cdc6') - c) * (np.clip((br_ - .48) / .14, 0, 1) * k * .6)[..., None]; c = c * (1 + (l - np.where(k > .5, .79, .68))[..., None] * .5); sv('gun_wall', c * (1 - fw[..., None]) + np.clip(a * A([1.03, 1.01, .94]), 0, 1) * fw[..., None])
    if todo('gun_floor'):
        a = ld('floor_check.jpg'); l = a @ A([.3, .59, .11]); sat = a.max(-1) - a.min(-1); k = np.clip((sat - .12) / .08, 0, 1)[..., None]; cream = hx('#f4d9b0') * (1 + (l[..., None] - .945) * 1.5); pink = hx('#dd8f9b') * (1 + (l[..., None] - .645) * 1.3); v = _noise(1024, 10, 31)[..., None]; sv('gun_floor', (cream * (1 - k) + pink * k) * (.94 + .12 * v))
    if force or not os.path.exists(f'{TEX}/gun_lace.png'):
        a = np.asarray(Image.open(f'{TEX}/lace.png').convert('RGBA'), np.float32) / 255; al = a[..., 3]; from scipy.ndimage import gaussian_filter as gf
        g = np.clip(al * .97 + gf(al, 5, mode='wrap') * .42, 0, 1); g = np.maximum(g, .30); c = hx('#f3d9bd') + (hx('#fff6e6') - hx('#f3d9bd')) * al[..., None]; Image.fromarray((np.dstack([c, g]) * 255).astype(np.uint8)).save(f'{TEX}/gun_lace.png')
    if todo('gun_rail'): a, _ = tone('m_darkwood.jpg', '#66332a', '#965144', '#bf7c60'); sv('gun_rail', a)
    if todo('gun_felt_grey'): a, _ = tone('m_felt.jpg', '#5e4c4c', '#8a736d', '#b8a092'); sv('gun_felt_grey', a)
    if todo('gun_wool_blue'): a, _ = tone('m_tweed.jpg', '#4a5468', '#74819a', '#a6adb8'); sv('gun_wool_blue', a)
    if todo('gun_leather_dark'): a, _ = tone('m_leather.jpg', '#33222a', '#523640', '#7a5552'); sv('gun_leather_dark', a)
    if todo('gun_leather_dust'):
        a, _ = tone('m_leather.jpg', '#5c4e50', '#85756f', '#ac9e92'); n = _noise(1024, 6, 21)[..., None]; sv('gun_leather_dust', a * .8 + hx('#a59689') * (.2 + .25 * (n - .5)))
    if todo('gun_rifle'):
        im = Image.open(os.path.dirname(ph.model('bolt_action_rifle_7_62')) + '/textures/bolt_action_rifle_7_62_diff_1k.jpg').convert('RGB')
        from PIL import ImageFilter, ImageEnhance
        im = im.filter(ImageFilter.ModeFilter(7)).filter(ImageFilter.GaussianBlur(.6)); im = ImageEnhance.Color(im).enhance(1.25); b = np.asarray(im, np.float32) / 255; b = b ** .82; s = b.max(-1) - b.min(-1); m = (s < .10)[..., None]
        sv('gun_rifle', np.where(m, b * A([.98, .92, 1.10]) + .02, b * A([1.02, .92, .90])))
    LI = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4); GA = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 0) ** (1 / 2.4) - .055)
    for n, src, c in (('gun_boot_red', 'm_leather', '#a8705c'), ('gun_belt', 'm_leather', '#c08a70'), ('gun_felt_brown', 'm_felt', '#d2c6b8'), ('gun_tweed', 'm_tweed', '#d3d2c4')):   # 紳士の服と同じ色
        if todo(n): sv(n, GA(LI(ld(src + '.jpg')) * LI(hx(c))))
    if todo('gun_bg_day'): Image.open('/tmp/claude-0/s/811223654967/scratchpad/codeximg/gun_bg_day2.png').convert('RGB').save(f'{TEX}/gun_bg_day.jpg', quality=92)
    if force or not os.path.exists(f'{TEX}/d_claw.png'):
        N = 512; yy, xx = np.mgrid[0:N, 0:N] / N; rgb = np.zeros((N, N, 3)); al = np.zeros((N, N)); r = np.random.default_rng(4); n1 = _noise(N, 60, 1); n2 = _noise(N, 24, 2)
        for i, (cx, ln, wd) in enumerate(((.20, .62, .017), (.40, .80, .024), (.60, .84, .026), (.80, .58, .016))):
            t = (yy - (.5 - ln / 2)) / ln; x = cx + .035 * np.sin(t * 2.2 + i) - .03 * (t - .5); w = wd * np.clip(np.sin(np.clip(t, 0, 1) * np.pi) ** .55 * (1.15 - .5 * t), 0, 9) * (.65 + .7 * n2); d = (xx - x + .012 * (n1 - .5)); ok = (t > 0) & (t < 1)
            g = np.clip((w - np.abs(d)) / .004, 0, 1) * ok; e = np.clip((w * 1.0 + .010 * n1 - np.abs(d - .006)) / .004, 0, 1) * ok * .75
            rgb = np.where((g > .25)[..., None], (hx('#4a2433') * (1 - .55 * np.clip(-d / np.maximum(w, 1e-4), -1, 1)[..., None] * .6)) , np.where(((e > al) & (g <= .25))[..., None], hx('#fff1dc'), rgb)); al = np.maximum(al, np.maximum(g, e))
        Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255).astype(np.uint8)).save(f'{TEX}/d_claw.png')


make_tex('--tex' in sys.argv)
reset()
wp = mat('wall', 'gun_wall', size=1.45, rough=.9)
pw = mat('plum', 'gun_plum', size=.8, rough=.42); pe = mat('plum_edge', 'gun_plum_edge', size=.8, rough=.4)
bk = mat('lacquer', 'gun_lacquer', size=.9, rough=.13); INFO['lacquer']['env'] = 2.4; be = mat('lacquer_edge', 'gun_lacquer_edge', size=.7, rough=.3)
rw = mat('rail', 'gun_rail', size=.6, rough=.36)
pl = mat('plaster', 'm_plaster', size=1.6, rough=.95)
cw = mat('cream', 'm_creamwood', size=.9, rough=.48)
br = mat('brass', 'm_gold', size=.35, rough=.3)
fl = mat('floor', 'gun_floor', size=.68, rough=.24)
lace = mat('lace', alpha='gun_lace', rough=.95)
glass = mat('shade', color='#ffe6c0', rough=.35, emit='#ffd39a', emit_strength=.55, two_sided=True)
bulb = mat('bulb', color='#fff4dc', emit='#fff0cf', emit_strength=5)
hole = mat('hole', color='#120c10', rough=1)
tiem = mat('tiecloth', color='#b2606c', rough=.85)
feltg = mat('felt_grey', 'gun_felt_grey', size=.30, rough=1); feltb = mat('felt_brown', 'gun_felt_brown', size=.35, rough=1)
band_g = mat('band_brown', color='#7a4a48', rough=.8); band_p = mat('band_plum', color='#7a2f42', rough=.7)
wool = mat('wool_blue', 'gun_wool_blue', size=.34, rough=1); tweed = mat('tweed', 'gun_tweed', size=.34, rough=1)
lining = mat('lining', color='#5a3a48', rough=.7)
boot_h = mat('boot_red', 'gun_boot_red', size=.5, rough=.48); boot_y = mat('boot_dark', 'gun_leather_dark', size=.35, rough=.4)
dust = mat('boot_dust', 'gun_leather_dust', size=.30, rough=.95); sole = mat('sole', color='#3c2c30', rough=.9); lace_s = mat('strings', color='#cbb79c', rough=1)
belt_l = mat('belt', 'gun_belt', size=.35, rough=.4); bfelt = mat('blockfelt', color='#8d5a78', rough=1)
rifle_m = mat('rifle', 'gun_rifle', size=1, rough=.38)
plate_a = img_mat('plate_push', 'p_push.jpg', .3); plate_b = img_mat('plate_pull', 'p_pull.jpg', .3)


# ---------- 小道具 ----------
def wear(objs, edge, keep=.985):
    """角の面取りだけ、色のはげた質感にする（壁の向きがまっすぐな箱に使う）"""
    for o in objs:
        me = o.data
        if edge.name not in me.materials: me.materials.append(edge)
        k = list(me.materials).index(edge)
        for p in me.polygons:
            if max(abs(c) for c in p.normal) < keep: p.material_index = k
    return objs


def casing(name, M, x0, x1, h, prof, m, edge=None, worn=()):
    """扉まわりの額縁（留め継ぎ）。prof=[(外へ, 手前へ)...]"""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); s = m['size']; rows = [[(x0 - d, y, 0) for d, y in prof], [(x0 - d, y, h + d) for d, y in prof], [(x1 + d, y, h + d) for d, y in prof], [(x1 + d, y, 0) for d, y in prof]]
    acc = [0]
    for a, b in zip(prof, prof[1:]): acc.append(acc[-1] + math.dist(a, b))
    for i in range(3):
        ax = 0 if i == 1 else 2
        for k in range(len(prof) - 1):
            c = (rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]); f = bm.faces.new([bm.verts.new(q) for q in c]); f.normal_update()
            if f.normal.y < -1e-4 or (abs(f.normal.y) < 1e-4 and f.normal.dot(Vector(((-1, 0, 0), (0, 0, 1), (1, 0, 0))[i])) * (prof[k][1] - prof[k + 1][1]) < 0): f.normal_flip()
            for lp in f.loops: q = lp.vert.co; kk = k if min((q - Vector(rows[j][k])).length for j in (i, i + 1)) < 1e-6 else k + 1; lp[uvl].uv = (acc[kk] / s + i * .37, q[ax] / s)
            if k in worn: f.material_index = 1
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    o = kit._obj(name, bm, m, M, uv=None)
    if edge: o.data.materials.append(edge)
    o.data.set_sharp_from_angle(angle=math.radians(30)); return o


def lathe_worn(name, prof, worn, m, edge, M, steps=20):
    """worn: 色のはげる輪（prof の区間番号）"""
    o = lathe(name, prof, m, M, steps); o.data.materials.append(edge); zs = [(min(prof[i][1], prof[i + 1][1]), max(prof[i][1], prof[i + 1][1])) for i in worn]; inv = M.inverted()
    for p in o.data.polygons:
        z = (inv @ p.center).z
        if any(a < z < b for a, b in zs): p.material_index = 1
    return o


def _place(o, M): o.data.transform(M); return o


# ---------- 距離関数で作る布や革（gent.py と同じ作り方） ----------
def sm(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -sm(-a, -b, k)
def ell(p, c, r): q = (p - A(c)) / A(r); k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / A(r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def seg_t(p, a, b): a, b = A(a), A(b); d = b - a; return np.clip(((p - a) @ d) / (d @ d), 0, 1)
def cap(p, a, b, ra, rb): t = seg_t(p, a, b); q = p - (A(a) + t[..., None] * (A(b) - A(a))); return np.linalg.norm(q, axis=-1) - (ra + (rb - ra) * t)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def grad(f, p, e=1.2e-3): g = np.stack([f(p + A(d) * e) - f(p - A(d) * e) for d in ((1, 0, 0), (0, 1, 0), (0, 0, 1))], -1); return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)


def sdf(name, f, lo, hi, h, target, m, uv=None):
    ax = [np.arange(l, u + h, h) for l, u in zip(lo, hi)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).astype(np.float32)
    v, t, _, _ = measure.marching_cubes(f(G.reshape(-1, 3)).reshape(G.shape[:3]), 0, spacing=(h,) * 3); v = v + A(lo)
    for _ in range(2): v = v - np.clip(f(v), -h, h)[:, None] * grad(f, v) * .8
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if len(t) > target: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = target / len(t); apply(o)
    me = o.data; c = me.polygons[0]; me.materials.append(m)
    vol = sum(p.area * p.center.dot(p.normal) for p in list(me.polygons)[::7])
    if vol < 0: me.flip_normals()
    for p in me.polygons: p.use_smooth = True
    if uv: uv_fn(o, uv, m['size'])
    else: uv_world(o, m['size'])
    return o


def uv_fn(o, fn, size):
    """fn(頂点の配列)->(u,v, 一周の長さ)。継ぎ目をまたぐ面は一周ぶん足す"""
    me = o.data; v = A([p.co[:] for p in me.vertices]); u, w, per = fn(v); l = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        vi = [me.loops[i].vertex_index for i in p.loop_indices]; q = [u[i] for i in vi]; P = max(per[i] for i in vi)
        if max(q) - min(q) > P / 2: q = [a + P if a < 0 else a for a in q]
        for li, a, i in zip(p.loop_indices, q, vi): l.data[li].uv = (a / size, w[i] / size)


def hitf(f, o, d, n=90):
    p = A(o, float).copy(); d = A(d, float); d = d / np.linalg.norm(d, axis=-1, keepdims=True)
    for _ in range(n): p = p + d * np.clip(f(p), -.02, .05)[..., None] * .8
    return p


def patch(name, f, fn, nu, nv, h, m, frm=(0, -1, 0), thick=.007):
    """面にそって貼る布。fn(u,v)->(x,z)。ふちは面に沈む"""
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); X, Z = fn(u, v); o = np.stack([X, np.zeros_like(X), Z], -1).reshape(-1, 3) + A(frm) * .3
    p = hitf(f, o, np.broadcast_to(-A(frm, float), o.shape)); n = grad(f, p); p = p + n * h
    q = lambda i, j: i * (nv + 1) + j; F = [(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)) for i in range(nu) for j in range(nv)]
    m0 = sum(float(np.dot(np.cross(p[k[1]] - p[k[0]], p[k[2]] - p[k[0]]), n[k[0]])) for k in F)      # 向きは面ぜんたいの多数決で
    if m0 < 0: F = [k[::-1] for k in F]
    k = len(p); ring = [q(i, 0) for i in range(nu)] + [q(nu, j) for j in range(nv)] + [q(i, nv) for i in range(nu, 0, -1)] + [q(0, j) for j in range(nv, 0, -1)]
    P = np.vstack([p, (p - n * thick)[ring]]); R = len(ring); fl_ = m0 >= 0
    for i in range(R): e = (ring[i], ring[(i + 1) % R], k + (i + 1) % R, k + i); F.append(e[::-1] if fl_ else e)
    me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], F); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(m)
    for g in me.polygons: g.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(55)); uv_world(ob, m['size']); return ob


def frame_at(f, x, z, frm=(0, -1, 0)):
    p = hitf(f, A([[x, 0, z]]) + A(frm) * .3, A([-A(frm, float)]))[0]; n = grad(f, p[None])[0]; s = np.cross((0, 0, 1.), n); s /= np.linalg.norm(s); up = np.cross(n, s)
    return Matrix(((s[0], up[0], n[0], p[0]), (s[1], up[1], n[1], p[1]), (s[2], up[2], n[2], p[2]), (0, 0, 0, 1)))


# ---------- 帽子 ----------
def rotx(p, c, deg): a = math.radians(deg); q = p - A(c); r = q.copy(); r[..., 1] = q[..., 1] * math.cos(a) + q[..., 2] * math.sin(a); r[..., 2] = -q[..., 1] * math.sin(a) + q[..., 2] * math.cos(a); return r + A(c)
def hat_shape(kind):
    """原点 = つばの高さの中心、上が +Z、前が -Y"""
    his = kind == 'his'; HR, RB, TP, TOP = (.150, .232, .030, .143) if his else (.146, .238, .044, .152)
    def f(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; r = np.sqrt((x / .95) ** 2 + (y / 1.07) ** 2); a = np.arctan2(x, -y); t = np.clip(z / .14, 0, 1); R = HR - TP * t ** 1.4
        if his: top = TOP - .030 * np.exp(-(x / .030) ** 2) * ss(.13, .0, np.abs(y)) - .10 * np.maximum(0, -y - .02) ** 1.2
        else: top = TOP - .042 * np.exp(-(x / .034) ** 2) * ss(.12, .02, np.abs(y + .005)) - .28 * np.maximum(0, -y - .01) ** 1.3 + .004 * np.sin(5 * a + 9 * y)
        c = smax(r - R, z - top, .022)
        pin = (.013 if his else .021) * np.exp(-((np.abs(x) - .066) / .034) ** 2 - ((y + .080) / .045) ** 2 - ((z - .108) / .048) ** 2) * (1 if his else ss(.050, .080, z)); c = c + pin + (0 if his else .0035 * np.sin(7 * a + z * 40) * ss(.055, .10, z))
        s = np.abs(np.sin(a)); zb = -.10 * np.maximum(0, r - .15) * (1 - .9 * s) + .34 * np.maximum(0, r - .16) * s ** 2 * .55 + .18 * np.maximum(0, r - .165) * (np.cos(a) < -.2) + (0 if his else .010 * np.sin(3 * a + .7) * ss(.15, .24, r))
        b = smax(np.abs(z - zb) - .0045, r - RB - .006 * np.cos(2 * a) - (0 if his else .004 * np.sin(9 * a)), .006); d = sm(smax(c, -.010 - z, .01), b, .012)
        return smax(d, -np.maximum(r - (R - .012), z - .056), .006)
    def band(p): x, y, z = p[..., 0], p[..., 1], p[..., 2]; r = np.sqrt((x / .95) ** 2 + (y / 1.07) ** 2); R = HR - TP * np.clip(z / .14, 0, 1) ** 1.4; return smax(np.abs(r - R - .002) - .004, np.abs(z - .028) - (.019 if his else .021), .003)
    return f, band, HR


def hat(name, kind, felt, ribbon):
    f, band, HR = hat_shape(kind); o = [sdf(name, f, (-.27, -.29, -.05), (.27, .30, .20), .0062, 2900, felt), sdf(name + 'b', band, (-.19, -.20, -.01), (.19, .20, .07), .0048, 700, ribbon)]
    o = join(name, o); return o, HR * 1.07 - .012


# ---------- 外套（原点 = えり首の掛けひも。前が -Y、壁が +Y） ----------
KD = A([-.045, 0, .05, .11, .19, .33, .60, .93]); KX = A([.066, .080, .112, .148, .168, .180, .190, .204]); KY = A([.036, .042, .050, .060, .070, .076, .084, .092]); KB = A([.045, .050, .054, .060, .078, .088, .088, .088])
def coat(name, m, seed, ln, double):
    r_ = random.Random(seed); ph1, ph2, ph3 = (r_.random() * 6 for _ in range(3))
    def prm(z): d = -z; return np.interp(d, KD, KX), np.interp(d, KD, KY), np.interp(d, KD, KB)
    def body(p, fold=1.):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; rx, ry, bk_ = prm(z); cy = bk_ - ry; t = np.clip(-z / ln, 0, 1.05); th = np.arctan2(x / rx, -(y - cy) / ry); r = np.hypot(x / rx, (y - cy) / ry); fr = ss(-.1, .5, np.cos(th))
        sw = th + .25 * t * np.sin(ph3); w = 1 + fold * fr * ((.022 + .13 * t) * np.cos(8 * sw + ph1) + (.014 + .09 * t) * np.cos(13 * sw + ph2 + 2 * z) + .012 * np.cos(21 * sw))
        dr = fold * .0034 * np.sin((np.abs(x) * 1.5 - z * .7) * 2 * np.pi / .095 + ph2) * ss(.05, .10, -z) * (1 - ss(.24, .40, -z)) * fr      # 掛けひもから斜めに引かれるしわ
        d = (r / w - 1) * np.minimum(rx, ry) * .92 + dr
        d = d - .0055 * ss(-.009, .009, x - .020 - .02 * np.sin(z * 5 + ph1)) * ss(.24, .30, -z) * fr                                      # 右前が上に重なる
        gap = .044 * np.clip((z + .27) / .27, 0, 1.2) ** .8; d = smax(d, np.minimum(gap - np.abs(x), (cy - .012 - y)), .006)                 # えり元の開き
        hem = -ln + .012 * np.cos(3 * th + ph2) + .010 * np.cos(7 * th + ph1); d = smax(d, hem - z, .008); d = smax(d, z - .020 + .7 * np.maximum(0, -(y - .02)), .012)
        return d
    base = lambda p: body(p)
    uvb = lambda v: (lambda rx, ry, b: (np.arctan2(v[:, 0] / rx, -(v[:, 1] - (b - ry)) / ry) * .135, v[:, 2], np.full(len(v), .135 * 2 * np.pi)))(*prm(v[:, 2]))
    o = [sdf(name, body, (-.29, -.16, -ln - .05), (.29, .13, .05), .0072, 3100, m, uvb)]; o[0].data.materials.append(lining); me = o[0].data
    for p in me.polygons:
        x, y, z = p.center
        if z > -.28 and abs(x) < .050 * max(0, (z + .27) / .27) ** .8 + .001 and y > float(np.interp(-z, KD, KB) - np.interp(-z, KD, KY)) - .020: p.material_index = 1
    # そで
    for s in (1, -1):
        a, b, c = A((s * .148, .018, -.140)), A((s * (.222 + .008 * s), -.012, -.40)), A((s * (.205 - .012 * s), -.040, -.655 - .02 * s)); u1, u2 = b - a, c - b
        def slv(p, a=a, b=b, c=c, s=s):
            t1, t2 = seg_t(p, a, b), seg_t(p, b, c); an = np.arctan2(p[..., 0] - a[0], p[..., 1]); q = p * A((1, 1.12, 1)); k = A((1, 1.12, 1)); d = sm(cap(q, a * k, b * k, .063, .056), cap(q, b * k, c * k, .056, .053), .03)
            d = d + .0045 * np.sin(17 * t1 + 1.6 * an + ph1 + s) * ss(.6, 1, t1) * (1 - ss(.0, .3, t2)) + .0040 * np.sin(15 * t2 + 1.4 * an + ph2) * ss(.02, .2, t2) * (1 - ss(.3, .7, t2)) + (.003 + .003 * t2) * np.cos(3 * an + ph3 + 2 * t1) + .002 * np.cos(7 * an + ph1)
            e = ((p - c) @ u2) / np.linalg.norm(u2); return smax(d, e, .008)
        uvs = lambda v, a=a: (np.arctan2(v[:, 0] - np.interp(-v[:, 2], (.15, .40, .66), (a[0], s * .225, s * .205)), -(v[:, 1] - np.interp(-v[:, 2], (.15, .40, .66), (.02, -.012, -.04)))) * .058, v[:, 2], np.full(len(v), .058 * 2 * np.pi))
        o.append(sdf(name + 's', slv, tuple(np.minimum(np.minimum(a, b), c) - .085), tuple(np.maximum(np.maximum(a, b), c) + .085), .0066, 850, m, uvs))
        cf = c - u2 / np.linalg.norm(u2) * .075                                              # そで口の折りかえしとボタン
        fm = (s * .35, -1, 0); K = frame_at(slv, cf[0], cf[2], (0, -1, 0)); o.append(lathe('b', [(.0001, .006), (.007, .0055), (.0095, .003), (.0095, -.001)], br, K, 10))
    # えりと胸の折りかえし
    for s in (1, -1):
        wd = .092 if double else .078
        o.append(patch(name + 'lap', base, lambda u, v, s=s: (s * ((.050 * v ** .8 + .003) + wd * np.sin(np.clip(v * 1.18, 0, 1) * np.pi / 2) * v ** .5 * u * (1 - .15 * u * (v > .85))), -.268 + .205 * v + .018 * u * v), 6, 10, .010, m))
        o.append(patch(name + 'col', base, lambda u, v, s=s: (s * (.036 + .020 * (1 - v) + .074 * u * (1.0 - .2 * v)), -.070 - .012 * u + (.070 - .040 * u) * v), 6, 5, .014, m))
    def coll(p): x, y, z = p[..., 0], p[..., 1], p[..., 2]; r = np.sqrt((x / 1.25) ** 2 + ((y - .010) / .82) ** 2) - (.064 - .14 * z); d = smax(np.abs(r) - .0055, np.abs(z + .010) - .030, .006); return smax(d, -(y + .028 + .3 * np.abs(x)) * 1., .008)
    o.append(sdf(name + 'cb', coll, (-.13, -.07, -.06), (.13, .09, .04), .0055, 560, m))
    o.append(tube('loop', [(-.020, .034, .000), (-.013, .024, .009), (0, .020, .012), (.013, .024, .009), (.020, .034, .000)], .0028, lining))
    # ポケットのふた・ボタン
    for s in (1, -1): o.append(patch(name + 'fl', base, lambda u, v, s=s: (s * .100 + (u - .5) * .084, -.600 + .044 * v - .006 * np.sin(u * np.pi)), 6, 3, .010, m))
    bts = [(x, z) for z in (-.300, -.400, -.500) + ((-.600,) if not double else ()) for x in ((-.036, .072) if double else (.040,))]
    for x, z in bts: o.append(lathe('b', [(.0001, .009), (.007, .0085), (.011, .0055), (.0135, .004), (.0135, -.002)], br if not double else lining, frame_at(base, x, z) @ Matrix.Translation((0, 0, .003)), 12))
    return join(name, o, (0, 0, 0))


# ---------- 靴 ----------
def tall_boot(p):                                 # 紳士の長靴（gent.py の boot と同じ形。中は空）
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; s = cap(p, (0, .012, .47), (0, .02, .30), .081, .082); s = sm(s, cap(p, (0, .02, .30), (0, .026, .115), .080, .058), .03)
    s = s + (.0045 * np.exp(-((z - .145) / .055) ** 2) + .002 * np.exp(-((z - .30) / .05) ** 2)) * np.sin(z * 2 * np.pi / .034 + 1.5 * np.sin(np.arctan2(y, x)))
    f = sm(ell(p, (0, .025, .055), (.052, .066, .062)), ell(p, (.004, -.095, .040), (.060, .098, .050)), .05); f = sm(f, ell(p, (.006, -.150, .038), (.053, .056, .040)), .03)
    d = smax(sm(s, f, .035), z - .468, .006); r = np.hypot(x, y - .012) - .084; d = np.minimum(d, smax(np.abs(r) - .006, np.abs(z - .460) - .009, .004))
    return smax(smax(d, .012 - z, .004), -np.maximum(cap(p, (0, .012, .60), (0, .02, .33), .075, .070), -1), .005)
def flat(p, w=1., ln=1.): q = p * A((1 / w, 1 / ln, 0)); return sm(ell(q, (.004, -.095, 0), (.066, .112, .5)), ell(q, (0, .03, 0), (.055, .068, .5)), .05)
def sole_of(p, w=1., ln=1., hh=.024): z = p[..., 2]; return np.minimum(smax(flat(p, w, ln), np.abs(z - .009) - .008, .003), smax(ell(p * A((1 / w, 1 / ln, 0)), (0, .042, 0), (.052, .052, .5)), np.abs(z - hh / 2) - hh / 2, .003))
def low_shoe(top, w=1., ln=1., front=.0):          # 編み上げ・短靴。top=はき口の高さ
    def f(p):
        q = p * A((1 / w, 1 / ln, 1)); x, y, z = q[..., 0], q[..., 1], q[..., 2]
        d = sm(ell(q, (0, .025, .055), (.050, .064, .060)), ell(q, (.004, -.095, .038), (.057, .098, .046)), .05); d = sm(d, ell(q, (.006, -.150, .036), (.051, .054, .036)), .03)
        s = cap(q, (0, .030, .05), (0, .026, max(.075, top)), .054, .050 + .06 * max(0, top - .1)); d = sm(d, s + .003 * np.sin(z * 210 + x * 40) * ss(.07, .1, z), .030)
        d = smax(d, z - top - .30 * np.clip(y, -.05, .05) * .6 + front * np.clip(-y - .02, 0, .1), .005); d = smax(d, .012 - z, .004)
        return smax(d, -np.maximum(cap(q, (0, .028, top + .12), (0, .026, max(.055, top * .45)), .046, .042), -1), .005)
    return f


def lace_up(f, zs, m, w=1., ln=1.):               # 靴ひも
    o = []
    for k, (y, z) in enumerate(zs):
        for s in (1, -1):
            pts = []
            for i in range(4):
                u = i / 3; x = s * (.020 - .040 * u) * w; yy = y * ln - .010 * u * ln; g = hitf(f, A([[x, yy, .30]]), A([(0, .42, -1.)]))[0] if z is None else hitf(f, A([[x, -.25, z + .008 * u]]), A([(0, 1., -.12)]))[0]; n = grad(f, g[None])[0]; pts.append(tuple(g + n * .0022))
            o.append(tube('lc', pts, .0016, m, res=4))
    return o


def shoe(name, kind, m, tris, w=1., ln=1., M=I4, laces=True):
    top = {'ankle': .150, 'derby': .088, 'pump': .070}[kind]; f = low_shoe(top, w, ln, {'pump': .35}.get(kind, 0)); hh = .034 if kind == 'pump' else .024
    o = [sdf(name, f, (-.075 * w, -.225 * ln, 0), (.08 * w, .105 * ln, top + .04), .0058, tris, m), sdf(name + 'so', lambda p: sole_of(p, w, ln, hh) if kind != 'pump' else smax(flat(p, w, ln), np.abs(p[..., 2] - .010) - .006, .003), (-.08 * w, -.23 * ln, -.004), (.085 * w, .115 * ln, .04), .006, max(110, tris // 4), sole)]
    if laces and kind != 'pump': o += lace_up(f, [(z, None) for z in (((-.205, -.180, -.155, -.130, -.105) if tris > 600 else (-.205, -.168, -.130)) if kind == 'ankle' else (-.195, -.160))], lace_s, w, ln)
    o = join(name, o); o.data.transform(M); return o


# ---------- 窓の布 ----------
def drape(name, wall, xo, sgn, z0, z1, zt, top=.50, waist=.115, low=.25, nu=22, nv=58, size=.60):
    """外がわ xo を軸に、ひもの高さ zt でしぼった布。sgn=内がわの向き"""
    tk = (z1 - zt) / (z1 - z0); cloth = .82; rn = random.Random(name); ph1, ph2 = rn.random() * 6, rn.random() * 6
    def fn(u, v):
        t = 1 - v
        if t < tk: s = t / tk; W = waist + (top - waist) * (1 - s ** 1.9) ** 1.05; xs = .035 * s ** 2
        else: s = (t - tk) / (1 - tk); W = waist + (low - waist) * math.sin(min(1, s * 1.15) * math.pi / 2) ** .9; xs = .035 * (1 - s) ** 1.5 - .02 * s
        g = 1 - W / cloth; n = 5.5; a = .012 + .030 * g * (.55 if abs(t - tk) < .02 else 1); ang = u * n * 2 * math.pi + .5 * math.sin(4 * t + ph1)
        edge = .010 * abs(math.sin(v * nv * math.pi / 2)) if u > .999 else 0
        x = xo + sgn * (xs + W * u + edge + .010 * math.sin(ang * .5 + ph2) * g)
        y = .105 + .058 * ss(.55, .80, t) + a * math.sin(ang) + .3 * a * math.sin(2.1 * ang + 3 * t + ph2)
        z = z0 + (z1 - z0) * v - (.020 * math.sin(ang * .5) * t * t) - (.014 * abs(math.sin(u * nu * math.pi / 2)) if v < .001 else 0) - .05 * u * ss(.7, 1, t)
        return (x, float(y), float(z))
    return surface(name, fn, nu, nv, lace, wall.M, uvsize=(cloth / size, (z1 - z0) / size))


def valance(name, wall, x0, x1, z0, z1, size=.60, nu=72):
    n = 11; fn = lambda u, v: (x0 + (x1 - x0) * u, .135 + .014 * math.sin(u * n * 2 * math.pi) * (1.3 - .5 * v), z0 + (z1 - z0) * v - (.022 * abs(math.sin(u * nu * math.pi / 6)) if v < .01 else 0))
    return surface(name, fn, nu, 4, lace, wall.M, uvsize=((x1 - x0) * 1.5 / size, (z1 - z0) / size))


def tassel_tie(wall, xo, sgn, zt):
    """しぼったひもと房"""
    K = wall.M; cx = xo + sgn * (.035 + .058); o = []
    for dz, r in ((.012, .0125), (-.010, .0125)): o.append(tube('tie', [(cx + .074 * math.cos(a), .128 + .052 * math.sin(a), zt + dz + .010 * math.cos(a) * -sgn) for a in [k * math.pi / 7 for k in range(14)]], r, tiem, K, 6, True))
    o.append(tube('tieb', [(xo + sgn * .035, .004, zt + .012), (xo + sgn * .030, .05, zt + .006), (xo + sgn * .035, .100, zt)], .008, tiem, K, 6)); kx = cx + sgn * .030; ky = .186
    o.append(lathe('knot', [(.0001, .024), (.016, .018), (.022, .002), (.016, -.016), (.0001, -.022)], tiem, K @ Matrix.Translation((kx, ky, zt)), 12))
    for i, (dx, ln) in enumerate(((-.022, .150), (.024, .190))):
        x = kx + dx; o.append(tube('cord', [(kx, ky, zt - .01), (kx + dx * .8, ky + .004, zt - .04), (x, ky, zt - ln + .085)], .0045, tiem, K, 4)); prof = [(.0001, .092), (.011, .088), (.015, .076), (.010, .064), (.013, .060), (.017, .030), (.023, 0), (.0001, .002)]
        o.append(lathe('tas', prof, tiem, K @ Matrix.Translation((x, ky, zt - ln)), 16, ripple=lambda a, t: 1 + (.10 * math.cos(a * 8) if t > .55 else 0)))
    return o


# ========== 部屋 ==========
wB, wR, wF, wL = room_poly(PTS, H)
S = []
fx = EX - X0; bx = X1
wF.hole(fx - DW / 2, fx + DW / 2, 0, DH); wB.hole(bx - DW / 2, bx + DW / 2, 0, DH)
WIN = ((1.5, 2.5), (3.7, 4.7)); WZ = (.95, 2.55)
for a, b in WIN: wL.hole(a, b, *WZ)
for n, w, e in zip('BRFL', (wB, wR, wF, wL), (.123, 0, .150, 0)):
    S.append(w.skin('wall' + n, wp)); op = w.open; w.open = [(a - e, b + e, c, d) if c < .5 else (a, b, c, d) for a, b, c, d in op]; S += wear(w.wainscot('ws' + n, pw, panel=.44), pe); w.open = op      # 腰板は扉の枠の手前で止める
S.append(slab('floor', PTS, 0, fl)); S.append(slab('ceil', PTS, H, pl, up=False))
S.append(box('sillF', EX - DW / 2 - .02, EX + DW / 2 + .02, L - .005, L + .17, -.01, .006, bk, .003, grain='x')); S.append(box('sillB', -DW / 2 - .02, DW / 2 + .02, -.17, .005, -.01, .006, pw, .003, grain='x'))
# 梁（井の字）と柱
bm_ = []
for n, c in (('l', (X0, X0 + .13, 0, L)), ('r', (X1 - .13, X1, 0, L)), ('a', (-.50, -.39, 0, L)), ('b', (.34, .45, 0, L))): bm_.append(box('beam' + n, *c, BZ, H, pw, .008, grain='y'))
for i, y in enumerate((.065, 1.2, 2.4, 3.6, 4.8, L - .065)): bm_.append(box(f'beamx{i}', X0, X1, y - .065, y + .065, BZ + (.005 if 0 < i < 5 else -.007), H, pw, .008, grain='x'))
for i, y in enumerate((3.1,)):
    bm_.append(box('post', X0, X0 + .10, y - .07, y + .07, 0, BZ + .02, pw, .010, grain='z')); bm_.append(box('postb', X0, X0 + .125, y - .085, y + .085, 0, .24, pw, .010, grain='z')); bm_.append(box('postc', X0, X0 + .125, y - .085, y + .085, BZ - .07, BZ, pw, .010, grain='z'))
for i, (x, y) in enumerate(((X0, L), (X1, L), (X0, 0), (X1, 0))): sx, sy = (1 if x < 0 else -1), (1 if y < 1 else -1); bm_.append(box(f'corner{i}', min(x, x + sx * .035), max(x, x + sx * .035), min(y, y + sy * .035), max(y, y + sy * .035), .92, BZ + .03, pw, .006, grain='z'))
S += wear(bm_, pe)
# 扉の枠: 正面は黒い漆のくり形、うしろは木
PROF = [(0, -.005), (0, .020), (.006, .026), (.020, .026), (.026, .032), (.050, .032), (.062, .044), (.066, .048), (.074, .048), (.080, .042), (.110, .042), (.118, .054), (.124, .060), (.146, .060), (.152, .054), (.152, 0)]
S.append(casing('tF', wF.M, fx - DW / 2, fx + DW / 2, DH, PROF, bk, be, (1, 3, 6, 8, 11, 13)))
jm = lambda n, w, c, m: [box(n + 'jl', c - DW / 2 - .02, c - DW / 2, -.16, .002, 0, DH, m, 0, w.M, 'z'), box(n + 'jr', c + DW / 2, c + DW / 2 + .02, -.16, .002, 0, DH, m, 0, w.M, 'z'), box(n + 'jt', c - DW / 2 - .02, c + DW / 2 + .02, -.16, .002, DH, DH + .02, m, 0, w.M, 'x')]
S += jm('tF', wF, fx, bk); S += wear(door_trim('tB', wB, bx - DW / 2, bx + DW / 2, DH, pw, w=.125), pe)


def plate(M_, y_, t, x, m, face): return card('pl', .09, .06, m, M_ @ Matrix.Translation((x, y_ + face * (t / 2 + .003), 1.19)) @ (I4 if face > 0 else Matrix.Rotation(math.pi, 4, 'Z')))


def black_door(name, wall, x0, x1, h, t=.045, y=-.06):
    """大きな鏡板1枚の下に2枚。金具と蝶番の位置は kit.panel_door と同じ"""
    M = wall.M; r = []; g = .004; a, b, top = x0 + g, x1 - g, h - g; st = .11
    B = lambda s, *c, gr='z', bv=.004: r.append(box(name + s, *c, bk, bv, M, gr)); f = lambda k: (y - t / 2 + k, y + t / 2 - k)
    B('sl', a, a + st, *f(0), .008, top); B('sr', b - st, b, *f(0), .008, top)
    for i, (z0, z1) in enumerate(((.008, .20), (.80, .97), (1.98, top))): B(f'r{i}', a + st, b - st, *f(0), z0, z1, gr='x')
    c = (a + b) / 2; B('m', c - st / 2, c + st / 2, *f(0), .20, .80)
    for q, (l, e, z0, z1) in enumerate(((a + st, b - st, .97, 1.98), (a + st, c - st / 2, .20, .80), (c + st / 2, b - st, .20, .80))):
        B(f'p{q}', l, e, y - .006, y + .006, z0, z1, bv=0)
        for d, k, w in ((0, .004, .014), (.014, .010, .012)):                             # 鏡板のまわりの二段のくり形
            for s_, c4 in enumerate(((l + d, e - d, z0 + d, z0 + d + w), (l + d, e - d, z1 - d - w, z1 - d), (l + d, l + d + w, z0 + d, z1 - d), (e - d - w, e - d, z0 + d, z1 - d))): B(f'k{q}{s_}{d}', c4[0], c4[1], *f(k), c4[2], c4[3], gr='x' if s_ < 2 else 'z', bv=.003)
        m = .058; B(f'q{q}', l + m, e - m, *f(.008), z0 + m, z1 - m, bv=.012)
    wear(r, be); kx = b - .055
    for sd in (1, -1):
        yy = y + sd * t / 2; r.append(box(name + f'pl{sd}', kx - .028, kx + .028, min(yy, yy + sd * .006), max(yy, yy + sd * .006), .92, 1.12, br, .002, M)); K = M @ Matrix.Translation((kx, yy, 1.05)) @ Matrix.Rotation(-sd * math.pi / 2, 4, 'X')
        r.append(lathe(name + f'kn{sd}', [(0.0001, .062), (.018, .06), (.027, .048), (.028, .04), (.02, .028), (.011, .022), (.011, .006), (.02, .004), (.02, 0)], br, K, 20)); r.append(lathe(name + f'kh{sd}', [(.0001, .003), (.006, .003), (.006, 0)], hole, M @ Matrix.Translation((kx, yy + sd * .006, .965)) @ Matrix.Rotation(-sd * math.pi / 2, 4, 'X'), 12))
    for hz in (.25, 1.1, h - .3): r.append(tube(name + f'hg{hz}', [(a, y + t / 2 + .004, hz - .05), (a, y + t / 2 + .004, hz + .05)], .008, br, M))
    r.append(plate(M, y, t, x1 - .055, plate_a, 1)); return join(name, r, M @ Vector((a, y, 0)))


door_next = black_door('door_next', wF, fx - DW / 2, fx + DW / 2, DH)
NM = wF.M @ Matrix.Translation((fx, -.0375 + .003, 1.53))
note = [card('gun_note', .45, .411, img_mat('note', 'n_black_front.jpg', .9), NM, curl=lambda u, v: .003 + .030 * max(0, u - .62) ** 1.5 * max(0, .38 - v) ** 1.2 * 12 + .003 * math.sin(u * 7) * (1 - v), nu=14, nv=14)]
note += [lathe('pin', [(.0001, .010), (.007, .0085), (.011, .005), (.011, .001)], br, NM @ Matrix.Translation((sx * .200, .002, sz * .182)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 14) for sx, sz in ((-1, 1), (1, 1), (-1, -1), (1, -1))]
note = join('gun_note', note)
back = Wall((X0, 0), (X1, 0), H); bo = -X0
door_prev = panel_door('door_prev', back, bo - DW / 2, bo + DW / 2, DH, cw, br, back_plain=True, y=.06, hinge='l')
def sink_bars(o, d=.0015):
    """額縁の縦の棒をわずかに沈めて、四すみで横の棒と面が重ならないようにする"""
    bm = bmesh.new(); bm.from_mesh(o.data); seen = set(); hit = 0
    for v0 in bm.verts:
        if v0 in seen: continue
        q = [v0]; seen.add(v0); isl = []
        while q:
            v = q.pop(); isl.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w not in seen: seen.add(w); q.append(w)
        c = A([v.co[:] for v in isl]); e_ = c.max(0) - c.min(0)
        if .020 < e_[0] < .032 and e_[2] > .5 and e_[1] < .02:
            for v in isl: v.co.y -= d
            hit += 1
    bm.to_mesh(o.data); bm.free(); print('bars', hit)


sink_bars(door_prev)
dec = [card('mirror_back', .70, .90, img_mat('decal_mirror_back', 'd_mirror_back.png', .6, alpha=True), wB.M @ Matrix.Translation((bx, -.06 + .0225 + .0095, 1.525)))]
dec.append(card('pull', .075, .05, plate_b, wB.M @ Matrix.Translation((bx - DW / 2 + .047, -.06 + .0225 + .006, 1.18)))); dec = join('gun_backtext', dec)

# 窓と布
CUR = []; ZT = 1.20
for i, (a, b) in enumerate(WIN):
    w_ = window(f'win{i}', wL, a, b, *WZ, pw, cols=2, rows=4, depth=.16); low = [o for o in w_ if o.name == f'win{i}h1']; w_ = [o for o in w_ if o not in low]; [bpy.data.objects.remove(o) for o in low]; S += wear(w_, pe); S += rod(f'rod{i}', wL, a - .20, b + .20, 2.80, br, y=.105)
    c1 = drape(f'gun_curtain_{i * 2 + 1}', wL, a - .16, 1, .70, 2.79, ZT); c2 = drape(f'gun_curtain_{i * 2 + 2}', wL, b + .16, -1, .70, 2.79, ZT)
    va = valance('val', wL, a - .17, b + .17, 2.56, 2.82)
    for o in (c1, c2, va):                                                                 # 表を窓の外へ向ける（外の光がすけて見えるように焼く）
        if sum(q.normal.x * q.area for q in o.data.polygons) > 0: o.data.flip_normals()
    c1 = join(f'gun_curtain_{i * 2 + 1}', [c1, va]); CUR += [c1, c2]; S += tassel_tie(wL, a - .16, 1, ZT) + tassel_tie(wL, b + .16, -1, ZT)
def backdrop(cx, cy, R, half, z0, z1, u0, u1, m):
    """窓をぐるりと囲む弓なりの景色。上下の余りは端の色をのばす"""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); N = 28; rows = ((z0 - 1.6, 0), (z0, 0), (z1, 1), (z1 + 2.4, 1)); g = []
    for i in range(N + 1): a = -half + 2 * half * i / N; g.append([bm.verts.new((cx - R * math.cos(a), cy + R * math.sin(a), z)) for z, _ in rows])
    for i in range(N):
        for j in range(3):
            f = bm.faces.new((g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j])); f.normal_update()
            if f.normal.x < 0: f.normal_flip()
            for lp in f.loops: k = min(range(N + 1), key=lambda k: (lp.vert.co - g[k][0].co).to_2d().length); v = [w for z, w in rows if abs(z - lp.vert.co.z) < 1e-5][0]; lp[uvl].uv = (u0 + (u1 - u0) * k / N, .002 + v * .996)
    return kit._obj('backdrop', bm, m, uv=None)


bg = backdrop(-.45, 3.1, 3.0, math.radians(68), -.35, 4.25, .02, .98, img_mat('backdrop', 'gun_bg_day.jpg', 1, emit=1.))

# ランプ
LX, LY = 0., 3.6
lo, sh, bl = lamp('lamp', 0, 0, 0, br, glass, bulb, drop=.585, r=.215); 
for v in sh.data.vertices:                                                                 # 花びら形のすそ
    q_ = math.hypot(v.co.x, v.co.y) / .215; a = math.atan2(v.co.y, v.co.x); c = abs(math.cos(a * 5)); k = max(0, (q_ - .45) / .55); v.co.z -= .030 * k * k * (c ** .7 - .6); w = 1 - .05 * k * (1 - c) ** 3 * 2; v.co.x *= w; v.co.y *= w
lo.append(lathe('lring', [(.0001, -.500), (.020, -.500), (.034, -.512), (.052, -.560), (.060, -.578), (.056, -.590)], br, I4, 24)); 
for o in lo:                                                                               # 鎖の輪は細かすぎるので間引く
    if re.match(r'lampc\d', o.name): d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .5; apply(o)
lampo = join('gun_lamp', lo + [sh, bl]); lampo.location = (LX, LY, BZ - .004)

# 長椅子（黒い漆の台）
BX0, BX1, BY0, BY1, BT = .65, 1.25, 3.10, 5.30, .78
b_ = [box('btop', BX0, BX1, BY0, BY1, BT - .038, BT, bk, .010, grain='y', seg=3), box('btop2', BX0 + .02, BX1 - .02, BY0 + .02, BY1 - .02, BT - .052, BT - .036, bk, .006, grain='y')]
LG = [(x, y) for x in (BX0 + .075, BX1 - .075) for y in (BY0 + .075, BY1 - .075)]
b_ += [box('apf', BX0 + .055, BX0 + .080, BY0 + .10, BY1 - .10, .62, BT - .05, bk, .004, grain='y'), box('apb', BX1 - .080, BX1 - .055, BY0 + .10, BY1 - .10, .62, BT - .05, bk, .004, grain='y'), box('apn', BX0 + .10, BX1 - .10, BY0 + .055, BY0 + .080, .62, BT - .05, bk, .004, grain='x'), box('apr', BX0 + .10, BX1 - .10, BY1 - .080, BY1 - .055, .62, BT - .05, bk, .004, grain='x')]
b_ += [box('apfl', BX0 + .050, BX0 + .080, BY0 + .11, BY1 - .11, .612, .626, bk, .005, grain='y'), box('apnl', BX0 + .11, BX1 - .11, BY0 + .050, BY0 + .080, .612, .626, bk, .005, grain='x')]
LP = [(.028, .600), (.040, .590), (.040, .578), (.026, .568), (.022, .556), (.030, .546), (.039, .520), (.041, .490), (.036, .450), (.027, .400), (.0215, .345), (.0205, .318), (.030, .310), (.036, .300), (.036, .288), (.030, .278), (.024, .270), (.038, .252), (.038, .235)]
for i, (x, y) in enumerate(LG):
    b_.append(box(f'lt{i}', x - .040, x + .040, y - .040, y + .040, .598, BT - .05, bk, .007, grain='z')); b_.append(box(f'lb{i}', x - .036, x + .036, y - .036, y + .036, .0, .238, bk, .007, grain='z'))
wear(b_, be)
for i, (x, y) in enumerate(LG): b_.append(lathe_worn(f'lg{i}', LP, (1, 6, 7, 13, 17), bk, be, Matrix.Translation((x, y, 0)), 16))
st_ = [box('stf', LG[0][0] - .013, LG[0][0] + .013, BY0 + .10, BY1 - .10, .150, .192, bk, .005, grain='y'), box('stb', LG[2][0] - .013, LG[2][0] + .013, BY0 + .10, BY1 - .10, .150, .192, bk, .005, grain='y')] + [box(f'ste{i}', LG[0][0] + .02, LG[2][0] - .02, y - .013, y + .013, .150, .192, bk, .005, grain='x') for i, y in enumerate((BY0 + .075, BY1 - .075))]
S += b_ + wear(st_, be)

# 帽子掛け（右の壁）
RZ, RY0, RY1, RT = 1.75, 3.28, 5.32, .032
hh = .105; nt = [(.0, .045), (.018, .043), (.034, .030), (.045, .012), (.047, .0)]                   # 四すみをえぐった板
q = [(RY0 + .0 + dx, hh - dz) for dx, dz in [(0, .047), (.014, .045), (.030, .036), (.040, .022), (.045, .0)]]
ol = q + [(RY0 + RY1 - x, z) for x, z in q[::-1]] + [(RY0 + RY1 - x, -z) for x, z in q] + [(x, -z) for x, z in q[::-1]]
RM = Matrix.Translation((X1 - RT / 2, 0, RZ)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')                 # x→+Y, y→-X
rail = [extrude('rail', ol, RT, rw, RM, .007, 3, grain='x'), box('railin', RY0 + .07, RY1 - .07, RT / 2 - .002, RT / 2 + .004, -.066, .066, rw, .004, RM, 'x')]; wear(rail[:1], pe); S += rail
HOOK_Y = [3.46 + i * .345 for i in range(6)]; xf = X1 - RT - .004
for i, y in enumerate(HOOK_Y):
    K = Matrix.Translation((xf, y, RZ)); R = Matrix.Rotation(-math.pi / 2, 4, 'Y')
    S.append(lathe('ros', [(.0001, .016), (.010, .015), (.013, .010), (.020, .008), (.025, .005), (.027, 0)], br, K @ R, 18))
    S.append(tube('arm', [(0, 0, 0), (-.022, 0, -.004), (-.045, 0, -.004), (-.062, 0, .006), (-.074, 0, .024), (-.082, 0, .044)], .0068, br, K, 8, radii=[1.25, 1.1, 1, 1, .95, .9]))
    S.append(lathe('ball', [(.0001, .0300), (.0056, .0288), (.0104, .0254), (.0137, .0205), (.0148, .0150), (.0137, .0095), (.0104, .0046), (.0065, .0010), (.0060, -.0100)], br, K @ Matrix.Translation((-.084, 0, .046)) @ Matrix.Rotation(-.35, 4, 'Y'), 12))
    S.append(tube('arm2', [(-.004, 0, -.012), (-.014, 0, -.032), (-.026, 0, -.038), (-.035, 0, -.031)], .0052, br, K, 6)); S.append(lathe('ball2', [(.0001, .010), (.007, .007), (.010, 0), (.007, -.007), (.0001, -.010)], br, K @ Matrix.Translation((-.036, 0, -.026)) @ Matrix.Scale(.8, 4), 12))
HB = lambda i: Vector((xf - .092, HOOK_Y[i], RZ + .075)); HV = lambda i: Vector((xf - .052, HOOK_Y[i], RZ + .006))    # 玉の上（帽子）・腕のくぼみ（外套）

# 床の爪あと
claw = img_mat('decal_claw', 'd_claw.png', .8, alpha=True); cl_ = []
for x, y, s, r in ((-.22, 2.95, .40, 28), (.24, 2.40, .42, 31), (.10, 4.10, .36, 25)): cl_.append(card('claw', s, s * 1.05, claw, Matrix.Translation((x, y, .0025)) @ Matrix.Rotation(math.radians(-r), 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(math.pi, 4, 'Z') ))
claws = join('gun_claws', cl_)
if claws.data.polygons[0].normal.z < 0: claws.data.flip_normals()

# うしろの扉の上の絵
from ornate import picture_frame
PM = wB.M @ Matrix.Translation((bx, .006, 2.725)); S += picture_frame('pf', PM, .66, .48, br); S.append(card('gun_picture', .66, .48, img_mat('pic_2', 'pic_2.jpg', .5), PM @ Matrix.Translation((0, .008, 0))))

# 鉄砲
def rifle():
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=ph.model('bolt_action_rifle_7_62')); new = [o for o in bpy.data.objects if o not in before]; ms = []
    for o in new:
        if o.type == 'MESH' and not any(k in o.name for k in ('scope', 'wrap', 'bullet')): mw = o.matrix_world.copy(); o.parent = None; o.data = o.data.copy(); o.data.transform(mw); o.matrix_world = I4; ms.append(o)
    for o in new:
        if o not in ms: bpy.data.objects.remove(o)
    o = join('gun_yours', ms); me = o.data; me.uv_layers[0].name = 'UVMap'
    for l in list(me.uv_layers)[1:]: me.uv_layers.remove(l)
    for v in me.vertices:                                                                  # 軍用の箱形の弾倉をつぶして、猟銃の形にする
        if -.249 < v.co.x < -.150 and v.co.z < -.004: v.co.z = -.004 + (v.co.z + .004) * .15
    n = sum(len(p.vertices) - 2 for p in me.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 4700 / n); apply(o); me = o.data; me.materials.clear(); me.materials.append(rifle_m)
    for p in me.polygons: p.material_index = 0
    s = 1.1 / 1.231; me.transform(Matrix.Scale(s, 4) @ Matrix.Translation((.10, 0, 0))); me.transform(Matrix.Rotation(math.pi / 2, 4, 'Z')); return o   # 銃口 +Y、原点=つり合いの点


gun = rifle(); gv = A([gun.data.vertices[p.vertices[i]].co.lerp(gun.data.vertices[p.vertices[(i + 1) % len(p.vertices)]].co, k / 12)[:] for p in gun.data.polygons for i in range(len(p.vertices)) for k in range(12)]); under = lambda y, w=.02: float(gv[np.abs(gv[:, 1] - y) < w][:, 2].min()); half = lambda y, z: float(np.abs(gv[(np.abs(gv[:, 1] - y) < .02) & (gv[:, 2] < z)][:, 0]).max())
CY, GX, GZ = 4.13, (.815, 1.005), .935; NY = (-.36, .20)                                             # 台の中心と、受けの位置（鉄砲から見た y）
cr = [box('crb', GX[0] - .075, GX[1] + .075, CY + NY[0] - .05, CY + NY[1] + .05, BT, BT + .020, rw, .006, grain='y')]
for ny in NY:
    zb = GZ + under(ny) - .004; w = half(ny, under(ny) + .05) + .006; x0, x1 = GX[0] - .068, GX[1] + .068; pts = [(x0 + .012, BT + .016), (x1 - .012, BT + .016), (x1, BT + .05)]; zt = zb + .042
    pts += [(x1, zt - .012), (x1 - .012, zt)]
    for gx in GX[::-1]: pts += [(gx + w + .012, zt), (gx + w + .001, zt - .010)] + [(gx + w * math.cos(k * math.pi / 8), zb + w * .55 * (1 - math.sin(k * math.pi / 8)) ) for k in range(9)] + [(gx - w - .001, zt - .010), (gx - w - .012, zt)]
    pts += [(x0 + .012, zt), (x0, zt - .012), (x0, BT + .05)]; cr.append(extrude('crs', pts, .034, rw, Matrix.Translation((0, CY + ny, 0)), .004, 2, grain='x'))
    for gx in GX: ar = [(gx + (w + .0005) * math.cos(k * math.pi / 8), CY + ny, zb + .0015 + w * .55 * (1 - math.sin(k * math.pi / 8))) for k in range(9)]; cr.append(surface('crf', lambda u, v, ar=ar: (ar[round(u * 8)][0], CY + ny + (v - .5) * .042, ar[round(u * 8)][2] + .001), 8, 1, bfelt, thickness=.003))
S += cr
gun.location = (GX[0], CY, GZ); gun2 = bpy.data.objects.new('gun_his', gun.data); bpy.context.scene.collection.objects.link(gun2); gun2.location = (GX[1], CY, GZ)


# 弾をたてる台（穴が6つ）
def cartridge_block(cx, cy, n=6, pit=.046, w=.105, h=.052):
    ln = n * pit; r = .0118; o = [box('cb', cx - w / 2, cx + w / 2, cy - ln / 2 - .018, cy + ln / 2 + .018, BT, BT + h - .006, rw, .006, grain='y')]; bm = bmesh.new(); zt = BT + h; hs = []
    for i in range(n):
        y = cy - ln / 2 + pit * (i + .5); hs.append((cx, y, zt - .030)); N = 24; ci = [bm.verts.new((cx + r * math.cos(k * 2 * math.pi / N), y + r * math.sin(k * 2 * math.pi / N), zt)) for k in range(N)]; lo_ = [bm.verts.new((v.co.x, v.co.y, zt - .034)) for v in ci]; X, Y = w / 2 - .012, pit / 2; sq = []
        for k in range(N): c, s = math.cos(k * 2 * math.pi / N), math.sin(k * 2 * math.pi / N); m = min(X / max(abs(c), 1e-6), Y / max(abs(s), 1e-6)); sq.append(bm.verts.new((cx + c * m, y + s * m, zt)))
        for k in range(N): j = (k + 1) % N; bm.faces.new((ci[k], sq[k], sq[j], ci[j])); f = bm.faces.new((ci[k], ci[j], lo_[j], lo_[k])); f.material_index = 1
        f = bm.faces.new(lo_); f.material_index = 1
    ft = kit._obj('cbf', bm, bfelt); ft.data.materials.append(hole); o.append(ft)
    for s in (-1, 1): o.append(box('cbs', cx + s * (w / 2 - .012) - .003, cx + s * (w / 2 - .012) + .003, cy - ln / 2, cy + ln / 2, zt - .008, zt + .001, bfelt, 0))
    return o, hs


CBX, CBY = .86, 5.00; cb, HOLES = cartridge_block(CBX, CBY); S += cb
RP = [(.0001, 0), (.0100, 0), (.0104, .002), (.0104, .0045), (.0088, .006), (.0092, .008), (.0092, .054), (.0068, .062), (.0066, .068), (.0070, .069), (.0068, .076), (.0050, .086), (.0022, .093), (.0001, .0945)]
rounds = []
for i, h_ in enumerate(HOLES): o = lathe('gun_round_1', RP, br, I4, 14) if not i else rounds[0].copy(); o.name = f'gun_round_{i + 1}'; i and bpy.context.scene.collection.objects.link(o); o.location = h_; rounds.append(o)


# 弾帯（輪にして立てた革の帯。前に弾が6つ）
def belt():
    BL, W, T = .47, .046, .006; a, b = .175, .120; pr = [(-T / 2, -W / 2 + .003), (-T / 2 + .0015, -W / 2), (T / 2 - .0015, -W / 2), (T / 2, -W / 2 + .003), (T / 2, W / 2 - .003), (T / 2 - .0015, W / 2), (-T / 2 + .0015, W / 2), (-T / 2, W / 2 - .003)]; N = 72; bm = bmesh.new(); g = []
    P = lambda t: (b * math.cos(t) * (1 + .03 * math.sin(3 * t)), a * math.sin(t)); acc = 0; uvl = bm.loops.layers.uv.new('UVMap')
    nr = lambda t: (lambda x, y: (x / math.hypot(x, y), y / math.hypot(x, y)))(P(t + .01)[1] - P(t - .01)[1], -(P(t + .01)[0] - P(t - .01)[0]))
    for i in range(N): t = 2 * math.pi * i / N; x, y = P(t); nx, ny = nr(t); g.append([bm.verts.new((x + nx * d, y + ny * d, z + .0016 * math.sin(5 * t))) for d, z in pr])
    for i in range(N):
        for k in range(8):
            f = bm.faces.new((g[i][k], g[(i + 1) % N][k], g[(i + 1) % N][(k + 1) % 8], g[i][(k + 1) % 8]))
            for lp, (u, v) in zip(f.loops, ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))): lp[uvl].uv = (v * .012 / .3, u * .0131 / .3)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); o = [kit._obj('belt', bm, belt_l, uv=None)]; o[0].data.set_sharp_from_angle(angle=math.radians(50)); rr = []
    for i in range(6):                                                                     # 前（-X がわ）に弾と革の輪
        t = math.pi + (i - 2.5) * .205; x, y = P(t); nx, ny = nr(t); c = Vector((x + nx * .0125, y + ny * .0125, 0)); K = Matrix.Translation(c); rr.append(tuple(c + Vector((0, 0, -.036))))
        o.append(lathe('lp', [(.0096, -.017), (.0122, -.018), (.0130, -.015), (.0130, .013), (.0122, .016), (.0096, .015)], belt_l, K, 14))
    t = .35; x, y = P(t); nx, ny = nr(t); K = Matrix(((-ny, nx, 0, x + nx * .006), (nx, ny, 0, y + ny * .006), (0, 0, 1, 0), (0, 0, 0, 1)))                        # バックル
    for c in ((-.026, .026, .023, .029), (-.026, .026, -.029, -.023), (-.026, -.020, -.029, .029), (.020, .026, -.029, .029)): o.append(box('bu', c[0], c[1], -.002, .005, c[2], c[3], br, .002, K))
    o.append(tube('pr', [(-.022, .005, 0), (.024, .006, 0)], .0022, br, K, 4)); o.append(tube('kp', [(.052 + .0 * k, .008 * math.cos(k * math.pi / 6), .028 * math.sin(k * math.pi / 6)) for k in range(12)], .004, belt_l, K, 4, True))
    return join('gun_belt', o, (0, 0, 0)), rr


blt, BR = belt(); BELT = Vector((.875, 3.395, BT + .037)); blt.location = BELT; brs = []
for i, c in enumerate(BR): o = rounds[0].copy(); o.name = f'gun_belt_round_{i + 1}'; bpy.context.scene.collection.objects.link(o); o.location = BELT + Vector(c); brs.append(o)

# 帽子と外套
def hang_hat(name, kind, felt, rib, at, roll, yaw):
    o, r = hat(name, kind, felt, rib); T = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); o.data.transform(Matrix.Rotation(math.radians(roll), 4, 'Z')); o.data.transform(Matrix.Translation((0, -r, -.024))); o.data.transform(Matrix.Rotation(math.radians(-9), 4, 'Y') @ T); o.data.transform(Matrix.Rotation(math.radians(yaw), 4, 'Z')); o.location = at; return o


hat_y = hang_hat('gun_hat_yours', 'yours', feltg, band_g, HB(0), 24, 4); hat_h = hang_hat('gun_hat_his', 'his', feltb, band_p, HB(5), -16, 4)
coat_y = coat('gun_coat_yours', wool, 3, .91, True); coat_h = coat('gun_coat_his', tweed, 8, .88, False)
for o, i in ((coat_y, 1), (coat_h, 4)): o.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z')); o.location = HV(i)

# 靴
F_ = lambda x, y, deg: Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(deg - 90), 4, 'Z')          # つま先を -X（部屋の内）へ
MR = Matrix.Diagonal((-1, 1, 1, 1))
def pair(nl, nr, make, x, y, gap, turn=4):
    l = make(nl); r = l.copy(); r.data = l.data.copy(); r.name = nr; r.data.name = nr; bpy.context.scene.collection.objects.link(r); r.data.transform(MR); r.data.flip_normals(); out = []
    for o, s in ((l, 1), (r, -1)): o.rotation_mode = 'XYZ'; o.location = (x, y + s * gap / 2 * -1, 0); o.rotation_euler = (0, 0, math.radians(-90 + s * turn)); out.append(o)
    return out


sy = pair('gun_shoe_L', 'gun_shoe_R', lambda n: shoe(n, 'ankle', boot_y, 1150), .825, 2.86, .135)
def his_boot(n): return join(n, [sdf(n, tall_boot, (-.10, -.22, 0), (.10, .12, .49), .0066, 1500, boot_h), sdf(n + 'so', sole_of, (-.08, -.23, -.004), (.085, .115, .03), .006, 260, sole)])
sh_ = pair('gun_shoe_his_L', 'gun_shoe_his_R', his_boot, 1.165, 2.83, .196, 3)
KS = (('ankle', 1.02, 1.0), ('derby', .96, .98), ('pump', .82, .84), ('derby', 1.08, 1.08), ('ankle', .74, .72), ('derby', .88, .88), ('ankle', 1.06, 1.06), ('pump', .86, .88), ('derby', .72, .70)); y0, y1 = BY0 + .24, BY1 - .24; tot = sum(k[1] for k in KS); y = y0; proto = {}
for i, (k, w, ln) in enumerate(KS):
    wd = (y1 - y0) * w / tot; c = y + wd / 2; y += wd
    for s in (1, -1):
        if k not in proto: proto[k] = shoe('old_' + k, k, dust, 340)
        o = proto[k].copy(); o.data = proto[k].data.copy(); bpy.context.scene.collection.objects.link(o); zz = {'ankle': 1., 'derby': 1., 'pump': 1.}[k] * (.6 + .4 * ln); o.data.transform(F_(.835 - .02 * ln + random.uniform(-.012, .012), c + s * .050 * w, s * 3 + random.uniform(-4, 4)) @ Matrix.Diagonal((w * s, ln, zz, 1)))
        if s < 0: o.data.flip_normals()
        S.append(o)
for o in proto.values(): bpy.data.objects.remove(o)

# 光
sun = light_sun((.72, .30, -.60), 5.8, (1, .86, .66), .8)
sky = [light_area((X0 - .10, (a + b) / 2, 1.75), (1, 0, -.10), .95, 1.55, 44, (.80, .86, 1)) for a, b in WIN]
day_world = ((.55, .70, 1.), 0.)
blk = mat('block', color='#0a0609', rough=1)
for w, x in ((wF, fx), (wB, bx)): box('block', x - .9, x + .9, -.30, -.17, -.2, 2.6, blk, 0, w.M)
world(*day_world)
pt = light_point(LX, LY, BZ - .585 - .10, 20, (1, .82, .62), .05); fill = light_area((0, 2.2, BZ - .10), (0, 0, -1), 1.6, 3.0, 26, (1, .90, .84))
lampo.visible_shadow = False; bg.visible_shadow = False; bg.visible_diffuse = False
MOV = [note, dec, gun, blt, hat_y, hat_h, coat_y, coat_h, rounds[0]] + sy + sh_ + [claws]; INST = [gun2] + rounds[1:] + brs     # INST は形も光も1つ目と共用
# 影を焼きつけない物
bpy.context.view_layer.update()


def bake_all(st, fixed, mov, out):
    """静止物と動かす物を分けて焼く: 静止物には動く物の影を落とさず、動く物どうし・自分のしわの陰は残す"""
    objs = [st] + fixed + mov; inner = bpy.ops.object.bake; keep = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    import types
    n = [0]
    def two(**k):
        n[0] += 1; hard = [o for o in [st] + fixed if o not in CUR]; every = [st] + INST + fixed + mov
        for grp in (hard, CUR, mov):
            bpy.ops.object.select_all(action='DESELECT')
            for o in grp: o.select_set(True)
            bpy.context.view_layer.objects.active = grp[0]
            for o in every: o.hide_render = (o in mov and grp is not mov) or (grp is CUR and n[0] == 1 and o not in CUR)
            for o in INST: o.hide_render = True
            e = sun.data.energy
            if grp is CUR: sun.data.energy = e * .16; [o.data.flip_normals() for o in CUR if n[0] == 2]      # 布は、すけた昼の光（外がわ）とランプの光（内がわ）
            inner(**k); sun.data.energy = e
            if grp is CUR: [o.data.flip_normals() for o in CUR if n[0] == 2]
        for o in every: o.hide_render = False
    class Ops:                                                                             # kit.bake の中の焼き込みの1行だけを置きかえる
        def __getattr__(s, n): return two if n == 'bake' else getattr(bpy.ops.object, n)
    class O2:
        object = Ops()
        def __getattr__(s, n): return getattr(bpy.ops, n)
    class B2:
        ops = O2()
        def __getattr__(s, n): return getattr(bpy, n)
    kit.bpy = B2()
    q = dict(sizeA=2048, sizeB=1024, samples=(8, 8)) if '--test' in sys.argv else {}
    try: return bake2(objs, out, [sun] + sky, [pt, fill], day_world, **q)
    finally: kit.bpy = bpy


R3 = lambda v: [round(float(c), 3) for c in v]
SPOTS = {'cradle': [.91, CY, BT], 'gun_yours': R3(gun.location), 'gun_his': R3(gun2.location), 'block': [CBX, CBY, BT + .052], **{f'hole_{i + 1}': R3(h) for i, h in enumerate(HOLES)}, 'belt': R3(BELT), **{f'belt_round_{i + 1}': R3(o.location) for i, o in enumerate(brs)}, **{f'hook_{i + 1}': R3(HB(i)) for i in range(6)}, **{f'hook_{i + 1}_coat': R3(HV(i)) for i in range(6)},
         'bench': [.95, 4.2, BT], 'shoes_row': [.82, 4.2, 0], 'shoes_yours': [.825, 2.86, 0], 'shoes_his': [1.165, 2.83, 0], 'claws': [.0, 3.1, 0], 'door_in': [0, 0, 0], 'door_out': [EX, L, 0], 'note': [EX, L - .02, 1.53], 'backtext': [0, 0, 1.525], 'picture': [0, 0, 2.725],
         'you_bench': [.18, 4.0, 0], 'you_block': [.22, 4.85, 0], 'you_hooks': [.22, 3.62, 0], 'you_shoes': [.15, 2.75, 0], 'you_note': [EX, 4.55, 0], 'you_backtext': [0, 2.0, 0], 'gent_bench': [.20, 4.45, 0], 'gent_hooks': [.20, 5.0, 0], 'gent_shoes': [.62, 2.45, 0], 'gent_wait': [-.80, 3.3, 0], 'gent_backtext': [.72, 1.75, 0], 'gent_note': [.18, 4.95, 0]}
META = {'mats': INFO, 'poly': PTS, 'len': L, 'eye': 1.57, 'entry': {'pos': [0, 1.25], 'yaw': 4, 'pitch': -8}, 'boxes': [[.98, y, .36] for y in (3.42, 3.82, 4.22, 4.62, 5.02)] + [[1.0, 2.86, .26]], 'lampPos': [LX, LY, 2.44], 'spots': SPOTS}
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); INFO.pop('block', None)
    poses = {'ref': ((-.1, .15, 1.39), (-.1, 5.6, 1.01), 52), 'entry': ((0, 1.25, 1.57), (.30, 5.5, .97), 75), 'turn': ((0, 2.6, 1.57), (0, 0, 1.85), 75), 'bench': ((.05, 3.55, 1.55), (.95, 4.35, .8), 60), 'near': ((.25, 2.75, 1.4), (.9, 3.7, .85), 55), 'hooks': ((.0, 3.5, 1.5), (1.3, 3.75, 1.35), 55), 'his': ((.0, 4.9, 1.5), (1.3, 5.0, 1.35), 55), 'shoes': ((-.1, 3.2, .9), (.85, 3.5, .1), 60), 'win': ((.9, 2.6, 1.5), (-1.3, 2.3, 1.55), 75), 'door': ((-.4, 4.0, 1.55), (-.4, 5.6, 1.35), 75), 'lamp': ((-.6, 1.9, 1.7), (.05, 3.6, 2.6), 55), 'boots': ((.45, 2.35, .75), (.98, 2.86, .15), 50)}
    print('tris', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in MOV + CUR + [door_next, door_prev, lampo]}, 'static', sum(len(p.vertices) - 2 for o in S for p in o.data.polygons), flush=True)
    if '--count' in sys.argv:
        import collections, re; C = collections.Counter()
        for o in S: C[re.sub(r'[\d.\-]+', '', o.name)[:7]] += sum(len(p.vertices) - 2 for p in o.data.polygons)
        print(C.most_common(28))
    if '--look' in sys.argv:
        i = sys.argv.index('--look'); sm_ = int(os.environ.get('SM', 20))
        for p in sys.argv[i + 1].split(','): render(f'{out}/look_{p}.png', *poses[p][:2], int(sys.argv[i + 2]), int(sys.argv[i + 3]), poses[p][2], sm_)
    if '--meta' in sys.argv: r = json.load(open(out + '/room.json')); r.update(META); json.dump(r, open(out + '/room.json', 'w'))
    if '--bake' in sys.argv:
        t0 = time.time(); fixed = [door_next, door_prev] + CUR + [lampo]; st = join('gun_static', S); cull([st], eye_grid(-1.0, .5, .3, 5.2) + eye_grid(.5, 1.0, .3, 2.6) + [(x, y, .35) for x in (-.6, .2) for y in (1.5, 2.5, 3.5, 4.5)])
        r = bake_all(st, fixed, MOV, out); r.update(id='gun', **META); 
        for me in {o.data for o in [st, bg] + fixed + MOV}:                                # 端数を丸めて、圧縮をききやすくする
            v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); me.vertices.foreach_set('co', np.round(v * 4096) / 4096)
            u = me.uv_layers['UVMap'].data; v = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', v); u.foreach_set('uv', np.round(v * 1024) / 1024); me.update()
        export([st, bg] + INST + fixed + MOV, out + '/room.glb'); json.dump(r, open(out + '/room.json', 'w')); print('total', round(time.time() - t0), 's', flush=True)
