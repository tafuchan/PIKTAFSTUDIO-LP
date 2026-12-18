"""Blender で人物・家具を組み立てる共通の道具（bpy 5.x）
座標は Blender の Z が上、正面は -Y（glTF に書き出すと three.js の +Z 正面になる）"""
import math
import bpy
import bmesh
from mathutils import Vector

_MATS = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()


def mat(name, color, rough=0.6, metal=0.0, emit=None, emit_strength=1.0, sheen=0.0):
    """基本のマテリアル（glTF の PBR にそのまま書き出せるもの）"""
    if name in _MATS:
        return _MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    c = tuple(int(color[i:i + 2], 16) / 255 for i in (1, 3, 5))
    lin = tuple((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)
    b.inputs['Base Color'].default_value = (*lin, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if sheen and 'Sheen Weight' in b.inputs:
        b.inputs['Sheen Weight'].default_value = sheen
    if emit:
        e = tuple(int(emit[i:i + 2], 16) / 255 for i in (1, 3, 5))
        b.inputs['Emission Color'].default_value = (*e, 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    _MATS[name] = m
    return m


def _link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def _finish(obj, material, smooth=True):
    if material is not None:
        obj.data.materials.clear()
        obj.data.materials.append(material)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def apply_mods(obj):
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    obj.select_set(True)
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def set_origin(obj, point):
    """オブジェクトの原点（回転の中心）を point に移す。見た目は動かさない"""
    point = Vector(point)
    bpy.context.view_layer.update()
    mw = obj.matrix_world.copy()
    local = mw.inverted() @ point
    obj.data.transform(__import__('mathutils').Matrix.Translation(-local))
    obj.matrix_world = mw @ __import__('mathutils').Matrix.Translation(local)


def ellipsoid(name, loc, scale, material, seg=24, rings=16, parent=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    bm.to_mesh(me)
    bm.free()
    o = _link(bpy.data.objects.new(name, me))
    o.location = loc
    _finish(o, material)
    if parent:
        parent_keep(o, parent)
    return o


def rbox(name, loc, size, material, bevel=0.06, seg=3, parent=None, rot=(0, 0, 0)):
    """角の丸い箱"""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bm.to_mesh(me)
    bm.free()
    o = _link(bpy.data.objects.new(name, me))
    o.location = loc
    o.rotation_euler = rot
    if bevel > 0:
        md = o.modifiers.new('bevel', 'BEVEL')
        md.width = min(bevel, min(size) * 0.45)
        md.segments = seg
        md.limit_method = 'NONE'
        apply_mods(o)
    _finish(o, material, smooth=bevel > 0)
    if bevel > 0:
        for p in o.data.polygons:
            p.use_smooth = True
        o.data.shade_auto_smooth(angle=math.radians(35)) if hasattr(o.data, 'shade_auto_smooth') else None
    if parent:
        parent_keep(o, parent)
    return o


def cyl(name, loc, r, depth, material, seg=24, r2=None, parent=None, rot=(0, 0, 0), bevel=0.0):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    bm.to_mesh(me)
    bm.free()
    o = _link(bpy.data.objects.new(name, me))
    o.location = loc
    o.rotation_euler = rot
    if bevel > 0:
        md = o.modifiers.new('bevel', 'BEVEL'); md.width = bevel; md.segments = 2; md.limit_method = 'ANGLE'
        apply_mods(o)
    _finish(o, material)
    # 側面だけなめらかに（ふたは平らに見せる）
    if parent:
        parent_keep(o, parent)
    return o


def torus(name, loc, major, minor, material, parent=None, rot=(0, 0, 0), scale=(1, 1, 1), seg=32, mseg=12):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for j in range(mseg):
            b = 2 * math.pi * j / mseg
            x = (major + minor * math.cos(b)) * math.cos(a)
            y = (major + minor * math.cos(b)) * math.sin(a)
            z = minor * math.sin(b)
            bm.verts.new((x * scale[0], y * scale[1], z * scale[2]))
    bm.verts.ensure_lookup_table()
    for i in range(seg):
        for j in range(mseg):
            a = i * mseg + j
            b = ((i + 1) % seg) * mseg + j
            c = ((i + 1) % seg) * mseg + (j + 1) % mseg
            d = i * mseg + (j + 1) % mseg
            bm.faces.new((bm.verts[a], bm.verts[b], bm.verts[c], bm.verts[d]))
    bm.to_mesh(me)
    bm.free()
    o = _link(bpy.data.objects.new(name, me))
    o.location = loc
    o.rotation_euler = rot
    _finish(o, material)
    if parent:
        parent_keep(o, parent)
    return o


def skin(name, pts, material, edges=None, subsurf=2, parent=None, origin=None):
    """点（x, y, z, 半径）を線でつなぎ、Skin モディファイアで肉付けした有機的な形。
    手足・帽子・しっぽなどに使う"""
    me = bpy.data.meshes.new(name)
    verts = [p[:3] for p in pts]
    if edges is None:
        edges = [(i, i + 1) for i in range(len(pts) - 1)]
    me.from_pydata(verts, edges, [])
    o = _link(bpy.data.objects.new(name, me))
    o.modifiers.new('skin', 'SKIN')
    sv = o.data.skin_vertices[0].data
    for i, p in enumerate(pts):
        sv[i].radius = (p[3], p[3])
    sv[0].use_root = True
    if subsurf:
        s = o.modifiers.new('subsurf', 'SUBSURF')
        s.levels = subsurf
        s.render_levels = subsurf
    apply_mods(o)
    _finish(o, material)
    if origin is not None:
        set_origin(o, origin)
    if parent:
        parent_keep(o, parent)
    return o


def empty(name, loc=(0, 0, 0), parent=None):
    o = _link(bpy.data.objects.new(name, None))
    o.location = loc
    if parent:
        parent_keep(o, parent)
    return o


def parent_keep(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw


def join(name, objs, origin=None):
    """複数の部品を1つにまとめる（同じ関節で動く部品用）"""
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    if origin is not None:
        set_origin(o, origin)
    return o


def export(path, root):
    """root とその子孫だけを glb に書き出す"""
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    stack = [root]
    while stack:
        o = stack.pop()
        o.select_set(True)
        stack.extend(o.children)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_texcoords=False,
                              export_normals=True, export_materials='EXPORT')


def render_preview(path, target=(0, 0, 1.2), dist=6.0, size=900, height=1.6, samples=24):
    """確認用に Cycles で1枚撮る"""
    scn = bpy.context.scene
    scn.render.engine = 'CYCLES'
    scn.cycles.samples = samples
    scn.cycles.use_denoising = True
    scn.render.resolution_x = size
    scn.render.resolution_y = size
    scn.render.film_transparent = False
    world = bpy.data.worlds.new('w'); scn.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.82, 0.86, 0.95, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
    cam_data = bpy.data.cameras.new('cam'); cam_data.lens = 50
    cam = _link(bpy.data.objects.new('cam', cam_data))
    cam.location = (target[0] + dist * 0.55, target[1] - dist, target[2] + height)
    d = Vector(target) - cam.location
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    scn.camera = cam
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.5; sun.angle = 0.3
    so = _link(bpy.data.objects.new('sun', sun)); so.rotation_euler = (math.radians(50), math.radians(10), math.radians(30))
    floor = rbox('floor_preview', (0, 0, -0.05), (20, 20, 0.1), mat('preview_floor', '#E9C79A', 0.8), bevel=0)
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(floor)
    bpy.data.objects.remove(cam)
    bpy.data.objects.remove(so)
