"""もうひとりの紳士。python3 gent.py OUT [--look 名前,...] [--export]
体・服・顔をなめらかな距離関数で作り、骨の重みも計算でつける。正面は -Y、彼の左手が +X。"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
import numpy as np
from skimage import measure
A = np.array
reset()

# ---------- 距離関数 ----------
def sm(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -sm(-a, -b, k)
def ell(p, c, r):
    q = (p - A(c)) / A(r); k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / A(r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def seg_t(p, a, b): a, b = A(a), A(b); d = b - a; return np.clip(((p - a) @ d) / (d @ d), 0, 1)
def cap(p, a, b, ra, rb, sq=(1, 1, 1)):
    t = seg_t(p, a, b); q = (p - (A(a) + t[..., None] * (A(b) - A(a)))) / A(sq); return np.linalg.norm(q, axis=-1) - (ra + (rb - ra) * t)
def rbx(p, c, h, r): q = np.abs(p - A(c)) - A(h) + r; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rot(p, c, ax, deg):
    a = math.radians(deg); q = p - A(c); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]; r = q.copy(); r[..., i] = q[..., i] * math.cos(a) + q[..., j] * math.sin(a); r[..., j] = -q[..., i] * math.sin(a) + q[..., j] * math.cos(a); return r + A(c)
def mir(p): q = p.copy(); q[..., 0] = np.abs(q[..., 0]); return q

J = dict(hips=(0, .01, .86), spine=(0, .01, 1.0), chest=(0, .01, 1.15), neck=(0, .015, 1.33), head=(0, .01, 1.385), hat=(0, .01, 1.60),
         arm=(.215, .02, 1.245), fore=(.405, .035, 1.055), hand=(.565, .005, .915), fing=(.622, -.005, .857), thumb=(.571, -.028, .888),
         thigh=(.105, .01, .80), shin=(.128, .0, .475), foot=(.135, .02, .095), toe=(.145, -.12, .035))


def torso(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    d = ell(p, (0, .02, 1.17), (.235, .165, .165))
    d = sm(d, ell(p, (0, -.045, .965), (.283, .262, .215)), .10)
    d = sm(d, ell(p, (0, .05, .90), (.262, .205, .16)), .08)
    d = sm(d, ell(p, (0, .02, 1.262), (.165, .105, .065)), .09)
    return d


def sleeve(p, grow=0.):
    q = mir(p); d = cap(q, J['arm'], J['fore'], .083, .072); f = cap(q, J['fore'], tuple(A(J['hand']) + A((-.004, .003, .012))), .070, .058)
    d = sm(d, f, .035); d = sm(d, ell(q, A(J['arm']) + A((-.018, 0, -.012)), (.088, .092, .080)), .03)
    t1 = seg_t(q, J['arm'], J['fore']); t2 = seg_t(q, J['fore'], J['hand'])
    fold = .0045 * np.sin(38 * t1 + 6 * q[..., 1] * 5) * ss(.45, 1, t1) + .005 * np.sin(24 * t2 - 20 * q[..., 1]) * (1 - ss(.1, .75, t2))
    end = ((q - (A(J['hand']) + A((-.002, .002, .006)))) @ (A(J['hand']) - A(J['fore']))) / np.linalg.norm(A(J['hand']) - A(J['fore']))
    return smax(d + fold - grow, end, .010)


def skirt(p):                                   # 上着のすそ
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    t = np.clip((.95 - z) / .27, 0, 1); rx = .272 + .058 * t; ry = .238 + .062 * t; cy = -.018 + .02 * t
    a = np.arctan2(x, -(y - cy)); r = np.sqrt((x / rx) ** 2 + ((y - cy) / ry) ** 2)
    w = 1 + t * (.026 * np.cos(9 * a + .6) + .014 * np.cos(17 * a)); d = (r / w - 1) * .25
    d = np.maximum(d, -(r / w - .90) * .25 * 1.0) if False else d
    # 前の合わせと、うしろの割れ目
    vf = np.abs(x + .012) - .055 * ss(.80, .64, z) * (y < 0); vb = np.abs(x) - .016 * ss(.86, .66, z) * (y > 0)
    d = smax(d, -np.where(y < 0, vf + (z > .80) * 1, 1.), .012) if False else d
    cut = np.where(y < 0, .052 * ss(.835, .655, z) - np.abs(x + .010), np.where(y > 0, .013 * ss(.87, .70, z) - np.abs(x), -1.))
    d = smax(d, cut, .012)
    d = smax(d, .675 + .014 * np.cos(a) - z, .012); return smax(d, z - .97, .02)


def jbody(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    d = torso(p) - .010
    pull = np.exp(-((z - 1.0) / .13) ** 2) * (y < 0)                # ボタンに引っぱられるしわ
    d = d + .0035 * np.sin((z * 1 + np.abs(x) * .55) * 2 * np.pi / .062) * ss(.02, .10, np.abs(x)) * (1 - ss(.12, .26, np.abs(x))) * pull
    d = sm(d, skirt(p), .030)
    belt = np.abs(z - .905); d = d + .012 * np.exp(-(belt / .030) ** 2)
    return d
def jacket(p): return sm(jbody(p), sleeve(p), .028)


def breeches(p):
    q = mir(p); x, y, z = q[..., 0], q[..., 1], q[..., 2]
    d = ell(p, (0, .02, .82), (.235, .205, .13))
    leg = sm(ell(q, (.142, .008, .655), (.142, .155, .170)), ell(q, (.143, .0, .540), (.118, .128, .080)), .05)
    leg = sm(leg, cap(q, (.130, 0, .49), (.130, 0, .455), .072, .068), .03)
    a = np.arctan2(y, x - .135); low = 1 - ss(.50, .72, z)
    leg = leg + .0085 * np.sin(7 * a + 14 * (z - .5)) * low * ss(.450, .50, z) + .004 * np.sin(13 * a) * low * ss(.450, .50, z) + .004 * np.sin(z * 95 + 3 * a) * np.exp(-((z - .51) / .05) ** 2)
    return smax(sm(d, leg, .05), .445 - z, .008)


def boot(p):
    q = mir(p); q = rot(q, (.132, .02, 0), 'z', 9); x, y, z = q[..., 0], q[..., 1], q[..., 2]; c = .132
    s = cap(q, (c, .012, .47), (c, .02, .30), .081, .082); s = sm(s, cap(q, (c, .02, .30), (c, .026, .115), .080, .058), .03)
    s = s + .0045 * np.sin(z * 2 * np.pi / .034 + 1.5 * np.sin(np.arctan2(y, x - c))) * np.exp(-((z - .145) / .055) ** 2)
    f = sm(ell(q, (c, .025, .055), (.052, .066, .062)), ell(q, (c + .004, -.095, .040), (.060, .098, .050)), .05); f = sm(f, ell(q, (c + .006, -.150, .038), (.053, .056, .040)), .03)
    d = sm(s, f, .035); d = smax(d, z - .468, .006)
    d = np.minimum(d, np.maximum(rim(q, c), 1e9 * 0 + np.abs(z - .462) - .008))
    sole = np.maximum(sm(ell(q * A((1, 1, 0)) + A((0, 0, .0)), (c + .004, -.095, 0), (.066, .112, .5)), ell(q * A((1, 1, 0)), (c, .03, 0), (.055, .068, .5)), .05), np.abs(z - .009) - .008)
    heel = np.maximum(ell(q * A((1, 1, 0)), (c, .042, 0), (.052, .052, .5)), np.abs(z - .012) - .013)
    return np.minimum(np.minimum(smax(d, .012 - z, .004), sole), heel)
def rim(q, c): return np.sqrt((q[..., 0] - c) ** 2 + (q[..., 1] - .012) ** 2) - .086


HC = A((0, -.005, 1.515))
def skull(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; q = mir(p)
    d = ell(p, (0, .012, 1.545), (.128, .137, .130))                 # 頭
    d = sm(d, ell(p, (0, -.018, 1.465), (.134, .122, .098)), .05)    # ほおから顎
    d = sm(d, ell(q, (.068, -.070, 1.466), (.066, .062, .056)), .035)
    d = sm(d, ell(p, (0, -.058, 1.402), (.098, .088, .046)), .014)   # 二重あご
    d = sm(d, ell(p, (0, -.112, 1.424), (.034, .026, .022)), .022)   # 顎先
    d = sm(d, ell(p, (0, -.150, 1.488), (.020, .023, .017)), .013)   # 鼻
    d = sm(d, ell(q, (.015, -.134, 1.483), (.012, .013, .011)), .008)
    d = sm(d, cap(p, (0, .015, 1.42), (0, .018, 1.30), .080, .086), .03)
    e = ell(rot(q, (.132, .018, 1.495), 'z', -22), (.137, .020, 1.495), (.013, .025, .036)); e = smax(e, -ell(rot(q, (.132, .018, 1.495), 'z', -22), (.150, .012, 1.498), (.012, .014, .022)), .008)
    return sm(d, e, .010)


def hairf(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    base = sm(ell(p, (0, .018, 1.553), (.139, .148, .139)), ell(p, (0, .070, 1.47), (.108, .080, .070)), .04)
    a = np.arctan2(x - .050, -(y - .03)); st = .0020 * np.sin(a * 26 + 2.5 * np.sin(z * 20)) + .0012 * np.sin(a * 53)
    base = base + st + .010 * np.exp(-((x - .050) / .008) ** 2) * (y < .03) * ss(1.60, 1.66, z)      # 分け目
    u = x - .050                                  # 分け目から左右へ流れる生えぎわ
    lineF = np.where(u < 0, 1.632 - .052 * ss(0, .085, -u) - .55 * np.maximum(0, -u - .150), 1.632 - .036 * ss(0, .050, u) - .55 * np.maximum(0, u - .062))
    lineF = lineF + .0035 * np.sin(a * 23)
    base = base - .011 * np.exp(-((z - lineF - .018) / .020) ** 2) * (y < .0)                 # 前髪のふくらみ
    # 前は生えぎわより上、耳の前に短いもみあげ、うしろは首もとまで
    front = lineF - z; burn = np.maximum(1.488 - z, y + .004); back = np.maximum(1.425 - z, .040 - y); over = 1.535 - z
    keep = np.where(y < -.040, front, np.minimum(np.minimum(np.maximum(front, 0) + front * 0 + over, burn), back))
    d = smax(base, keep, .010)
    return d


HT = math.atan2(J['hand'][0] - J['fore'][0], J['fore'][2] - J['hand'][2])
def hsp(p):                                       # 手は前腕の向きに合わせて傾ける
    q = mir(p); w = A(J['hand']); d = q - w; c, s = math.cos(HT), math.sin(HT); r = d.copy(); r[..., 0] = d[..., 0] * c + d[..., 2] * s; r[..., 2] = -d[..., 0] * s + d[..., 2] * c; return r + w
def handf(p):
    q = hsp(p); w = A(J['hand']); d = sm(ell(q, w + A((.006, -.004, -.040)), (.026, .041, .047)), cap(q, w + A((-.003, .003, .02)), w + A((.002, 0, -.01)), .030, .030), .025)
    for i, (dy, L) in enumerate(((-.030, .058), (-.010, .066), (.011, .062), (.030, .048))):
        a = w + A((.013, dy - .004, -.070)); b = a + A((.004, dy * .16 - .004, -L * .55)); c = b + A((-.010, dy * .06 - .004, -L * .45))
        d = sm(d, np.minimum(cap(q, a, b, .0135, .0125), cap(q, b, c, .0125, .0105)), .007)
    a = w + A((-.006, -.034, -.022)); b = a + A((-.014, -.024, -.030)); d = sm(d, sm(cap(q, a, b, .016, .013), cap(q, b, b + A((.000, -.006, -.024)), .013, .011), .006), .012)
    return d
def cufff(p):
    q = mir(p); a, b = A(J['fore']), A(J['hand']); u = (b - a) / np.linalg.norm(b - a); t = (q - b) @ u; r = np.linalg.norm(q - b - t[..., None] * u, axis=-1); return np.maximum(np.abs(r - .042) - .004, np.abs(t - .010) - .016)


def hatf(p):
    q = rot(p, J['hat'], 'x', -7); x, y, z = q[..., 0], q[..., 1] - .012, q[..., 2]; r = np.sqrt((x / .97) ** 2 + (y / 1.06) ** 2); a = np.arctan2(x, -y)
    t = np.clip((z - 1.622) / .14, 0, 1); R = .150 - .030 * t ** 1.4
    crown = smax(r - R, z - (1.768 - .030 * np.exp(-(x / .030) ** 2) * ss(.13, .0, np.abs(y)) - .10 * np.maximum(0, -y - .02) ** 1.2), .020)
    crown = crown + .013 * np.exp(-((np.abs(x) - .070) / .034) ** 2 - ((y + .080) / .045) ** 2 - ((z - 1.738) / .045) ** 2)
    zb = 1.625 - .10 * np.maximum(0, r - .15) * (1 - .9 * np.abs(np.sin(a))) + .34 * np.maximum(0, r - .16) * np.abs(np.sin(a)) ** 2 * .55 + .30 * np.maximum(0, r - .165) * (np.cos(a) < -.2) * .6
    brim = smax(np.abs(z - zb) - .0045, r - .232 - .006 * np.cos(2 * a), .006)
    d = sm(smax(crown, 1.615 - z, .01), brim, .012)
    return smax(d, -np.maximum(r - (R - .014), z - 1.690), .006)


def collar(p): 
    x, y, z = p[..., 0], p[..., 1] , p[..., 2]; zz = z + .22 * np.minimum(0, y + .02) * -1 * .0; r = np.sqrt((x / 1.02) ** 2 + ((y - .005) / 1.02) ** 2) - (.106 - .10 * (z - 1.325)); return smax(smax(np.abs(r) - .005, z - (1.352 + .10 * y), .004), 1.285 - z, .004)


# ---------- 上着やブーツの下 ----------
def wtop(p): return .915 + .024 * ss(-.10, .16, p[..., 1])          # ズボンの腰の高さ（前は腹の下がり）
def waist(p):
    z = p[..., 2]; d = torso(p) - .006 - .003 * ss(-.052, -.046, z - wtop(p)); return smax(d, z - wtop(p), .005)
def breeches2(p):
    d = breeches(p); return sm(np.maximum(d, p[..., 2] - .93), waist(p), .022)
def shirtb(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; a = np.arctan2(x, -y); u = z - wtop(p)
    d = torso(p) - .003 - .015 * np.exp(-((u - .030) / .030) ** 2)     # ズボンの上へふっくらかぶさる
    d = d + .0046 * np.sin(15 * a + 2.2 * np.sin(5 * a) + 3 * np.sin(z * 30)) * np.exp(-((u - .02) / .050) ** 2)
    d = d + .0032 * np.sin((z + np.abs(x) * .7) * 2 * np.pi / .070) * ss(.05, .14, np.abs(x)) * ss(1.0, 1.08, z) * (1 - ss(1.17, 1.24, z)) * (y < .05)
    d = d + .0040 * np.sin((z * .8 - np.abs(x)) * 2 * np.pi / .085) * ss(.02, .10, y) * ss(1.0, 1.06, z) * (1 - ss(1.20, 1.27, z))
    return smax(d, -.012 - u, .006)
ROLL = .40
def sleeve2(p):                                 # ひじの下までまくった、ゆったりしたそで
    q = mir(p); a, b, h = J['arm'], J['fore'], J['hand']; t2 = seg_t(q, b, h); u = (A(h) - A(b)) / np.linalg.norm(A(h) - A(b)); L = (q - A(b)) @ u / np.linalg.norm(A(h) - A(b))
    d = cap(q, a, b, .080, .073); d = sm(d, cap(q, b, tuple(A(b) + (A(h) - A(b)) * .42), .073, .060), .035); d = sm(d, ell(q, A(a) + A((-.018, 0, -.012)), (.086, .090, .076)), .03)
    t1 = seg_t(q, a, b); d = d + .0055 * np.sin(27 * t1 + 26 * q[..., 1]) * ss(.25, .8, t1) + .004 * np.sin(15 * t1 - 30 * q[..., 1]) * ss(.0, .3, t1) * (1 - ss(.4, .7, t1))
    d = smax(d, (L - ROLL) * .212, .006); r = np.linalg.norm(q - A(b) - (L * .212)[..., None] * u, axis=-1)
    for c, R_, w in ((ROLL - .015, .0650, .013), (ROLL - .115, .0680, .011)): k = np.stack([np.maximum(r - R_ + .008, 0) * 1.0, (L - c) * .212], -1); d = np.minimum(d, sm(np.linalg.norm(k * A((1., .62)), axis=-1) - .0095 - .0012 * np.sin(np.arctan2(q[..., 1], q[..., 2] - q[..., 0]) * 5), d, .002))
    return d
def shirt(p): return sm(shirtb(p), sleeve2(p), .030)
def armf(p):                                    # 手から、まくったそでの中まで
    q = mir(p); w, b = A(J['hand']), A(J['fore']); u = (b - w); m = w + u * .5
    d = sm(cap(q, tuple(w + u * .04), tuple(m), .030, .041), cap(q, tuple(m), tuple(b), .042, .049), .02); return smax(sm(handf(p), d, .016), ((q - b) @ (u / np.linalg.norm(u))) + .075, .004)
def legc(q, c, g=0.): d = sm(cap(q, (c, .012, .47), (c, .018, .30), .064 + g, .062 + g), cap(q, (c, .018, .30), (c, .026, .085), .062 + g, .040 + g), .03); return sm(d, ell(q, (c + .004, .040, .335), (.050 + g, .050 + g, .085)), .03)
def foot(p):
    q = mir(p); q = rot(q, (.132, .02, 0), 'z', 9); z = q[..., 2]; c = .132
    f = sm(ell(q, (c, .040, .040), (.038, .046, .042)), ell(q, (c + .002, -.050, .036), (.047, .088, .036)), .05); f = sm(f, ell(q, (c - .010, -.020, .052), (.030, .070, .040)), .03)
    d = sm(legc(q, c), f, .030)
    for i, (dx, y, r, l) in enumerate(((-.029, -.143, .0185, .026), (-.003, -.146, .0130, .021), (.015, -.139, .0122, .020), (.030, -.129, .0114, .018), (.043, -.115, .0106, .016))): d = sm(d, ell(q, (c + dx, y, r + .003), (r * .92, l, r)), .0065)
    d = sm(d, ell(rot(mir(p), (0, 0, 0), 'z', 0), (-9, 0, 0), (.1, .1, .1)), .001); return smax(smax(d, .003 - z, .008), z - .462, .006)
def sock(p):
    q = mir(p); q = rot(q, (.132, .02, 0), 'z', 9); x, y, z = q[..., 0], q[..., 1], q[..., 2]; c = .132
    f = sm(ell(q, (c, .038, .044), (.045, .054, .048)), ell(q, (c + .003, -.062, .038), (.053, .100, .040)), .05); f = sm(f, ell(q, (c + .003, -.115, .035), (.048, .050, .035)), .03)
    d = sm(legc(q, c, .006), f, .034); d = d + .0042 * np.sin(z * 2 * np.pi / .030 + 1.6 * np.sin(np.arctan2(y, x - c))) * np.exp(-((z - .125) / .045) ** 2)
    k = np.sqrt((x - c) ** 2 + (y - .013) ** 2); d = np.minimum(d, sm(d, np.maximum(np.abs(k - .0705) - .005, np.abs(z - .395) - .024), .006)); return smax(smax(d, .003 - z, .010), z - .462, .006)

# ---------- メッシュ化 ----------
def mesh(f, lo, hi, h, target):
    ax = [np.arange(l, u + h, h) for l, u in zip(lo, hi)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).astype(np.float32)
    v, t, _, _ = measure.marching_cubes(f(G.reshape(-1, 3)).reshape(G.shape[:3]), 0, spacing=(h,) * 3); v = v + A(lo)
    for _ in range(2):                                             # 面に吸いつかせる
        n = grad(f, v); v = v - f(v)[:, None] * n * .9
    me = bpy.data.meshes.new('t'); me.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o)
    if len(t) > target: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = target / len(t); kit.apply(o)
    n = len(o.data.vertices); v = np.empty(n * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); T = [tuple(p.vertices) for p in o.data.polygons]; bpy.data.objects.remove(o)
    return v, T
def grad(f, p, e=1.2e-3): g = np.stack([f(p + A(d) * e) - f(p - A(d) * e) for d in ((1, 0, 0), (0, 1, 0), (0, 0, 1))], -1); return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)
def hitf(f, o, d, n=70):
    """o から d の向きに進んで、面にあたる点"""
    o = A(o, float); p = o.copy(); d = A(d, float); d = d / np.linalg.norm(d, axis=-1, keepdims=True)
    for _ in range(n): p = p + d * np.clip(f(p), -.02, .05)[..., None] * .8
    return p


PARTS = []                                        # (名前, 頂点, 面, 質感, 重み関数, AO係数, 色)
WHOLE = lambda p: np.minimum.reduce([jacket(p), breeches(p), boot(p), skull(p), handf(p), hatf(p), hairf(p)])
WHOLE2 = lambda p: np.minimum.reduce([shirt(p), breeches2(p), sock(p), skull(p), handf(p), hairf(p)])
FEET = lambda p: np.minimum(breeches2(p), foot(p))
GROUP = {**{k: 'coat' for k in ('jacket', 'lapel', 'backcollar', 'placket', 'pocket', 'flap', 'button', 'sb', 'cuffs', 'shirtfront')}, 'hat': 'hat', 'band': 'hat', 'head': 'head', 'hair': 'head', 'collar': 'head', 'point': 'head', 'tie': 'tie', 'breeches': 'breech', 'boots': 'boots', 'hands': 'hands', **{k: 'belt' for k in ('belt', 'buckle', 'round', 'loop', 'pouch', 'pbtn')}}
def add(name, v, T, m, w, col=None, morph=None, g=None, ao=None): PARTS.append(dict(name=name, v=A(v, float), T=T, m=m, w=w, col=col, morph=morph or {}, g='face' if morph else g or GROUP[name], ao=ao or WHOLE))


def patch(f, fn, nu, nv, h, frm=(0, -1, 0), edge=.18):
    """面にそって貼る薄い布・革。fn(u,v)->(x,z) 正面から見た位置。ふちは面に沈む"""
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); X, Z = fn(u, v); o = np.stack([X, np.zeros_like(X), Z], -1).reshape(-1, 3) + A(frm) * .6
    p = hitf(f, o, np.broadcast_to(-A(frm, float), o.shape)); n = grad(f, p); e = np.minimum(np.minimum(u, 1 - u) * nu, np.minimum(v, 1 - v) * nv).reshape(-1); k = np.where(e < .5, -.004, h)
    p = p + n * k[:, None]; q = lambda i, j: i * (nv + 1) + j
    F = [(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)) for i in range(nu) for j in range(nv)]
    a, b, c = p[F[len(F) // 2][0]], p[F[len(F) // 2][1]], p[F[len(F) // 2][2]]
    if np.dot(np.cross(b - a, c - a), n[F[len(F) // 2][0]]) < 0: F = [f_[::-1] for f_ in F]
    return p, F
def ring(f, z, h, hh, n=72, cy=0., frm=0, to=2 * np.pi):
    """胴をひとまわりする帯"""
    th = np.linspace(frm, to, n, endpoint=False); prof = [(-hh, -.003), (-hh * .92, h), (hh * .92, h), (hh, -.003)]; V = []
    for t in th:
        d = A((math.sin(t), -math.cos(t), 0))
        for dz, k in prof: V.append((d, z(t) + dz, k))
    D = A([v[0] for v in V]); o = A([(0, cy, v[1]) for v in V]) + D * .7; p = hitf(f, o, -D); g = grad(f, p); g[:, 2] *= .2; g /= np.linalg.norm(g, axis=1, keepdims=True); p = p + g * A([v[2] for v in V])[:, None]; m = len(prof)
    F = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)]
    return p, F
def obj_vf(o):
    me = o.data; me.transform(o.matrix_world); r = (A([v.co[:] for v in me.vertices]), [tuple(p.vertices) for p in me.polygons]); bpy.data.objects.remove(o); return r
def strap(f, pts, w, h, n=46, lift=None):
    """体にそう帯。pts: [(x,y,z,はりつき 0..1)]。はりつき 0 は宙に浮いたまま（めりこみだけ防ぐ）"""
    P = A(pts, float); m = len(P); t = np.linspace(0, m - 1 - 1e-6, n + 1); i = t.astype(int); u = (t - i)[:, None]; g = lambda k: P[np.clip(i + k, 0, m - 1)]
    C = .5 * (2 * g(0) + (g(1) - g(-1)) * u + (2 * g(-1) - 5 * g(0) + 4 * g(1) - g(2)) * u ** 2 + (3 * g(0) - g(-1) - 3 * g(1) + g(2)) * u ** 3); K = np.clip(C[:, 3], 0, 1); C = C[:, :3]
    def stick(c):
        for _ in range(12): d = f(c) - .0005; c = c - grad(f, c) * (np.where(d < 0, d, d * K))[:, None] * .8
        return c
    C = stick(C)
    for _ in range(3): C[1:-1] = C[1:-1] * .5 + (C[2:] + C[:-2]) * .25; C = stick(C)
    N = grad(f, C); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); S = np.cross(T, N); S /= np.linalg.norm(S, axis=1, keepdims=True); N = np.cross(S, T); V = []
    for a, k in ((-1, -.004), (-.96, h), (0, h * 1.12), (.96, h), (1, -.004)):
        q = C + S * a * w; d = f(q) * K[:, None][:, 0]; q = q - N * np.clip(d, -.02, .02)[:, None]; V.append(q + N * k)
    V = np.stack(V, 1).reshape(-1, 3); F = [(j * 5 + k, j * 5 + k + 1, j * 5 + k + 6, j * 5 + k + 5) for j in range(n) for k in range(4)] + [(j * 5 + 4, j * 5, j * 5 + 5, j * 5 + 9) for j in range(n)]
    a, b, c = V[F[2][0]], V[F[2][1]], V[F[2][2]]
    if np.dot(np.cross(b - a, c - a), N[0]) < 0: F = [q[::-1] for q in F]
    return V, F
def frame_at(f, x, z, frm=(0, -1, 0), roll=0.):
    p = hitf(f, A([[x, 0, z]]) + A(frm) * .6, A([-A(frm, float)]))[0]; n = grad(f, p[None])[0]; up = A((0, 0, 1.)); s = np.cross(up, n); s /= np.linalg.norm(s); up = np.cross(n, s); M = Matrix(((s[0], up[0], n[0], p[0]), (s[1], up[1], n[1], p[1]), (s[2], up[2], n[2], p[2]), (0, 0, 0, 1))); return M @ Matrix.Rotation(roll, 4, 'Z')

# ---------- 骨の重み ----------
def W(p, **k): return k
def mix(p, chain):                               # [(骨, 高さ)...] 上から下へ、高さで切りかえ
    z = p[:, 2]; out = {}; prev = np.ones(len(p)); 
    for i, (b, z0, z1) in enumerate(chain): k = ss(z0, z1, z) if z1 is not None else np.zeros(len(p)); w = prev * k if i < len(chain) - 1 else prev; out[b] = out.get(b, 0) + w; prev = prev - w
    return out
def side(p, d): s = {}; L = p[:, 0] > 0; [s.__setitem__(b + e, w * (L if e == '.L' else ~L)) for b, w in d.items() for e in ('.L', '.R')]; return s
def w_leg(p):
    x = p[:, 0]; z = p[:, 2]; th = 1 - ss(.70, .86, z); sL = ss(-.05, .05, x); sh = 1 - ss(.435, .53, z); return {'hips': 1 - th, 'thigh.L': th * sL * (1 - sh), 'thigh.R': th * (1 - sL) * (1 - sh), 'shin.L': th * sL * sh, 'shin.R': th * (1 - sL) * sh}
def w_boot(p): z = p[:, 2]; f = 1 - ss(.075, .150, z); t = (1 - ss(-.105, -.070, p[:, 1])) * f; return side(p, {'shin': 1 - f, 'foot': f - t, 'toe': t})
def w_body(p):
    z = p[:, 2]; ax = np.abs(p[:, 0]); c = mix(p, [('chest', 1.06, 1.20), ('spine', .90, 1.02), ('hips', 0, None)])
    q = mir(p); a, b, h = A(J['arm']), A(J['fore']), A(J['hand']); u = (b - a) / np.linalg.norm(b - a); s = (q - a) @ u; body = torso(p) - .012; slv = sleeve(p)
    arm = ss(-.050, .070, s) * ss(-.045, .045, jbody(p) - slv); e = seg_t(q, b, h); fo = ss(-.045, .045, (q - b) @ ((h - b) / np.linalg.norm(h - b))) * arm; up = arm - fo
    lo = (1 - ss(.70, .88, z)) * .42 * (1 - arm); sL = ss(-.06, .06, p[:, 0]); out = {k: v * (1 - arm) for k, v in c.items()}; out['hips'] = out['hips'] - np.minimum(lo, out['hips']); lo = np.minimum(lo, 1); out['thigh.L'] = lo * sL; out['thigh.R'] = lo * (1 - sL)
    out.update(side(p, {'arm': up, 'fore': fo})); return out
def w_hand(p):
    q = hsp(p); w = A(J['hand']); th = ss(-.004, .010, -(q[:, 1] - w[1] + .032)) * (1 - ss(w[2] - .02, w[2] + .005, q[:, 2])) * (q[:, 2] > w[2] - .09) * ss(.0, .012, w[0] + .004 - q[:, 0] + .004); fi = (1 - ss(w[2] - .088, w[2] - .062, q[:, 2])) * (1 - th); f = ss(w[2] - .005, w[2] + .03, q[:, 2]) * 0; return side(p, {'hand': 1 - th - fi - f, 'fing': fi, 'thumb': th, 'fore': f})
only = lambda b: (lambda p: {b: np.ones(len(p))})
w_head = lambda p: mix(p, [('head', 1.335, 1.395), ('neck', 1.28, 1.33), ('chest', 0, None)])

# ---------- 組み立て ----------
t0 = time.time()
add('jacket', *mesh(jacket, (-.66, -.36, .64), (.66, .34, 1.37), .0082, 9800), 'tweed', w_body)
add('breeches', *mesh(breeches, (-.30, -.22, .43), (.30, .26, .80), .008, 3300), 'breech', w_leg)
add('boots', *mesh(boot, (-.26, -.25, -.01), (.26, .13, .48), .0062, 4800), 'boot', w_boot)
add('head', *mesh(skull, (-.18, -.19, 1.27), (.18, .17, 1.69), .0052, 8600), 'skin', w_head)
add('hair', *mesh(hairf, (-.17, -.17, 1.39), (.17, .19, 1.71), .0052, 5000), 'hair', only('head'))
add('hands', *mesh(handf, (-.72, -.12, .76), (.72, .07, .97), .0044, 3800), 'skin', w_hand)
add('cuffs', *mesh(cufff, (-.64, -.08, .85), (.64, .09, 1.0), .0044, 800), 'shirt', lambda p: side(p, {'fore': np.ones(len(p))}))
add('hat', *mesh(hatf, (-.27, -.29, 1.57), (.27, .30, 1.81), .0062, 4600), 'felt', only('hat'))
add('collar', *mesh(collar, (-.13, -.13, 1.27), (.13, .13, 1.40), .004, 1000), 'shirt', lambda p: mix(p, [('neck', 1.33, 1.36), ('chest', 0, None)]))
JK = jacket
# 帽子のリボン
hq = lambda p: hatf(p); inv = Matrix.Translation(J['hat']) @ Matrix.Rotation(math.radians(-7) * -1, 4, 'X') @ Matrix.Translation(-Vector(J['hat']))
def band(p): q = rot(p, J['hat'], 'x', -7); x, y, z = q[..., 0], q[..., 1] - .012, q[..., 2]; r = np.sqrt((x / .97) ** 2 + (y / 1.06) ** 2); R = .150 - .030 * np.clip((z - 1.622) / .14, 0, 1) ** 1.4; return smax(np.abs(r - R - .002) - .004, np.abs(z - 1.652) - .020, .003)
add('band', *mesh(band, (-.19, -.21, 1.60), (.19, .22, 1.71), .0048, 1100), 'ribbon', only('hat'))
# シャツの胸もと・ネクタイ
V0 = lambda p: torso(p) - .006
add('shirtfront', *patch(lambda p: torso(p) - .012, lambda u, v: ((u - .5) * (.20 * v + .02), 1.165 + .165 * v), 14, 14, .002), 'shirt', only('chest'))
def tie(p):
    q = p; d = rbx(rot(q, (0, -.142, 1.300), 'x', 18), (0, -.145, 1.298), (.024 , .016, .022), .012) + .0 * q[..., 0]; b = ell(q, (0, -.166, 1.245), (.043, .022, .058)); b = b + .003 * np.sin(q[..., 0] * 190 + 30 * q[..., 2]); c = ell(q, (.004, -.176, 1.190), (.036, .018, .050)); return sm(sm(d, b, .012), c, .02)
add('tie', *mesh(tie, (-.07, -.23, 1.12), (.07, -.09, 1.34), .0045, 1300), 'tie', only('chest'))
for s_ in (1, -1):                                # 折りえりの先
    cl = lambda p: np.minimum(torso(p) - .012, sm(collar(p) - .002, torso(p) - .008, .03))
    add('point', *patch(cl, lambda u, v, s_=s_: (s_ * (.012 + .075 * u + .012 * (1 - v)), 1.352 - (.030 + .050 * (1 - u) ** .8) * (1 - v) + .006 * u), 7, 7, .007), 'shirt', only('chest'))
# えり（ラペル）
for s in (1, -1):
    lap = lambda u, v, s=s: (s * (.012 + (.092 + .055 * np.sin(np.clip(v * 1.25, 0, 1) * np.pi / 2)) * v ** .85 * (.0 + 1) * u * (1 - .35 * (v > .82) * (v - .82) / .18) + (.052 * v) * (1 - u) - .010 * (s < 0) * 0), 1.115 + .205 * v)
    add('lapel', *patch(JK, lap, 9, 16, .010), 'tweed', only('chest'))
    # うしろえり
    th = lambda u, v, s=s: None
def backcollar(p): x, y, z = p[..., 0], p[..., 1], p[..., 2]; r = np.sqrt((x / 1.12) ** 2 + ((y - .015) / 1.0) ** 2) - (.126 + .42 * np.maximum(0, 1.345 - z)); d = smax(np.abs(r) - .007, np.abs(z - 1.325) - .030, .008); return smax(d, -(y + .055 - .25 * np.abs(x) * 0), .010)
add('backcollar', *mesh(backcollar, (-.20, -.10, 1.27), (.20, .20, 1.38), .0055, 1200), 'tweed', only('chest'))
# 前の合わせ・ポケット・ふた
add('placket', *patch(JK, lambda u, v: (-.030 + .046 * u + .005 * np.sin(v * 21), .765 + .355 * v), 5, 30, .005), 'tweed', lambda p: {k: x for k, x in w_body(p).items() if k in ('chest', 'spine', 'hips', 'thigh.L', 'thigh.R')})
def pocket(cx, cz, w, h, flap, point):
    for s in (1, -1):
        add('pocket', *patch(JK, lambda u, v: (s * cx + (u - .5) * w * (1 - .06 * v), cz + (v - .5) * h), 8, 8, .006), 'tweed', w_body)
        add('flap', *patch(JK, lambda u, v: (s * cx + (u - .5) * (w + .010), cz + h * .5 + .012 - (1 - v) * (flap + point * (1 - np.abs(u * 2 - 1)))), 12, 5, .011), 'tweed', w_body)
pocket(.108, 1.110, .088, .078, .026, .016); pocket(.165, .790, .115, .090, .034, .010)
# ボタン
def button(f, x, z, r, w, frm=(0, -1, 0), nm='button', lift=.008):
    M = frame_at(f, x, z, frm); o = lathe('b', [(.0001, .0075), (r * .45, .007), (r * .72, .0045), (r * .80, .0052), (r * .95, .0040), (r, 0), (r * .9, -.002)], mat('brass', 'm_gold', size=.35), M @ Matrix.Translation((0, 0, lift)), 12); add(nm, *obj_vf(o), 'brass', w)
for z in (1.095, 1.035, .975, .850, .790): button(JK, -.006, z, .0135, w_body)
for s in (1, -1): button(JK, s * .108, 1.122, .009, w_body, lift=.013); button(JK, s * .165, .803, .009, w_body, lift=.013)
# ベルトと弾入れ
BZ = lambda t: .905 + .006 * math.cos(t)
w_belt = lambda p: mix(p, [('spine', .93, 1.02), ('hips', 0, None)])
def belt(f, g, ao):
    ad = lambda n, *a: add(n, *a, g=g, ao=ao)
    ad('belt', *ring(f, BZ, .010, .021, 84), 'leather', w_belt)
    M = frame_at(lambda p: f(p) - .010, .012, .911); fr = []
    for a in ((-.027, .027, .019, .025), (-.027, .027, -.025, -.019), (-.027, -.021, -.025, .025), (.021, .027, -.025, .025)): o = box('bk', a[0], a[1], a[2], a[3], .000, .007, mat('brass', 'm_gold', size=.35), .002, M); fr.append(o)
    ad('buckle', *obj_vf(join('bk', fr)), 'brass', w_belt)
    for s in (1, -1):
        for i in range(5 if s < 0 else 0):
            t = math.radians(-52 - i * 8.2); d = (math.sin(t), -math.cos(t), 0); p = hitf(f, A([[0, 0, .905]]) + A(d) * .7, A([-A(d)]))[0]; n = grad(f, p[None])[0]; n[2] = 0; n /= np.linalg.norm(n); c = p + n * .021; K = Matrix.Translation(c)
            ad('round', *obj_vf(lathe('r', [(.0001, .054), (.0075, .053), (.0088, .049), (.0088, .034), (.0095, .034), (.0095, .0)], mat('brass', 'm_gold', size=.35), K, 12)), 'brass', w_belt)
            ad('loop', *obj_vf(lathe('r', [(.0001, -.050), (.0105, -.050), (.0130, -.044), (.0130, .030), (.0105, .033), (.0095, .030)], mat('brass', 'm_gold', size=.35), K, 14)), 'leather', w_belt)
        if s > 0:
            t = math.radians(62); d = A((math.sin(t), -math.cos(t), 0)); p = hitf(f, A([[0, 0, .885]]) + d * .7, A([-d]))[0]; n = d; tx = A((math.cos(t), math.sin(t), 0)); M = Matrix(((tx[0], n[0], 0, p[0] + n[0] * .024), (tx[1], n[1], 0, p[1] + n[1] * .024), (0, 0, 1, .868), (0, 0, 0, 1)))
            L = mat('leather', 'm_darkwood', size=.4); o = join('pc', [box('pc', -.042, .042, -.024, .020, -.052, .040, L, .012, M, seg=3), box('pf', -.045, .045, -.026, .027, .004, .046, L, .011, M, seg=3)]); ad('pouch', *obj_vf(o), 'leather', w_belt); ad('pbtn', *obj_vf(lathe('r', [(.0001, .006), (.006, .005), (.008, 0)], mat('brass', 'm_gold', size=.35), M @ Matrix.Translation((0, .027, .016)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 12)), 'brass', w_belt)
belt(jbody, 'belt', WHOLE); belt(lambda p: np.minimum(torso(p) - .010, shirtb(p) - .001), 'belt2', WHOLE2)
# 袖のボタン
for s in (1, -1):
    for k in (.030, .058):
        c = A(J['hand']) + (A(J['fore']) - A(J['hand'])) * (k + .02) / .215; c[0] *= s; fm = (s * .75, .66, 0); f0 = lambda p, c=c: sleeve(p); p = hitf(f0, A([c]) + A(fm) * .15, A([-A(fm)]))[0]; n = grad(f0, p[None])[0]; q = Vector(n).to_track_quat('Z', 'Y').to_matrix().to_4x4(); add('sb', *obj_vf(lathe('b', [(.0001, .006), (.005, .0055), (.0085, .002), (.009, 0)], mat('brass', 'm_gold', size=.35), Matrix.Translation(p) @ q, 12)), 'brass', lambda p: side(p, {'fore': np.ones(len(p))}))

# ---------- 上着をぬいだ姿 ----------
two = dict(ao=WHOLE2)
add('shirt', *mesh(shirt, (-.60, -.36, .86), (.60, .30, 1.36), .0078, 8600), 'shirt', w_body, g='shirt', **two)
add('breeches2', *mesh(breeches2, (-.32, -.34, .43), (.32, .30, .97), .0078, 6000), 'breech', w_leg, g='breech2', **two)
def w_arm(p): w = w_hand(p); q = hsp(p); f = ss(.000, .050, q[:, 2] - J['hand'][2]); o = {k: v * (1 - f) for k, v in w.items() if not k.startswith('fore')}; o.update(side(p, {'fore': f})); return o
add('arms', *mesh(armf, (-.72, -.12, .76), (.72, .12, 1.06), .0044, 5200), 'skin', w_arm, g='arms', ao=lambda p: np.minimum(WHOLE2(p), armf(p)))
add('feet', *mesh(foot, (-.26, -.24, -.01), (.26, .13, .48), .0046, 5600), 'skin', w_boot, g='feet', ao=FEET)
add('socks', *mesh(sock, (-.26, -.24, -.01), (.26, .13, .48), .0058, 4000), 'wool', w_boot, g='socks', **two)
w_trunk = lambda p: {k: x for k, x in w_body(p).items() if k in ('chest', 'spine', 'hips')}
add('splacket', *patch(shirtb, lambda u, v: (-.016 + .032 * u, .945 + .355 * v), 4, 26, .0055), 'shirt', w_trunk, g='shirt', **two)
for z in (1.265, 1.205, 1.140, 1.070, 1.000): M = frame_at(shirtb, 0, z); add('sbtn', *obj_vf(lathe('b', [(.0001, .0025), (.0035, .0024), (.0052, .0034), (.0062, .0028), (.0068, 0)], mat('brass', 'm_gold', size=.35), M @ Matrix.Translation((0, 0, .0062)), 10)), 'bone', w_trunk, g='shirt', **two)
def tie2(p):                                    # シャツの腹にそって長くたれる
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; w = .017 + .025 * ss(1.29, 1.10, z) - .044 * ss(1.062, 1.005, z); d = smax(shirtb(p) - .0165 + 5. * x * x + .0015 * np.sin(x * 210 + 24 * z), np.abs(x - .004 * ss(1.25, 1.05, z)) - w, .007)
    d = smax(d, y + .02, .01); d = smax(d, z - 1.29, .006); return sm(d, rbx(rot(p, (0, -.142, 1.300), 'x', 18), (0, -.145, 1.298), (.024, .017, .022), .012), .008)
add('tie2', *mesh(tie2, (-.07, -.34, .98), (.07, -.09, 1.34), .0045, 1300), 'tie', w_trunk, g='tie2', **two)
sb2 = lambda p: np.minimum(shirt(p), breeches2(p))
for s in (1, -1):                               # ズボンつり
    pts = [(s * .112, -.240, .885, 1), (s * .118, -.265, .96, 1), (s * .117, -.240, 1.06, 1), (s * .108, -.170, 1.18, 1), (s * .108, -.075, 1.300, 1), (s * .108, .020, 1.330, 1), (s * .096, .125, 1.26, 1), (s * .040, .190, 1.14, 1), (-s * .030, .215, 1.03, 1), (-s * .085, .235, .92, 1), (-s * .092, .235, .895, 1)]
    add('brace', *strap(lambda p, s=s: sb2(p) - (.0022 if s > 0 else 0), pts, .0165, .0042, 44), 'ribbon', w_trunk, g='shirt', **two)
    for x, y in ((s * .112, -1), (s * .088, 1)):
        for dx in (-.014, .014): M = frame_at(breeches2, x + dx, .9035 if y < 0 else .922, (0, y, 0)); add('bbtn', *obj_vf(lathe('b', [(.0001, .010), (.0045, .0095), (.0070, .007), (.0078, .003), (.0070, 0)], mat('brass', 'm_gold', size=.35), M, 10)), 'brass', w_trunk, g='shirt', **two)
        L = mat('leather', 'm_darkwood', size=.4); M = frame_at(breeches2, x, .908 if y < 0 else .928, (0, y, 0)); add('btab', *obj_vf(box('bt', -.022, .022, -.014, .022, .001, .0065, L, .003, M)), 'leather', w_trunk, g='shirt', **two)
        M = frame_at(sb2, x + (.004 * s if y < 0 else 0), .948 if y < 0 else .965, (0, y, 0)); add('bclip', *obj_vf(box('bc', -.021, .021, -.012, .012, .002, .010, L, .002, M)), 'brass', w_trunk, g='shirt', **two)
# 背おった銃（ボルト式）。X = 銃口の向き、Z = 照準の側
GA, GB = A((.215, .372, .70)), A((-.300, .262, 1.655)); gx = GB - GA; gl = np.linalg.norm(gx); gx /= gl; gy = np.cross(A((0, 0, 1.)), gx) * 0 + A((0, -1., 0)); gy -= gx * (gy @ gx); gy /= np.linalg.norm(gy); gz = np.cross(gx, gy); GM = Matrix(((gx[0], gy[0], gz[0], GA[0]), (gx[1], gy[1], gz[1], GA[1]), (gx[2], gy[2], gz[2], GA[2]), (0, 0, 0, 1)))
def stock(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; t = np.clip(x / .27, 0, 1); mid = -.062 * (1 - t) ** 1.0 - .012; h = .056 * (1 - t) ** 1.3 + .0235; q = np.sqrt((y / .0205) ** 2 + ((z - mid) / h) ** 2); d = (q - 1) * .020
    d = smax(d, -x, .010); d = smax(d, x - .30, .02); f = ell(p * A((0, 1, 1)) + A((0, 0, 0)), (0, 0, -.010 + .0), (1, .0215, .0225)); f = smax(smax(f, x - .80, .015), .25 - x, .02); r = ell(p, (.375, 0, -.012), (.115, .024, .034)); return smax(sm(sm(d, f, .03), r, .03), z - .010, .006)
gv = lambda v: (lambda u: u @ np.stack([gx, gy, gz]) + GA)(A(v)); wg = only('chest'); og = lambda o: (gv(obj_vf(o)[0]) if False else None)
def gadd(n, vf, m): add(n, gv(vf[0]), vf[1], m, wg, g='gun', ao=lambda p: np.full(len(p), .06))
gadd('stock', mesh(stock, (-.02, -.05, -.17), (.84, .05, .04), .0062, 1300), 'wood')
RX = Matrix.Rotation(math.pi / 2, 4, 'Y'); B_ = mat('brass', 'm_gold', size=.35)
gadd('barrel', obj_vf(lathe('ba', [(.0001, .37), (.0135, .37), (.0135, .50), (.0105, .56), (.0085, 1.085), (.0098, 1.087), (.0098, 1.098), (.0055, 1.099), (.0052, 1.08), (.0001, 1.08)], B_, Matrix.Translation((0, 0, .013)) @ RX, 12)), 'steel')
gadd('receiver', obj_vf(box('rc', .275, .46, -.0145, .0145, -.002, .0275, B_, .009)), 'steel'); gadd('bolt', obj_vf(lathe('bo', [(.0001, .215), (.0085, .216), (.0110, .226), (.0110, .245), (.0092, .25), (.0092, .30)], B_, Matrix.Translation((0, 0, .015)) @ RX, 10)), 'steel')
gadd('handle', obj_vf(tube('h', [(.265, -.008, .014), (.268, -.030, .010), (.262, -.046, -.008)], .0042, B_, res=4)), 'steel'); gadd('knob', obj_vf(lathe('k', [(.0001, -.010), (.006, -.0085), (.0095, 0), (.006, .0085), (.0001, .010)], B_, Matrix.Translation((.260, -.050, -.014)), 8)), 'steel')
gadd('guard', obj_vf(tube('g', [(.265, 0, -.030), (.275, 0, -.058), (.30, 0, -.066), (.33, 0, -.062), (.345, 0, -.036)], .0035, B_, res=4)), 'steel'); gadd('trigger', obj_vf(tube('t', [(.312, 0, -.030), (.306, 0, -.045), (.312, 0, -.056)], .0028, B_, res=4)), 'steel')
gadd('plate', obj_vf(box('bp', -.006, .004, -.0185, .0185, -.142, .002, B_, .004)), 'steel'); gadd('sight', obj_vf(box('s1', 1.066, 1.080, -.002, .002, .018, .034, B_, .001)), 'steel'); gadd('sight', obj_vf(box('s2', .545, .580, -.008, .008, .020, .032, B_, .002)), 'steel')
for x in (.52, .775): gadd('bandg', obj_vf(lathe('bg', [(.0225, -.008), (.0245, -.006), (.0245, .006), (.0225, .008)], B_, Matrix.Translation((x, 0, -.006)) @ RX, 14)), 'steel')
P1, P2 = gv([(.79, .000, -.040)])[0], gv([(.07, .0, -.125)])[0]
for q in (P1, P2): add('swivel', *obj_vf(lathe('sw', [(.0001, -.017), (.004, -.017), (.004, .017), (.0001, .017)], B_, Matrix.Translation(q) @ Matrix.Rotation(.9, 4, 'Y'), 8)), 'steel', wg, g='gun', ao=lambda p: np.full(len(p), .06))
def sling(f, g, ao):
    pts = [(*P1, 0), (-.150, .175, 1.318, .2), (-.128, .060, 1.340, 1), (-.112, -.050, 1.318, 1), (-.060, -.150, 1.22, 1), (.030, -.230, 1.12, 1), (.135, -.235, 1.03, 1), (.235, -.120, .965, 1), (.275, .010, .930, 1), (.262, .150, .885, .8), (.235, .275, .820, .1), (*P2, 0)]
    add('sling', *strap(f, pts, .0165, .0045, 60), 'leather', only('chest') if False else lambda p: mix(p, [('chest', 1.06, 1.20), ('spine', .90, 1.02), ('hips', 0, None)]), g=g, ao=ao)
back = lambda p: np.minimum(backcollar(p), collar(p))
sling(lambda p: np.minimum(np.minimum(jacket(p) - .012, tie(p) - .002), back(p)), 'sling', WHOLE); sling(lambda p: np.minimum(np.minimum(sb2(p) - .004, tie2(p) - .002), collar(p)), 'sling2', WHOLE2)

# ---------- 顔（面にそわせた絵。表情は形の変化で作る） ----------
FACE = lambda p: skull(p)
CR = False                                        # くしゃくしゃ: 目鼻がまん中へ寄って、ゆがむ
def crumple2(P):
    c = A((0., 1.488)); d = P - c; r = np.linalg.norm(d, axis=1, keepdims=True); k = .64 + 1.3 * r; a = .10 * np.sin(P[:, 0] * 60 + 1.1) + .06 * np.sin(P[:, 1] * 80); q = np.stack([d[:, 0] * np.cos(a) - d[:, 1] * np.sin(a), d[:, 0] * np.sin(a) + d[:, 1] * np.cos(a)], -1) * k
    tri = lambda t: np.abs((t / np.pi) % 2 - 1) * 2 - 1; q[:, 1] += .0018 * tri(P[:, 0] * 150 + .7) + .0022 * tri(P[:, 0] * 75 + P[:, 1] * 90); q[:, 0] += .0014 * tri(P[:, 1] * 160 + 1.3); return c + q
def conf(P2, off):                                # (x,z) を顔の表面に投影
    P2 = A(P2, float)
    if CR: P2 = crumple2(P2)
    o = np.stack([P2[:, 0], np.full(len(P2), -.6), P2[:, 1]], -1); d = np.zeros_like(o); d[:, 1] = 1
    p = hitf(FACE, o, d); return p + grad(FACE, p) * off
def disc(shape, off, n=28, rings=5):              # shape(theta)->(x,z), 中心は平均
    th = np.linspace(0, 2 * np.pi, n, endpoint=False); E = A([shape(t) for t in th]); c = E.mean(0); V = [c] + [c + (E[i] - c) * r / rings for r in range(1, rings + 1) for i in range(n)]
    F = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + (r - 1) * n + i, 1 + r * n + i, 1 + r * n + (i + 1) % n, 1 + (r - 1) * n + (i + 1) % n) for r in range(1, rings) for i in range(n)]
    return conf(V, off), F
def stroke(line, width, off, n=22):               # line(t)->(x,z), width(t)
    t = np.linspace(0, 1, n + 1); C = A([line(k) for k in t]); T = np.gradient(C, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); N = np.stack([-T[:, 1], T[:, 0]], -1); V = []
    for i in range(n + 1):
        for s in (-1, -.4, .4, 1): V.append(C[i] + N[i] * width(t[i]) * s)
    F = [(i * 4 + j, (i + 1) * 4 + j, (i + 1) * 4 + j + 1, i * 4 + j + 1) for i in range(n) for j in range(3)]; p = conf(V, off); g = A([1, 0, 0, 1] * (n + 1)); p = p + grad(FACE, p) * (-.0012 * g)[:, None]; return p, F
def face(name, gen, m):
    """gen(表情)->(頂点,面)。基本は smile"""
    v, F = gen(EX['smile']); a, b, c = v[list(F[len(F) // 2])[:3]]
    if np.cross(b - a, c - a)[1] > 0: F = [f[::-1] for f in F]
    mo = {}
    for k, e in EX.items():
        global CR; CR = k == 'crumple'; mo[k] = gen(e)[0] - v
    CR = False; mo.pop('smile'); add(name, v, F, m, only('head'), morph=mo)
def E(eo=1., arc=0., bi=0., bo=0., by=0., mw=.040, mo=.0, mc=.012, sk=0., gx=0., gy=0., teeth=1., low=.0, wv=0., mz=0., tear=0., pup=1.): return dict(wv=wv, mz=mz, tear=tear, pup=pup, eo=eo, arc=arc, bi=bi, bo=bo, by=by, mw=mw, mo=mo, mc=mc, sk=sk, gx=gx, gy=gy, teeth=teeth, low=low)
# eo=目の開き arc=笑って閉じた弧 bi/bo=眉の内/外の上がり mw=口の半幅 mo=開き mc=口角の上がり
EX = dict(smile=E(), joy=E(eo=.0, arc=1., bi=.006, bo=.002, by=.010, mw=.044, mo=.040, mc=.017), blink=E(eo=.0, arc=-.25), talk=E(mo=.020, mw=.030, mc=.006), worry=E(eo=1.05, bi=.014, bo=-.012, by=.004, mw=.036, mo=.013, mc=-.011, sk=.006, teeth=1.6),
          shock=E(eo=1.35, bi=.012, bo=.0, by=.016, mw=.024, mo=.036, mc=-.004, teeth=.0), left=E(gx=.0085), right=E(gx=-.0085), up=E(gy=.005), down=E(gy=-.005),
          fear=E(eo=1.42, bi=.017, bo=-.006, by=.006, mw=.040, mo=.021, mc=-.012, wv=.0040, teeth=2.2, pup=.68), cry=E(eo=.0, arc=-.62, bi=.021, bo=-.013, by=-.002, mw=.043, mo=.027, mc=-.015, wv=.0050, teeth=.9), tear=E(tear=1.),
          crumple=E(eo=.40, bi=.020, bo=-.014, by=-.005, mw=.034, mo=.0045, mc=-.014, wv=.0040, sk=.003, teeth=.0, pup=.85))
for s in (1, -1):
    cx, cz = .057, 1.522
    lid = lambda e, t, up: (lambda x: (s * (cx + x * .0215), cz + .0015 * x + (e['eo'] * (.0125 if up else -.0088) * (1 - x * x) ** .62) + e['arc'] * .0105 * (1 - x * x) - e['arc'] * .004 + (.002 * x if up else 0)))(t)
    def white(e): return disc(lambda t: lid(e, math.cos(t), math.sin(t) >= 0) if True else None, .0010, 32, 4)
    face('eyew', white, 'white')
    def iris(e, r=.0108, off=.0022, dx=0., dz=0.):
        r = r * (e['pup'] if r > .005 else 1.)
        def sh(t):
            x = s * (cx - .001) + e['gx'] + dx + r * math.cos(t); z = cz + .0012 + e['gy'] + dz + r * math.sin(t); k = max(-1, min(1, (s * x - cx) / .0215)); lo, hi = lid(e, k, False)[1], lid(e, k, True)[1]; return (x, min(max(z, lo), hi))
        return disc(sh, off, 24, 3)
    face('iris', iris, 'iris'); face('glint', lambda e: iris(e, .0032, .0034, -.0035, .0042), 'white')
    face('lash', lambda e: stroke(lambda t: lid(e, t * 2.16 - 1.08 if abs(t * 2.16 - 1.08) <= 1 else math.copysign(1, t - .5), True), lambda t: (.0022 + .0012 * abs(e['arc'])) * (.25 + math.sin(min(1, max(0, t)) * math.pi) ** .6), .0036, 24), 'ink')
    face('brow', lambda e: stroke(lambda t: (s * (.026 + .066 * t), cz + .0330 + e['by'] + .011 * math.sin(t * math.pi) + e['bi'] * (1 - t) ** 1.5 + e['bo'] * t), lambda t: .0050 * (1 - t) ** .45 * min(1, .35 + t * 6), .0030, 22), 'ink')
def lips(e, t, up):
    x = t; z = 1.4445 + e['mz'] + e['mc'] * (abs(x) ** 1.8 - .35) + e['sk'] * x + e['wv'] * math.sin(x * 9.4 + .4) * (1 - .4 * x * x); k = (1 - x * x) ** .55; return (x * e['mw'], z + (e['mo'] * (.20 if up else -.80) * k) + (.0004 if up else -.0004))
face('mouth', lambda e: disc(lambda t: lips(e, math.cos(t), math.sin(t) >= 0), .0012, 40, 5), 'mouth')
def teeth(e):
    def sh(t): x = math.cos(t) * .84; hi = lips(e, x, True)[1] - .0006; lo = lips(e, x, False)[1]; h = min(hi - lo, .0088 * e['teeth']) * (1 if e['mo'] > .004 else 0); return (x * e['mw'], hi if math.sin(t) >= 0 else hi - h)
    return disc(sh, .0022, 32, 3)
face('teeth', teeth, 'white')
def tongue(e):
    def sh(t): x = math.cos(t) * .62; lo = lips(e, x, False)[1] + .0012; h = e['mo'] * .34 * max(0, 1 - (x / .62) ** 2) ** .5; return (x * e['mw'], lo + (h if math.sin(t) >= 0 else 0))
    return disc(sh, .0020, 28, 3)
face('tongue', tongue, 'tongue')
face('lipline', lambda e: stroke(lambda t: lips(e, (t * 2 - 1) * 1.0, True), lambda t: .0021 * (.45 + .55 * math.sin(t * math.pi)), .0030, 30), 'lip')
face('lowlip', lambda e: stroke(lambda t: (lips(e, (t * 2 - 1) * .55, False)[0], lips(e, (t * 2 - 1) * .55, False)[1] - .0050), lambda t: .0016 * math.sin(t * math.pi), .0018, 14), 'lip')
for s in (1, -1):                               # なみだ（ふだんは顔の中にかくれている）
    def tear(e, s=s):
        k = e['tear']
        def sh(t): u = (1 - math.sin(t)) / 2; return (s * (.0600 + .012 * u + .0045 * u * u + math.cos(t) * (.0028 + .0050 * u ** 1.5)), 1.5125 - .054 * u)
        return disc(sh, .0062 if k else -.012, 20, 3)
    face('tear', tear, 'tear')
print('parts', len(PARTS), round(time.time() - t0, 1), 's')

# ---------- 質感 ----------
MATS = dict(tweed=dict(tex='m_tweed', size=.34, rough=.95, color='#d3d2c4'), breech=dict(tex='m_breech', size=.5, rough=.95, color='#cdd2d2'), boot=dict(tex='m_leather', size=.5, rough=.22, color='#a8705c'), leather=dict(tex='m_leather', size=.35, rough=.38, color='#c08a70'), felt=dict(tex='m_felt', size=.35, rough=1., color='#d2c6b8'), ribbon=dict(tex='m_linen', size=.3, rough=.6, color='#7a2f42'),
            skin=dict(tex='m_skin', size=.45, rough=.62), hair=dict(tex='m_hair', size=.26, rough=.32), shirt=dict(tex='m_linen', size=.35, rough=.9), tie=dict(tex='m_linen', size=.18, rough=.5, color='#b9596c'), brass=dict(tex='m_gold', size=.2, rough=.28),
            wool=dict(tex='m_linen', size=.16, rough=1., color='#c4b392'), wood=dict(tex='m_darkwood', size=.5, rough=.34, color='#ffffff'), steel=dict(color='#8b909b', rough=.34, metal=.85), bone=dict(color='#efe6d2', rough=.35), tear=dict(color='#e4f3fa', rough=.05),
            white=dict(color='#fffaf2', rough=.25), iris=dict(color='#2a1713', rough=.12), ink=dict(color='#241619', rough=.7), mouth=dict(color='#5c1b22', rough=.6), tongue=dict(color='#cf6a68', rough=.45), lip=dict(color='#a94f46', rough=.6))
def bmat(n):
    d = MATS[n]; m = bpy.data.materials.get('g_' + n)
    if m: return m
    m = bpy.data.materials.new('g_' + n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = d['rough']; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; mu = nt.nodes.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1; nt.links.new(vc.outputs[0], mu.inputs[6]); nt.links.new(mu.outputs[2], b.inputs['Base Color']); c = (*lin(d.get('color', '#ffffff')), 1)
    f = os.path.join(TEX, d.get('tex', '-') + '.jpg')
    if os.path.exists(f):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f, check_existing=True); t.projection = 'BOX'; t.projection_blend = .35; tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / d['size'],) * 3; nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], t.inputs[0]); m2 = nt.nodes.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 1; m2.inputs[7].default_value = c; nt.links.new(t.outputs[0], m2.inputs[6]); nt.links.new(m2.outputs[2], mu.inputs[7])
    else: mu.inputs[7].default_value = c
    return m
def shade(v, n, m, WHOLE):                               # 影のたまり（AO）と、ほおの赤み
    if m in ('white', 'iris', 'ink', 'mouth', 'tongue', 'lip', 'tear'): return np.ones((len(v), 3))
    ao = np.zeros(len(v)); tot = 0
    for h, k in ((.012, 1.), (.03, .9), (.06, .7), (.11, .45)): ao += k * np.clip((h - WHOLE(v + n * h)) / h, 0, 1); tot += k
    a = np.clip(1 - 1.15 * ao / tot, .22, 1)[:, None]; c = a ** A((.85, 1.05, 1.0)) if m != 'skin' else a ** A((.55, 1.0, 1.05))
    if m == 'skin': 
        q = mir(v); r = np.exp(-(np.linalg.norm((q - A((.078, -.112, 1.480))) / A((.044, .06, .033)), axis=1) ** 2)); r += .34 * np.exp(-(np.linalg.norm((v - A((0, -.165, 1.488))) / A((.020, .02, .016)), axis=1) ** 2)); r += .5 * np.exp(-((q[:, 0] - .145) / .012) ** 2) * (v[:, 2] > 1.44) * (v[:, 2] < 1.55); hr = np.clip((np.abs(v[:, 0]) - .60) / .05, 0, 1) * .45; c = c * (1 - (r + hr)[:, None] * A((.02, .46, .40)))
    if m == 'wool': k = np.clip((.030 - (v[:, 2] + np.maximum(0, -v[:, 1] - .110) * -1.4 * 0)) / .006, 0, 1) * 0 + ss(-.095, -.110, v[:, 1]) * (v[:, 2] < .1) + ss(.052, .062, v[:, 1]) * (v[:, 2] < .075); c = c * (1 - np.clip(k, 0, 1)[:, None] * (1 - A((.62, .22, .24))))
    return c


def build():
    """質感ごとに1つのメッシュへまとめ、骨・重み・表情をつける。脱げる物は別にする"""
    ar = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('gent', ar); bpy.context.scene.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT'); par = dict(hips='root', spine='hips', chest='spine', neck='chest', head='neck', hat='head', arm='chest', fore='arm', hand='fore', fing='hand', thumb='hand', thigh='hips', shin='thigh', foot='shin', toe='foot')
    def bone(n, p, pa): b = ar.edit_bones.new(n); b.head = p; b.tail = Vector(p) + Vector((0, 0, .05)); b.roll = 0; b.parent = ar.edit_bones.get(pa) if pa else None
    bone('root', (0, 0, 0), None)
    for n, p in J.items():
        if p[0] == 0: bone(n, p, par[n])
        else:
            for e, s in (('.L', 1), ('.R', -1)): pa = par[n]; bone(n + e, (p[0] * s, p[1], p[2]), pa if pa in ('chest', 'hips') else pa + e)
    bpy.ops.object.mode_set(mode='OBJECT')
    grp = {}
    for P in PARTS: grp.setdefault(P['g'], []).append(P)
    objs = []
    for k, L in grp.items():
        V = np.concatenate([P['v'] for P in L]); F = []; mi = []; off = 0; ms = []; wd = {}; 
        for P in L:
            if P['m'] not in ms: ms.append(P['m'])
            F += [tuple(i + off for i in f) for f in P['T']]; mi += [ms.index(P['m'])] * len(P['T'])
            for b, w in P['w'](P['v']).items(): wd.setdefault(b, np.zeros(len(V)))[off:off + len(P['v'])] += np.clip(np.broadcast_to(w, len(P['v'])), 0, 1)
            off += len(P['v'])
        me = bpy.data.meshes.new('gent_' + k); me.from_pydata(V.tolist(), [], F); me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', [True] * len(F))
        for m in ms: me.materials.append(bmat(m))
        me.update(); nn = np.empty(len(V) * 3); me.vertices.foreach_get('normal', nn); nn = nn.reshape(-1, 3); C = np.ones((len(V), 4)); off = 0
        for P in L: n = len(P['v']); C[off:off + n, :3] = shade(P['v'], nn[off:off + n], P['m'], P['ao']); off += n
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', C.ravel()); o = bpy.data.objects.new('gent_' + k, me); bpy.context.scene.collection.objects.link(o)
        bad = sum(wd.values()) < .02
        if bad.any(): print(k, '重みなし', int(bad.sum())); wd.setdefault('hips', np.zeros(len(V)))[bad] = 1
        tot = sum(wd.values()); top = np.argsort(-np.stack(list(wd.values())), 0)[:4] if len(wd) > 4 else None
        for i, (b, w) in enumerate(wd.items()):
            g = o.vertex_groups.new(name=b); w = w / np.maximum(tot, 1e-6); w = np.where((top == i).any(0), w, 0) if top is not None else w
            q = np.round(w * 50).astype(int)
            for lv in np.unique(q[q > 0]): g.add(np.nonzero(q == lv)[0].tolist(), float(lv) / 50, 'REPLACE')
        if k == 'face':
            o.shape_key_add(name='smile')
            for e in EX:
                if e == 'smile': continue
                sk = o.shape_key_add(name=e); sk.data.foreach_set('co', np.concatenate([P['v'] + P['morph'][e] for P in L]).ravel())
        o.parent = rig; md = o.modifiers.new('a', 'ARMATURE'); md.object = rig; objs.append(o); print(k, len(V), 'verts', sum(len(f) - 2 for f in F), 'tris', ms)
    return rig, objs


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); rig, objs = build(); print('built', round(time.time() - t0, 1), 's', flush=True)
    if '--look' in sys.argv:
        world((.95, .90, .86), .75); light_area((-1.6, -2.4, 2.6), (.5, .8, -.5), 1.6, 1.6, 85, (1, .92, .8)); light_area((2.2, -.6, 1.8), (-1, .2, -.2), 1, 2, 28, (.8, .88, 1)); light_area((.6, 2.2, 2.4), (-.2, -1, -.4), 1, 1, 60, (1, .85, .75))
        wall = mat('bgc', color='#e9dcc4', rough=1); box('g', -4, 4, -4, 4, -.05, 0, wall, 0); box('g2', -4, 4, 6.5, 6.6, 0, 5, wall, 0)
        fk = [o for o in objs if o.name == 'gent_face'][0].data.shape_keys.key_blocks
        cams = {'front': ((.0, -3.1, 1.15), (0, 0, .90), 38), 'q': ((-1.9, -2.5, 1.35), (0, 0, .90), 38), 'back': ((1.0, 2.9, 1.3), (0, 0, .90), 38), 'side': ((-3.1, 0, 1.1), (0, 0, .9), 38), 'feet': ((-.7, -1.3, .75), (0, -.02, .22), 40), 'belly': ((-.5, -1.35, 1.1), (0, -.02, 1.02), 40), 'bback': ((.5, 1.5, 1.25), (0, .05, 1.08), 42), 'face': ((-.22, -.95, 1.55), (0, -.02, 1.51), 36), 'joy': ((-.22, -.95, 1.55), (0, -.02, 1.51), 36), 'worry': ((.22, -.95, 1.55), (0, -.02, 1.51), 36)}
        SHOW = {'coat': 'hat head coat tie hands breech boots belt face', 'gun': 'hat head coat tie hands breech boots belt face gun sling', 'shirt': 'head shirt tie2 arms breech2 socks face', 'bare': 'head shirt arms breech2 feet face', 'sbelt': 'head shirt arms breech2 boots belt2 face gun sling2'}
        for p in sys.argv[sys.argv.index('--look') + 1].split(','):   # 例: shirt:back  face  cry
            st, _, cam = p.rpartition(':'); st = st or 'coat'
            for o in objs: o.hide_render = o.name[5:] not in SHOW[st].split()
            for k in fk[1:]: k.value = 1. if k.name == cam else 0.
            c = cams.get(cam, cams['face']); w, h = (420, 620) if c[2] == 38 else (420, 420); render(f"{out}/g_{p.replace(':', '_')}.png", *c[:2], w, h, c[2], 12)
    if '--export' in sys.argv:
        for o in [rig] + objs: o.select_set(True)
        bpy.ops.object.select_all(action='DESELECT')
        for o in [rig] + objs: o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=out + '/room.glb', use_selection=True, export_format='GLB', export_apply=False, export_skins=True, export_morph=True, export_morph_normal=False, export_animations=False, export_yup=True, export_vertex_color='ACTIVE', export_materials='EXPORT', export_image_format='NONE', export_texcoords=False)
        json.dump({'mats': {'g_' + k: {**v, **({'tex': v['tex'] + '.webp'} if 'tex' in v else {})} for k, v in MATS.items()}, 'joints': J}, open(out + '/room.json', 'w')); print('glb', os.path.getsize(out + '/room.glb') // 1024, 'KB')
