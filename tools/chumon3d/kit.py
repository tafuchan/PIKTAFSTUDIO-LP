"""山猫軒の部屋を組み立てる道具（Blender / bpy）
座標: 1 = 1m、Z が上。部屋の奥へ進む向きが +Y（ブラウザでは -Z になる）。
流れ: 部品を作る -> bake() で光を焼く -> export() で glb と lightmap を書き出す。"""
import bpy, bmesh, math, os, json, time, sys, zlib
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ph
TEX = os.path.join(HERE, 'tex')
I4 = Matrix.Identity(4)
_mats = {}
INFO = {}            # ブラウザ側で同じ質感を作るための一覧


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.use_denoising = True
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('w')
    world((0, 0, 0), 0)


def world(rgb, strength):
    w = bpy.context.scene.world
    w.use_nodes = True
    b = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    o = w.node_tree.nodes.get('World Output') or w.node_tree.nodes.new('ShaderNodeOutputWorld')
    w.node_tree.links.new(b.outputs[0], o.inputs[0])
    b.inputs[0].default_value = (*rgb, 1)
    b.inputs[1].default_value = strength


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)


# ---------- 質感 ----------
def mat(name, tex=None, color='#ffffff', rough=.6, metal=0., size=1., emit=None, emit_strength=0., alpha=None, two_sided=False):
    """tex: tex/ の画像名（拡張子なし）。size: 画像1枚が何mぶんか。alpha: 透かしに使う画像名"""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(color), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(os.path.join(TEX, tex + '.jpg'), check_existing=True)
        nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if alpha:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(os.path.join(TEX, alpha + '.png'), check_existing=True)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    if emit:
        b.inputs['Emission Color'].default_value = (*lin(emit), 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    m.use_backface_culling = not (two_sided or alpha)
    d = {'color': color, 'rough': rough}
    if tex: d['tex'] = tex + '.webp'
    if metal: d['metal'] = metal
    if alpha: d.update(tex=alpha + '.webp', alpha=1, two=1)
    if name.startswith('lace'): d['cloth'] = 1
    if emit: d.update(emit=emit, emitStrength=emit_strength)
    if two_sided: d['two'] = 1
    INFO[name] = d
    m['size'] = size
    _mats[name] = m
    return m


# ---------- 形 ----------
def img_mat(name, file, rough=.8, alpha=False, emit=0.):
    """1枚絵（貼り紙・景色・額の絵）。alpha=True は PNG の透明を使う"""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(os.path.join(TEX, file), check_existing=True)
    t.extension = 'EXTEND'
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    if alpha:
        nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    if emit:
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = emit
    m['size'] = 1.
    m.use_backface_culling = not alpha
    INFO[name] = {'tex': os.path.splitext(file)[0] + '.webp', 'rough': rough, 'repeat': False, **({'alpha': 1, 'two': 1} if alpha else {}), **({'unlit': emit} if emit else {})}
    _mats[name] = m
    return m


def _obj(name, bm, material, M=I4, smooth=True, uv='world', weighted=False, grain=None):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if material:
        me.materials.append(material)
    if uv == 'world':
        uv_world(o, material.get('size', 1.) if material else 1., grain)
    me.transform(M)
    if M.determinant() < 0:
        me.flip_normals()
    for p in me.polygons:
        p.use_smooth = smooth
    if weighted:
        bpy.context.view_layer.objects.active = o
        w = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        w.keep_sharp = True
        apply(o)
    return o


def apply(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o.modifiers.clear()
    o.data = me
    return o


def uv_world(o, size=1., grain=None):
    """面の向きに合わせて実寸で絵を貼る。grain: 木目を流す軸 'x','y','z'（絵は縦が木目）"""
    me = o.data
    l = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    seed = (zlib.crc32(o.name.encode()) % 97) / 97
    for p in me.polygons:
        n = p.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        u, v = [(1, 2), (0, 2), (0, 1)][ax]
        if grain and 'xyz'.index(grain) == u:
            u, v = v, u
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            l.data[li].uv = (c[u] / size + (seed if grain else 0), c[v] / size + (seed * .7 if grain else 0))


def box(name, x0, x1, y0, y1, z0, z1, material, bevel=.004, M=I4, grain=None, seg=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((x0 + (v.co.x + .5) * (x1 - x0), y0 + (v.co.y + .5) * (y1 - y0), z0 + (v.co.z + .5) * (z1 - z0)))
    b = min(bevel, .45 * min(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)))
    if b > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=.6, affect='EDGES')
    return _obj(name, bm, material, M, weighted=b > 0, smooth=b > 0, grain=grain)


def lathe(name, profile, material, M=I4, steps=32, ripple=None):
    """profile: [(半径, 高さ)...]。ripple(theta, t) は半径にかける倍率"""
    bm = bmesh.new()
    n = len(profile)
    grid = []
    for s in range(steps):
        a = 2 * math.pi * s / steps
        row = []
        for i, (r, z) in enumerate(profile):
            k = ripple(a, i / (n - 1)) if ripple else 1
            row.append(bm.verts.new((math.cos(a) * r * k, math.sin(a) * r * k, z)))
        grid.append(row)
    for s in range(steps):
        for i in range(n - 1):
            a, b = grid[s], grid[(s + 1) % steps]
            bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = _obj(name, bm, material, M)
    o.data.set_sharp_from_angle(angle=math.radians(50))
    return o


def sweep(name, profile, path, material, closed=False, M=I4, grain='x'):
    """断面 [(内側へ, 上へ)...] を床の線 path [(x,y)...] に沿って伸ばす（角は留め継ぎ）。左手側が内側"""
    pts = [Vector((p[0], p[1])) for p in path]
    n = len(pts)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    size = material.get('size', 1.)
    segs = n if closed else n - 1
    nor = []
    for i in range(segs):
        d = (pts[(i + 1) % n] - pts[i]).normalized()
        nor.append(Vector((-d.y, d.x)))
    rows = []
    for i in range(n):
        a = nor[(i - 1) % segs] if (closed or i > 0) else nor[0]
        b = nor[i % segs] if (closed or i < n - 1) else nor[-1]
        m = (a + b)
        m = m / max(.2, m.dot(a))
        rows.append([(pts[i].x + m.x * o, pts[i].y + m.y * o, z) for o, z in profile])
    acc = [0]
    for a, b in zip(profile, profile[1:]):
        acc.append(acc[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    run = 0
    for i in range(segs):
        j = (i + 1) % n
        L = (pts[j] - pts[i]).length
        for k in range(len(profile) - 1):
            vs = [bm.verts.new(c) for c in (rows[i][k + 1], rows[j][k + 1], rows[j][k], rows[i][k])]
            f = bm.faces.new(vs)
            for lp, uv in zip(f.loops, ((acc[k + 1], run), (acc[k + 1], run + L), (acc[k], run + L), (acc[k], run))):
                lp[uvl].uv = (uv[0] / size, uv[1] / size)
        run += L
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    o = _obj(name, bm, material, M, uv=None)
    o.data.set_sharp_from_angle(angle=math.radians(35))
    return o


def tube(name, pts, r, material, M=I4, res=8, cyclic=False, radii=None):
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth = r
    c.bevel_resolution = max(1, res // 4)
    c.use_fill_caps = True
    s = c.splines.new('POLY')
    s.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        s.points[i].co = (*p, 1)
        s.points[i].radius = radii[i] if radii else 1
    s.use_cyclic_u = cyclic
    s.use_smooth = True
    o = bpy.data.objects.new(name, c)
    bpy.context.scene.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    bm = bmesh.new()
    bm.from_mesh(me)
    for l in list(bm.loops.layers.uv):
        bm.loops.layers.uv.remove(l)
    return _obj(name, bm, material, M)


def surface(name, fn, nu, nv, material, M=I4, uvsize=None, thickness=0):
    """fn(u,v)->(x,y,z), u,v は 0..1。カーテンや布など"""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    g = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    su, sv = uvsize or (1, 1)
    for i in range(nu):
        for j in range(nv):
            f = bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
            for lp, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lp[uvl].uv = (a / nu * su, b / nv * sv)
    o = _obj(name, bm, material, M, uv=None)
    if thickness:
        s = o.modifiers.new('s', 'SOLIDIFY')
        s.thickness = thickness
        apply(o)
    return o


def join(name, objs, origin=None):
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    if origin is not None:
        v = Vector(origin)
        o.data.transform(Matrix.Translation(-v))
        o.location = v
    return o


def ph_model(aid, name, M=I4, remap=None, res='1k', decimate=None):
    """Poly Haven のモデルを1つのメッシュにして置く。remap: 質感を差しかえる関数/質感"""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=ph.model(aid, res))
    new = [o for o in bpy.data.objects if o not in before]
    ms = [o for o in new if o.type == 'MESH']
    for o in ms:
        mw = o.matrix_world.copy()
        o.parent = None
        o.data = o.data.copy()
        o.data.transform(mw)
        o.matrix_world = I4
        if o.data.uv_layers:
            o.data.uv_layers[0].name = 'UVMap'
            for l in list(o.data.uv_layers)[1:]:
                o.data.uv_layers.remove(l)
    for o in new:
        if o not in ms:
            bpy.data.objects.remove(o)
    o = join(name, ms)
    if decimate:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = decimate
        apply(o)
    if remap:
        o.data.materials.clear()
        o.data.materials.append(remap)
        for p in o.data.polygons:
            p.material_index = 0
        uv_world(o, remap.get('size', 1.))
    o.data.transform(M)
    return o


# ---------- 壁 ----------
class Wall:
    """部屋の内側から見て左端 a から右端 b へ。手前（室内）が local -Y ではなく +Y"""
    def __init__(self, a, b, h):
        a, b = Vector((*a, 0)), Vector((*b, 0))
        d = (b - a)
        self.L, self.h = d.length, h
        x = d.normalized()
        z = Vector((0, 0, 1))
        y = z.cross(x)          # 進む向きの左
        self.M = Matrix((( x.x, y.x, 0, a.x), (x.y, y.y, 0, a.y), (0, 0, 1, 0), (0, 0, 0, 1)))
        self.open = []          # (x0,x1,z0,z1)
        # 室内は「進む向きの右」= -y。扱いやすいように室内側を +Y にする
        self.M = self.M @ Matrix.Diagonal((1, -1, 1, 1))

    def hole(self, x0, x1, z0, z1):
        self.open.append((x0, x1, z0, z1))

    def skin(self, name, material, z0=0.):
        xs = sorted({0, self.L, *[v for o in self.open for v in o[:2]]})
        zs = sorted({z0, self.h, *[max(z0, v) for o in self.open for v in o[2:]]})
        bm = bmesh.new()
        for xa, xb in zip(xs, xs[1:]):
            for za, zb in zip(zs, zs[1:]):
                cx, cz = (xa + xb) / 2, (za + zb) / 2
                if any(o[0] < cx < o[1] and o[2] < cz < o[3] for o in self.open):
                    continue
                bm.faces.new([bm.verts.new(c) for c in ((xb, 0, za), (xa, 0, za), (xa, 0, zb), (xb, 0, zb))])
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
        o = _obj(name, bm, material, self.M, smooth=False)
        return o

    def wainscot(self, name, material, h=.92, panel=.55):
        """腰板: 幅木・框・浮き出しパネル・笠木"""
        out = []
        spans, x = [], 0.
        for o in sorted(o for o in self.open if o[2] < h - .01):
            spans.append((x, o[0]))
            x = o[1]
        spans.append((x, self.L))
        for si, (a, b) in enumerate(spans):
            w = b - a
            if w < .03:
                continue
            nm = f'{name}{si}'
            B = lambda s, *c, g='x', bv=.004: out.append(box(nm + s, *c, material, bv, self.M, g))
            B('base', a, b, 0, .035, 0, .13, bv=.008)
            B('base2', a, b, 0, .022, .13, .155, bv=.008)
            B('rail', a, b, 0, .022, h - .13, h - .04)
            B('cap', a, b, 0, .05, h - .04, h, bv=.012)
            B('cove', a, b, 0, .035, h - .06, h - .04, bv=.008)
            B('back', a, b, 0, .006, .15, h - .12, bv=0, g='z')
            n = max(1, round(w / panel))
            pw = w / n
            for i in range(n + 1):
                cx = a + i * pw
                l, r = max(a, cx - .045), min(b, cx + .045)
                B(f'st{i}', l, r, 0, .021, .155, h - .13, g='z')
            for i in range(n):
                l, r = a + i * pw + .045 + .025, a + (i + 1) * pw - .045 - .025
                if r - l > .05:
                    B(f'pn{i}', l, r, 0, .017, .155 + .025, h - .13 - .025, g='z', bv=.012)
        return out


def room_shell(x0, x1, y0, y1, h):
    """室内を時計回りに見た4枚の壁。L=左, F=正面(奥), R=右, B=うしろ"""
    return {'L': Wall((x0, y0), (x0, y1), h), 'F': Wall((x0, y1), (x1, y1), h),
            'R': Wall((x1, y1), (x1, y0), h), 'B': Wall((x1, y0), (x0, y0), h)}


def room_poly(pts, h):
    """pts: 上から見て反時計回りの角。各辺を室内側から見た Wall にする（i番目 = pts[i]→pts[i+1] の辺）"""
    n = len(pts)
    return [Wall(pts[(i + 1) % n], pts[i], h) for i in range(n)]


def slab(name, pts, z, material, up=True):
    """床・天井（一枚の多角形）"""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for x, y in (pts if up else pts[::-1])]
    bm.faces.new(vs)
    return _obj(name, bm, material, smooth=False)


def extrude(name, outline, t, material, M=I4, bevel=.003, seg=2, grain=None):
    """XZ 平面の輪郭を Y 方向に厚み t で押し出す"""
    bm = bmesh.new()
    vs = [bm.verts.new((x, -t / 2, z)) for x, z in outline]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in r['geom']:
        if isinstance(v, bmesh.types.BMVert):
            v.co.y += t
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bevel:
        es = [e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-6]
        bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=seg, profile=.6, affect='EDGES')
    o = _obj(name, bm, material, M, grain=grain)
    o.data.set_sharp_from_angle(angle=math.radians(50))
    return o


def card(name, w, h, material, M=I4, curl=None, nu=1, nv=1):
    """絵を1枚まるごと貼る板。中心が原点、+Y が表。curl(u,v)->手前への浮き"""
    if M.determinant() < 0:         # 壁の座標は左右が逆なので、絵が裏返らないように直す
        M = M @ Matrix.Diagonal((-1, 1, 1, 1))

    def fn(u, v):
        return ((.5 - u) * w, curl(u, v) if curl else 0, (v - .5) * h)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    g = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            f = bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
            for lp, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lp[uvl].uv = (a / nu, b / nv)
    return _obj(name, bm, material, M, uv=None)


def pinned(name, wall_M, x, z, w, h, material, brass, y=0):
    """画びょうで留めた、下の角がめくれた紙。wall_M の +Y が手前"""
    M = wall_M @ Matrix.Translation((x, y + .003, z))
    p = card(name, w, h, material, M, curl=lambda u, v: .045 * max(0, u - .55) ** 1.6 * max(0, .45 - v) ** 1.2 * 12 + .004 * math.sin(u * 7) * (1 - v), nu=14, nv=14)
    pins = [lathe(name + f'p{i}', [(.0001, .008), (.006, .0065), (.009, .003), (.009, .001)], brass, M @ Matrix.Translation((sx * (w / 2 - .03), 0, h / 2 - .025)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), 12) for i, sx in enumerate((-1, 1))]
    return [p] + pins


def crown_poly(name, pts, h, material, s=.13):
    prof = [(0, h - s), (.014, h - s), (.022, h - s * .84), (.034, h - s * .76), (.04, h - s * .6), (.07, h - s * .34), (.1, h - s * .26), (.106, h - s * .1), (.13, h - s * .07), (.13, h)]
    return sweep(name, prof, pts, material, closed=True)


def crown(name, x0, x1, y0, y1, h, material, s=.11):
    prof = [(0, h - s), (.012, h - s), (.018, h - s * .82), (.03, h - s * .74), (.05, h - s * .5), (.08, h - s * .28), (.1, h - s * .22), (.105, h - s * .08), (.12, h - s * .06), (.12, h)]
    o = sweep(name, prof, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], material, closed=True)
    return o


def door_trim(name, wall, x0, x1, h, material, w=.12):
    """扉まわりの枠。wall.hole(x0,x1,0,h) に合わせる"""
    M = wall.M
    r = []
    for s, a, b in (('l', x0 - w, x0), ('r', x1, x1 + w)):
        r.append(box(name + s, a, b, 0, .035, 0, h + .02, material, .006, M, 'z'))
        r.append(box(name + s + 'b', a - .008, b + .008, 0, .045, 0, .2, material, .006, M, 'z'))
    r.append(box(name + 't', x0 - w - .02, x1 + w + .02, 0, .045, h, h + .13, material, .006, M, 'x'))
    r.append(box(name + 't2', x0 - w - .045, x1 + w + .045, 0, .07, h + .13, h + .16, material, .01, M, 'x'))
    # 戸あたり（壁の厚み）
    r.append(box(name + 'jl', x0 - .02, x0, -.16, .002, 0, h, material, 0, M, 'z'))
    r.append(box(name + 'jr', x1, x1 + .02, -.16, .002, 0, h, material, 0, M, 'z'))
    r.append(box(name + 'jt', x0 - .02, x1 + .02, -.16, .002, h, h + .02, material, 0, M, 'x'))
    return r


def panel_door(name, wall, x0, x1, h, material, brass, rows=((.2, .92), (1.06, 1.98)), cols=2, hinge='l', t=.045, y=-.06, back_plain=False, extra=None):
    """框組みの扉。原点は蝶番の下。両面に同じ彫り。"""
    M = wall.M
    st = .11
    r = []
    g = .004
    a, b, top = x0 + g, x1 - g, h - g
    B = lambda s, *c, gr='z', bv=.004: r.append(box(name + s, *c, material, bv, M, gr))
    B('sl', a, a + st, y - t / 2, y + t / 2, .008, top)
    B('sr', b - st, b, y - t / 2, y + t / 2, .008, top)
    zs = [.008] + [v for rr in rows for v in rr] + [top]
    for i in range(0, len(zs), 2):
        B(f'r{i}', a + st, b - st, y - t / 2, y + t / 2, zs[i], zs[i + 1], gr='x')
    iw = (b - a - 2 * st)
    for c in range(1, cols):
        cx = a + st + iw * c / cols
        for ri, (z0, z1) in enumerate(rows):
            B(f'm{c}{ri}', cx - st / 2, cx + st / 2, y - t / 2, y + t / 2, z0, z1)
    for c in range(cols):
        for ri, (z0, z1) in enumerate(rows):
            l = a + st + iw * c / cols + (st / 2 if c else 0)
            q = a + st + iw * (c + 1) / cols - (st / 2 if c < cols - 1 else 0)
            B(f'p{c}{ri}', l, q, y - .008, y + .008, z0, z1, bv=0)
            m = .035
            B(f'q{c}{ri}', l + m, q - m, y - (.012 if back_plain else t / 2 - .006), y + t / 2 - .006, z0 + m, z1 - m, bv=.014)
    if back_plain:              # 裏は文字を書く一枚板と、細い額縁
        cx = (a + b) / 2
        B('bk', a + .02, b - .02, y - t / 2 - .004, y - t / 2 + .012, .06, top - .05, bv=.004)
        for q, c4 in enumerate(((cx - .39, cx + .39, 1.0, 1.03), (cx - .39, cx + .39, 2.02, 2.05), (cx - .39, cx - .36, 1.0, 2.05), (cx + .36, cx + .39, 1.0, 2.05), (a + .1, b - .1, .2, .225), (a + .1, b - .1, .85, .875), (a + .1, a + .125, .2, .875), (b - .125, b - .1, .2, .875))):
            B(f'bf{q}', c4[0], c4[1], y - t / 2 - .014, y - t / 2, c4[2], c4[3], gr='x' if q % 4 < 2 else 'z', bv=.006)
    kx = (b - .055) if hinge == 'l' else (a + .055)
    for sd in (1, -1):
        yy = y + sd * t / 2
        r.append(box(name + f'pl{sd}', kx - .028, kx + .028, min(yy, yy + sd * .006), max(yy, yy + sd * .006), .92, 1.12, brass, .002, M))
        K = M @ Matrix.Translation((kx, yy, 1.05)) @ Matrix.Rotation(-sd * math.pi / 2, 4, 'X')
        r.append(lathe(name + f'kn{sd}', [(0.0001, .062), (.018, .06), (.027, .048), (.028, .04), (.02, .028), (.011, .022), (.011, .006), (.02, .004), (.02, 0)], brass, K, 20))
        r.append(lathe(name + f'kh{sd}', [(.0001, .003), (.006, .003), (.006, 0)], mat('hole', color='#120c10', rough=1), M @ Matrix.Translation((kx, yy + sd * .006, .965)) @ Matrix.Rotation(-sd * math.pi / 2, 4, 'X'), 12))
    hx = a if hinge == 'l' else b
    for hz in (.25, 1.1, h - .3):
        r.append(tube(name + f'hg{hz}', [(hx, y + t / 2 + .004, hz - .05), (hx, y + t / 2 + .004, hz + .05)], .008, brass, M))
    r += [e(M, y, t) for e in (extra or [])]
    org = M @ Vector((hx, y, 0))
    return join(name, r, org)


def window(name, wall, x0, x1, z0, z1, material, cols=3, rows=4, depth=.14, sill=True):
    """上げ下げ窓。外の景色は backdrop() で別に置く"""
    M = wall.M
    r = []
    B = lambda s, *c, gr='x', bv=.005: r.append(box(name + s, *c, material, bv, M, gr))
    w = .09
    B('tl', x0 - w, x0, 0, .03, z0 - .02, z1 + .02, gr='z'); B('tr', x1, x1 + w, 0, .03, z0 - .02, z1 + .02, gr='z')
    B('tt', x0 - w - .02, x1 + w + .02, 0, .04, z1, z1 + .11); B('tt2', x0 - w - .04, x1 + w + .04, 0, .06, z1 + .11, z1 + .135, bv=.008)
    for s, c in (('jl', (x0 - .01, x0 + .012, -depth, .002, z0, z1)), ('jr', (x1 - .012, x1 + .01, -depth, .002, z0, z1)), ('jt', (x0, x1, -depth, .002, z1 - .012, z1 + .01)), ('jb', (x0, x1, -depth, .002, z0 - .01, z0 + .012))):
        B(s, *c, bv=0)
    if sill:
        B('sill', x0 - w - .03, x1 + w + .03, -.01, .12, z0 - .04, z0, bv=.012)
        B('apron', x0 - w, x1 + w, 0, .025, z0 - .13, z0 - .04)
    f = .05
    yy = (-depth + .02, -depth + .06)
    B('fl', x0, x0 + f, *yy, z0, z1, gr='z'); B('fr', x1 - f, x1, *yy, z0, z1, gr='z')
    B('ft', x0, x1, *yy, z1 - f, z1); B('fb', x0, x1, *yy, z0, z0 + f)
    for i in range(1, cols):
        cx = x0 + (x1 - x0) * i / cols
        B(f'v{i}', cx - .013, cx + .013, yy[0] + .008, yy[1] - .008, z0, z1, gr='z')
    for j in range(1, rows):
        cz = z0 + (z1 - z0) * j / rows
        k = .022 if j * 2 == rows else .013
        B(f'h{j}', x0, x1, yy[0] + .008, yy[1] - .008 + (.01 if k > .02 else 0), cz - k, cz + k)
    return r


def curtain(name, wall, x0, x1, z0, z1, material, y=.1, folds=7, amp=.03, blow=0., gather=1., nu=90, nv=28, size=.6):
    """ひだのある布。gather<1 で上からすぼまる。blow で風にふくらむ"""
    W = x1 - x0

    def fn(u, v):
        t = 1 - v                      # 0=上, 1=下
        sp = 1 - (1 - gather) * math.sin(min(1, t) * math.pi) ** 1.2
        x = x0 + W * (.5 + (u - .5) * sp)
        ph_ = u * folds * 2 * math.pi
        a = amp * (.6 + .6 * t)
        yy = y + a * math.sin(ph_ + .5 * math.sin(3 * u)) + .3 * a * math.sin(2.3 * ph_ + t * 2) + blow * t ** 1.6 * (.6 + .4 * math.sin(u * 3))
        return (x, yy, z0 + (z1 - z0) * v + .012 * math.sin(ph_ * .5) * t)
    return surface(name, fn, nu, nv, material, wall.M, uvsize=(W * 1.5 / size, (z1 - z0) / size))


def rod(name, wall, x0, x1, z, brass, y=.1):
    r = [tube(name, [(x0, y, z), (x1, y, z)], .012, brass, wall.M, 12)]
    for x, s in ((x0, -1), (x1, 1)):
        r.append(lathe(name + f'f{s}', [(.0001, .05), (.016, .045), (.024, .03), (.02, .014), (.012, .004), (.012, 0)], brass, wall.M @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Y'), 16))
        r.append(tube(name + f'b{s}', [(x - s * .06, 0, z), (x - s * .06, y, z)], .008, brass, wall.M))
    return r


def lamp(name, x, y, z, brass, glass, bulb, drop=.55, r=.2):
    """花びら形のガラスの笠。z は天井の高さ"""
    M = Matrix.Translation((x, y, z))
    o = [lathe(name + 'can', [(.0001, 0), (.055, 0), (.055, -.012), (.04, -.03), (.015, -.045), (.0001, -.045)], brass, M, 24),
         lathe(name + 'cap', [(.0001, -drop + .07), (.012, -drop + .07), (.02, -drop + .055), (.03, -drop + .05), (.045, -drop + .03), (.05, -drop + .01), (.05, -drop)], brass, M, 24)]
    n = max(2, int((drop - .11) / .034))
    for i in range(n):
        zz = -.05 - i * (drop - .115) / n
        pts = [(.007 * math.cos(a), 0, zz + .02 * math.sin(a) - .015) for a in [k * math.pi / 5 for k in range(10)]]
        if i % 2:
            pts = [(0, p[0], p[2]) for p in pts]
        o.append(tube(name + f'c{i}', pts, .0028, brass, M, 4, True))
    prof = [(.045, -drop), (r * .55, -drop - .015), (r * .85, -drop - .05), (r * .98, -drop - .095), (r, -drop - .125), (r * .97, -drop - .135)]
    sh = lathe(name + 'shade', prof, glass, M, 96, ripple=lambda a, t: 1 + .09 * t * abs(math.cos(a * 5)))
    bl = lathe(name + 'bulb', [(.0001, -drop - .13), (.025, -drop - .122), (.034, -drop - .1), (.03, -drop - .07), (.015, -drop - .04), (.013, -drop - .01)], bulb, M, 20)
    return o, sh, bl


def light_point(x, y, z, watt, rgb, radius=.06):
    l = bpy.data.lights.new('pt', 'POINT')
    l.energy, l.color, l.shadow_soft_size = watt, rgb, radius
    o = bpy.data.objects.new('pt', l)
    o.location = (x, y, z)
    bpy.context.scene.collection.objects.link(o)
    return o


def light_sun(direction, strength, rgb, angle=1.5):
    l = bpy.data.lights.new('sun', 'SUN')
    l.energy, l.color, l.angle = strength, rgb, math.radians(angle)
    o = bpy.data.objects.new('sun', l)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector(direction).normalized().to_track_quat('-Z', 'Y')
    bpy.context.scene.collection.objects.link(o)
    return o


def light_area(loc, direction, sx, sy, watt, rgb):
    l = bpy.data.lights.new('ar', 'AREA')
    l.shape, l.size, l.size_y, l.energy, l.color = 'RECTANGLE', sx, sy, watt, rgb
    o = bpy.data.objects.new('ar', l)
    o.location = loc
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector(direction).normalized().to_track_quat('-Z', 'Y')
    bpy.context.scene.collection.objects.link(o)
    return o


# ---------- 光を焼く・書き出す ----------
def cull(objs, eyes):
    """歩ける場所 eyes から一度も見えない面を消す（裏側や隠れた面）。動く物には使わない"""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get()
    vs, fs, solid = [], [], []
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or any(m and m.name.startswith(('lace', 'shade', 'glass')) for m in o.data.materials) and len(o.data.materials) == 1:
            continue
        see = [i for i, m in enumerate(o.data.materials) if m and m.name.startswith(('lace', 'shade', 'glass'))]
        b = len(vs)
        vs += [o.matrix_world @ v.co for v in o.data.vertices]
        fs += [tuple(b + i for i in p.vertices) for p in o.data.polygons if p.material_index not in see]
    tree = BVHTree.FromPolygons(vs, fs)
    eyes = [Vector(e) for e in eyes]
    print('eyes', len(eyes), 'faces', sum(len(o.data.polygons) for o in objs), flush=True)
    total = gone = 0
    for o in objs:
        mw = o.matrix_world
        bm = bmesh.new(); bm.from_mesh(o.data); kill = []
        for f in bm.faces:
            total += 1
            m = o.data.materials[f.material_index] if o.data.materials else None
            if m and not m.use_backface_culling:
                continue
            n = f.normal; c = f.calc_center_median()
            pts = [c] + ([v.co.lerp(c, .12) for v in f.verts] if f.calc_area() > 4e-5 else [])
            if len(f.verts) == 4 and f.calc_area() > .05:
                a, b, d, e = [v.co for v in f.verts]
                pts += [a.lerp(b, u).lerp(e.lerp(d, u), w) for u in (.03, .25, .5, .75, .97) for w in (.03, .25, .5, .75, .97)]
            ok = False
            for p in pts:
                w = mw @ p + n * .0015
                for q, e in enumerate(eyes):
                    d = e - w
                    if d.dot(n) <= 0:
                        continue
                    L = d.length
                    if tree.ray_cast(w, d / L, L)[0] is None:
                        ok = True
                        if q:                       # 次の面もたぶん同じ所から見える
                            eyes.insert(0, eyes.pop(q))
                        break
                if ok:
                    break
            if not ok:
                kill.append(f)
        gone += len(kill)
        bmesh.ops.delete(bm, geom=kill, context='FACES')
        bm.to_mesh(o.data); bm.free()
    print('cull', gone, '/', total, flush=True)


def eye_grid(x0, x1, y0, y1, step=.85, hs=(.75, 1.6)):
    nx, ny = max(1, round((x1 - x0) / step)), max(1, round((y1 - y0) / step))
    return [(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, h) for h in hs for i in range(nx + 1) for j in range(ny + 1)]


def _spread(img, size, px=8):
    """余白を自分で広げる（Blender の余白は、ほかの部品の面まで塗りつぶすため）"""
    import numpy as np
    a = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(size, size, 4)
    c, w = a[..., :3].copy(), (a[..., 3] > .5).astype(np.float32)
    print('covered', round(float(w.mean()), 3), flush=True)
    c *= w[..., None]
    for _ in range(px):
        cs, ws = np.zeros_like(c), np.zeros_like(w)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            cs += np.roll(c, (dy, dx), (0, 1)); ws += np.roll(w, (dy, dx), (0, 1))
        new = (w == 0) & (ws > 0)
        c[new] = cs[new] / ws[new][:, None]
        w[new] = 1
    out = np.ones((size, size, 4), np.float32)
    out[..., :3] = c
    img.pixels.foreach_set(out.ravel())


def _denoise(img, size):
    """Blender に入っている OpenImageDenoise を直接呼んで、ザラつきを取る"""
    import ctypes as C, numpy as np
    a = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    a = np.ascontiguousarray(a.reshape(size, size, 4)[:, :, :3])
    o = np.zeros_like(a)
    L = C.CDLL(next(p for d in sys.path for p in [os.path.join(d, 'bpy/lib/libOpenImageDenoise.so.2')] if os.path.exists(p)))
    P, Z, S = C.c_void_p, C.c_size_t, C.c_char_p
    def f(n, res, *args):
        q = getattr(L, 'oidn' + n); q.restype = res; q.argtypes = args; return q
    dev = f('NewDevice', P, C.c_int)(1)
    f('CommitDevice', None, P)(dev)
    fl = f('NewFilter', P, P, S)(dev, b'RT')
    si = f('SetSharedFilterImage', None, P, S, P, C.c_int, Z, Z, Z, Z, Z)
    si(fl, b'color', a.ctypes.data, 3, size, size, 0, 0, 0)
    si(fl, b'output', o.ctypes.data, 3, size, size, 0, 0, 0)
    f('SetFilterBool', None, P, S, C.c_bool)(fl, b'hdr', True)
    f('CommitFilter', None, P)(fl); f('ExecuteFilter', None, P)(fl)
    msg = S()
    err = f('GetDeviceError', C.c_int, P, C.POINTER(S))(dev, C.byref(msg))
    if err:
        raise RuntimeError(msg.value)
    f('ReleaseFilter', None, P)(fl); f('ReleaseDevice', None, P)(dev)
    return o


def bake(objs, png, size=2048, samples=40, unwrap=True):
    """objs 全部を1枚の lightmap に焼く。質感の色は含まない（光だけ）"""
    t = time.time()
    img = bpy.data.images.new('LM', size, size, float_buffer=True, alpha=True)
    img.generated_color = (0, 0, 0, 0)
    img.pixels.foreach_set([0.] * (size * size * 4))
    for o in objs:
        me = o.data
        if not me.uv_layers.get('UVMap'):
            me.uv_layers.new(name='UVMap')
        l = me.uv_layers.get('LM') or me.uv_layers.new(name='LM')
        me.uv_layers.active = l
        for m in me.materials:
            n = m.node_tree.nodes.get('LMT') or m.node_tree.nodes.new('ShaderNodeTexImage')
            n.name = 'LMT'
            n.image = img
            m.node_tree.nodes.active = n
            # 絵は必ず UVMap で引く
            for tn in [x for x in m.node_tree.nodes if x.type == 'TEX_IMAGE' and x.name != 'LMT']:
                if not tn.inputs[0].is_linked:
                    u = m.node_tree.nodes.new('ShaderNodeUVMap')
                    u.uv_map = 'UVMap'
                    m.node_tree.links.new(u.outputs[0], tn.inputs[0])
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if unwrap:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=.2)
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.average_islands_scale()
        bpy.ops.uv.pack_islands(margin_method='FRACTION', margin=2.5 / size, rotate=True)
        bpy.ops.object.mode_set(mode='OBJECT')
    print('uv', round(time.time() - t, 1), flush=True)
    s = bpy.context.scene
    s.cycles.samples = samples
    s.cycles.max_bounces = 6
    s.cycles.sample_clamp_indirect = 6
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=False)
    import numpy as np
    _spread(img, size)
    a = _denoise(img, size)[::-1]
    lit = a[a.max(axis=2) > 1e-4]
    rng = float(max(.5, np.percentile(lit.max(axis=1), 99.6)))
    v = np.clip(a / rng, 0, 1)
    v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)
    from PIL import Image
    Image.fromarray((v * 255 + .5).astype(np.uint8)).save(png)
    for o in objs:
        o.data.uv_layers.active = o.data.uv_layers['UVMap']
        o.data.uv_layers['UVMap'].active_render = True
        for m in o.data.materials:
            n = m.node_tree.nodes.get('LMT')
            if n:
                m.node_tree.nodes.remove(n)
    print('bake', round(time.time() - t, 1), 'range', round(rng, 3), flush=True)
    return rng


def solid_decals(on):
    for m in bpy.data.materials:
        if m.name.startswith('decal') and m.use_nodes:
            b = m.node_tree.nodes['Principled BSDF'].inputs['Alpha']
            if on:
                for l in list(b.links):
                    m.node_tree.links.remove(l)
                b.default_value = 1
            else:
                t = [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.name != 'LMT'][0]
                m.node_tree.links.new(t.outputs['Alpha'], b)


def bake2(objs, out, day, lamp, day_world, sizeA=2048, sizeB=1024, samples=(40, 48)):
    """昼の光（太陽・空）とランプを別々に焼く。day/lamp は灯りの一覧、day_world=(rgb, 強さ)"""
    os.makedirs(out, exist_ok=True)
    solid_decals(True)
    glow = [m for m in bpy.data.materials if m.use_nodes and m.node_tree.nodes.get('Principled BSDF') and m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value > 0]
    keep = {m: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value for m in glow}
    for l in lamp:
        l.hide_render = True
    for m in glow:
        m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
    world(*day_world)
    ra = bake(objs, out + '/lmA.png', sizeA, samples[0])
    for l in lamp:
        l.hide_render = False
    for l in day:
        l.hide_render = True
    for m in glow:
        m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = keep[m]
    world((0, 0, 0), 0)
    rb = bake(objs, out + '/lmB.png', sizeB, samples[1], unwrap=False)
    for l in day:
        l.hide_render = False
    world(*day_world)
    solid_decals(False)
    return {'rangeA': ra, 'rangeB': rb}


def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_apply=True,
                              export_image_format='AUTO', export_texcoords=True, export_normals=True, export_lights=False,
                              export_cameras=False, export_extras=True, export_yup=True)
    tris = sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons)
    print('glb', round(os.path.getsize(path) / 1e6, 2), 'MB', tris, 'tris', flush=True)


def render(png, cam, look, w=768, h=512, fov=70, samples=32):
    s = bpy.context.scene
    c = s.camera
    if not c:
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        s.collection.objects.link(c)
        s.camera = c
    c.data.sensor_fit = 'VERTICAL'
    c.data.angle = math.radians(fov)
    c.data.clip_start = .02
    c.location = cam
    c.rotation_mode = 'QUATERNION'
    c.rotation_quaternion = (Vector(look) - Vector(cam)).to_track_quat('-Z', 'Y')
    s.render.resolution_x, s.render.resolution_y = w, h
    s.cycles.samples = samples
    s.render.filepath = png
    bpy.ops.render.render(write_still=True)
