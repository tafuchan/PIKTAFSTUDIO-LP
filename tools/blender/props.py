"""家具・ベッド・ツリーなどの小物。
寸法はゲーム内の単位（1 = 1マス）。Blender の -Y がゲームの +Z（手前）"""
import math
import random
from kit import mat, ellipsoid, rbox, cyl, torus, skin, empty, parent_keep
from characters import face, SKIN

WOOD = '#B07A4F'


def _kid_head(parent, hc, r, hair, long=False):
    skin_m = mat('skin', SKIN, 0.55)
    hair_m = mat('kidhair' + hair, hair, 0.5, sheen=0.3)
    head = empty('kid_head', (hc[0], hc[1] + r * 0.2, hc[2] - r * 0.3), parent)
    ellipsoid('kface', hc, (r, r * 0.95, r * 0.95), skin_m, parent=head)
    ellipsoid('khair', (hc[0], hc[1] + r * 0.18, hc[2] + r * 0.28), (r * 1.06, r * 1.0, r * 0.8), hair_m, parent=head)
    ellipsoid('kbangs', (hc[0] + r * 0.1, hc[1] - r * 0.6, hc[2] + r * 0.45), (r * 0.75, r * 0.35, r * 0.28), hair_m, 16, 8, parent=head)
    opn = empty('eyes_open', hc, head)
    face('ko_', hc, r, opn, eye_style='open', brows=None, nose=False)
    cls = empty('eyes_closed', hc, head)
    face('kc_', hc, r, cls, eye_style='closed', brows=None, nose=False, cheeks=False)
    ellipsoid('kmouth', (hc[0], hc[1] - r * 0.92, hc[2] - r * 0.4), (r * 0.12, r * 0.04, r * 0.05), mat('mouth2', '#B8595E', 0.6), 10, 6, parent=head)
    return head


def kid_bed():
    """子どものベッド（2.4 x 3.6）。頭は kid_head、目は eyes_open / eyes_closed"""
    frame = mat('bed_wood', '#C99A6B', 0.55)
    sheet = mat('sheet', '#FFFFFF', 0.85, sheen=0.4)
    blanket = mat('blanket_kid', '#FF8FB1', 0.9, sheen=0.7)
    pillow = mat('pillow', '#FFF6D8', 0.9, sheen=0.5)
    root = empty('kidbed')
    rbox('frame', (0, 0, 0.2), (2.4, 3.6, 0.3), frame, bevel=0.06, parent=root)
    rbox('headboard', (0, 1.72, 0.55), (2.4, 0.16, 1.1), frame, bevel=0.07, parent=root)
    rbox('footboard', (0, -1.74, 0.42), (2.4, 0.12, 0.6), frame, bevel=0.05, parent=root)
    rbox('mattress', (0, 0, 0.45), (2.2, 3.4, 0.25), sheet, bevel=0.1, parent=root)
    rbox('pillow', (0, 1.25, 0.66), (1.3, 0.6, 0.2), pillow, bevel=0.09, parent=root)
    bl = rbox('blanket', (0, -0.35, 0.68), (2.3, 2.6, 0.22), blanket, bevel=0.1, parent=root)
    bl.name = 'blanket'
    ellipsoid('body_lump', (0, -0.1, 0.72), (0.45, 1.0, 0.18), blanket, parent=bl)
    for i in range(5):  # 毛布の水玉
        ellipsoid(f'dot{i}', (-0.8 + i * 0.4, -0.8 + (i % 2) * 0.6, 0.8), (0.08, 0.08, 0.02), mat('dot', '#FFFFFF', 0.9), 10, 6, parent=bl)
    _kid_head(root, (0, 1.0, 0.98), 0.3, '#3A2A22')
    # ぬいぐるみ
    bear = mat('bear', '#B07A4F', 0.95, sheen=0.8)
    ellipsoid('bear_body', (0.85, 1.25, 0.72), (0.13, 0.11, 0.15), bear, parent=root)
    ellipsoid('bear_head', (0.85, 1.22, 0.92), (0.11, 0.1, 0.1), bear, parent=root)
    for s in (-1, 1):
        ellipsoid(f'bear_ear{s}', (0.85 + s * 0.08, 1.24, 1.01), (0.04, 0.03, 0.04), bear, 8, 6, parent=root)
    return root


def mama_bed():
    """両親のベッド（3.2 x 3.6）。ママが寝ている（目は閉じている）"""
    frame = mat('bed_wood2', '#8E6648', 0.55)
    sheet = mat('sheet', '#FFFFFF', 0.85, sheen=0.4)
    blanket = mat('blanket_mama', '#8C6BFF', 0.9, sheen=0.7)
    pillow = mat('pillow', '#FFF6D8', 0.9, sheen=0.5)
    root = empty('mamabed')
    rbox('frame', (0, 0, 0.2), (3.2, 3.6, 0.3), frame, bevel=0.06, parent=root)
    rbox('headboard', (0, 1.72, 0.6), (3.2, 0.16, 1.2), frame, bevel=0.07, parent=root)
    rbox('mattress', (0, 0, 0.45), (3.0, 3.4, 0.25), sheet, bevel=0.1, parent=root)
    for x in (-0.75, 0.75):
        rbox(f'pillow{x}', (x, 1.25, 0.66), (1.2, 0.6, 0.2), pillow, bevel=0.09, parent=root)
    bl = rbox('blanket', (0, -0.35, 0.68), (3.1, 2.6, 0.22), blanket, bevel=0.1, parent=root)
    ellipsoid('lump', (-0.7, -0.1, 0.72), (0.45, 1.0, 0.18), blanket, parent=bl)
    head = _kid_head(root, (-0.7, 1.0, 0.98), 0.28, '#5A3426')
    head.name = 'mama_head'
    import bpy
    for c in list(head.children):
        if c.name.startswith('eyes_open'):
            for o in [c] + list(c.children_recursive):
                bpy.data.objects.remove(o)
    skin('mama_hair_long', [(-0.7, 1.25, 0.95, 0.26), (-0.45, 1.45, 0.72, 0.2)], mat('kidhair#5A3426', '#5A3426', 0.5), subsurf=2, parent=head)
    # 空いているパパの側（毛布がめくれている）
    rbox('turned', (0.75, 0.6, 0.8), (1.3, 0.5, 0.1), blanket, bevel=0.05, parent=root, rot=(0.3, 0, 0))
    return root


def sofa():
    """ソファ（4 x 1.4、背もたれは奥 = +Y）"""
    fab = mat('sofa_fab', '#5D7FE0', 0.9, sheen=0.8)
    leg = mat('dark_wood', '#5E3B22', 0.5)
    root = empty('sofa')
    rbox('base', (0, 0, 0.3), (4, 1.4, 0.35), fab, bevel=0.12, parent=root)
    rbox('back', (0, 0.52, 0.78), (4, 0.36, 0.75), fab, bevel=0.16, parent=root)
    for x in (-1.9, 1.9):
        rbox(f'arm{x}', (x, 0, 0.6), (0.3, 1.4, 0.65), fab, bevel=0.13, parent=root)
    for x in (-0.88, 0.88):
        rbox(f'cushion{x}', (x, -0.08, 0.56), (1.74, 1.1, 0.22), fab, bevel=0.1, parent=root)
    for x in (-1.85, 1.85):
        for y in (-0.6, 0.6):
            cyl(f'leg{x}{y}', (x, y, 0.08), 0.06, 0.16, leg, 12, parent=root)
    rbox('throw_pillow', (-1.4, 0.2, 0.82), (0.55, 0.22, 0.5), mat('pillow_y', '#FFC82E', 0.9, sheen=0.6), bevel=0.1, parent=root, rot=(0.3, 0, 0.2))
    return root


def table():
    """ローテーブル（3 x 2）"""
    w = mat('table_wood', WOOD, 0.45)
    root = empty('table')
    rbox('top', (0, 0, 0.68), (3, 2, 0.12), w, bevel=0.04, parent=root)
    for x in (-1.3, 1.3):
        for y in (-0.8, 0.8):
            rbox(f'leg{x}{y}', (x, y, 0.32), (0.12, 0.12, 0.62), w, bevel=0.02, parent=root)
    cyl('mug', (0.6, 0.2, 0.8), 0.1, 0.18, mat('mug', '#FFFFFF', 0.3), 16, parent=root)
    rbox('book', (-0.5, -0.2, 0.77), (0.6, 0.45, 0.06), mat('book_r', '#E53946', 0.7), bevel=0.01, parent=root, rot=(0, 0, 0.3))
    return root


def shelf():
    """本棚（1 x 1.6、高さ 2）"""
    w = mat('shelf_wood', '#8E6648', 0.55)
    root = empty('shelf')
    rbox('back', (0, 0.45, 1.0), (1.0, 0.1, 2.0), w, bevel=0.02, parent=root)
    for x in (-0.48, 0.48):
        rbox(f'side{x}', (x, 0, 1.0), (0.06, 1.0, 2.0), w, bevel=0.02, parent=root)
    cols = ['#E53946', '#3D7BFF', '#FFC82E', '#2DC47E', '#8C6BFF', '#FF8A3C']
    rnd = random.Random(3)
    for k, z in enumerate((0.04, 0.68, 1.32, 1.96)):
        rbox(f'board{k}', (0, 0, z), (1.0, 1.0, 0.06), w, bevel=0.015, parent=root)
        if k < 3:
            x = -0.4
            while x < 0.38:
                bw = rnd.uniform(0.08, 0.14); bh = rnd.uniform(0.38, 0.52)
                rbox(f'b{k}_{x:.2f}', (x + bw / 2, rnd.uniform(-0.05, 0.1), z + 0.03 + bh / 2), (bw, rnd.uniform(0.55, 0.75), bh), mat('book' + cols[int(x * 50) % 6], cols[int(x * 50) % 6], 0.7), bevel=0.01, parent=root)
                x += bw + 0.01
    return root


def desk():
    """勉強机（2.6 x 1）"""
    w = mat('desk_wood', '#D7A36F', 0.5)
    root = empty('desk')
    rbox('top', (0, 0, 0.8), (2.6, 1.0, 0.08), w, bevel=0.03, parent=root)
    rbox('drawer', (0.85, 0, 0.45), (0.8, 0.95, 0.65), w, bevel=0.03, parent=root)
    for x in (-1.22,):
        rbox('legL', (x, 0, 0.4), (0.1, 0.9, 0.8), w, bevel=0.02, parent=root)
    cyl('lamp_base', (-0.9, 0.25, 0.88), 0.12, 0.05, mat('lamp', '#FFFFFF', 0.3), 16, parent=root)
    skin('lamp_arm', [(-0.9, 0.25, 0.9, 0.025), (-0.85, 0.2, 1.25, 0.025), (-0.6, 0.0, 1.32, 0.025)], mat('lamp', '#FFFFFF', 0.3), subsurf=1, parent=root)
    cyl('lamp_head', (-0.55, -0.02, 1.27), 0.13, 0.12, mat('lamp', '#FFFFFF', 0.3), 16, r2=0.06, parent=root)
    rbox('notebook', (0.2, -0.1, 0.86), (0.5, 0.35, 0.03), mat('note', '#3D7BFF', 0.7), bevel=0.01, parent=root, rot=(0, 0, -0.2))
    return root


def tv():
    """テレビ台とテレビ（2.9 x 0.7）"""
    root = empty('tv')
    rbox('stand', (0, 0, 0.25), (2.9, 0.7, 0.5), mat('tv_stand', '#3A2E2A', 0.5), bevel=0.04, parent=root)
    rbox('screen', (0, 0.1, 0.98), (2.2, 0.08, 1.2), mat('tv_body', '#16161C', 0.25), bevel=0.03, parent=root)
    rbox('glass', (0, 0.055, 0.98), (2.08, 0.01, 1.08), mat('tv_glass', '#1D2340', 0.1, emit='#2B3A7A', emit_strength=0.4), bevel=0, parent=root)
    rbox('foot', (0, 0.1, 0.52), (0.5, 0.3, 0.05), mat('tv_body', '#16161C', 0.25), bevel=0.01, parent=root)
    return root


def tree():
    """クリスマスツリー（ゴール）"""
    root = empty('tree')
    cyl('pot', (0, 0, 0.22), 0.42, 0.44, mat('pot', '#C8202F', 0.5), 24, r2=0.5, parent=root)
    cyl('trunk', (0, 0, 0.55), 0.12, 0.4, mat('trunk', '#7A4F2E', 0.9), 12, parent=root)
    greens = [mat('tree1', '#2E9C62', 0.8, sheen=0.5), mat('tree2', '#227A4C', 0.8, sheen=0.5)]
    for i, (r, h, z) in enumerate([(1.15, 1.0, 1.05), (0.92, 0.9, 1.65), (0.68, 0.8, 2.2), (0.42, 0.65, 2.7)]):
        c = cyl(f'tier{i}', (0, 0, z), r, h, greens[i % 2], 9, r2=0.02, parent=root)
        c.rotation_euler = (0, 0, i * 0.35)
    star = mat('star', '#FFD23F', 0.3, metal=0.6, emit='#FFB000', emit_strength=2)
    pts = []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5
        rr = 0.24 if k % 2 == 0 else 0.1
        pts.append((math.cos(a) * rr, math.sin(a) * rr))
    import bpy, bmesh
    me = bpy.data.meshes.new('star'); bm = bmesh.new()
    front = [bm.verts.new((x, -0.04, 3.2 + y)) for x, y in pts]
    back = [bm.verts.new((x, 0.04, 3.2 + y)) for x, y in pts]
    bm.faces.new(front); bm.faces.new(list(reversed(back)))
    for k in range(10):
        bm.faces.new((front[k], front[(k + 1) % 10], back[(k + 1) % 10], back[k]))
    bm.to_mesh(me); bm.free()
    so = bpy.data.objects.new('star', me); bpy.context.scene.collection.objects.link(so)
    so.data.materials.append(star); parent_keep(so, root)
    orn = ['#E53946', '#3D7BFF', '#FFC82E', '#FFFFFF', '#FF5C93']
    rnd = random.Random(7)
    for k in range(22):
        z = rnd.uniform(0.75, 2.75)
        rr = 1.1 - (z - 0.7) * 0.42
        a = rnd.uniform(0, math.pi * 2)
        col = orn[k % 5]
        ellipsoid(f'orn{k}', (math.cos(a) * rr * 0.9, math.sin(a) * rr * 0.9, z - 0.1), (0.075, 0.075, 0.075), mat('orn' + col, col, 0.15, metal=0.7), 12, 8, parent=root)
    for k in range(30):
        z = 0.7 + k * 0.07
        rr = 1.12 - (z - 0.6) * 0.42
        a = k * 0.9
        ellipsoid(f'light{k}', (math.cos(a) * rr, math.sin(a) * rr, z), (0.03, 0.03, 0.03), mat('bulb', '#FFE9A8', 0.3, emit='#FFD060', emit_strength=4), 6, 4, parent=root)
    return root


def present(color='#E53946', ribbon='#FFD23F'):
    root = empty('present')
    rbox('box', (0, 0, 0.25), (0.55, 0.55, 0.5), mat('gift' + color, color, 0.5), bevel=0.03, parent=root)
    rm = mat('ribbon' + ribbon, ribbon, 0.3, metal=0.3)
    rbox('rib1', (0, 0, 0.25), (0.57, 0.1, 0.52), rm, bevel=0.01, parent=root)
    rbox('rib2', (0, 0, 0.25), (0.1, 0.57, 0.52), rm, bevel=0.01, parent=root)
    for s in (-1, 1):
        torus(f'bow{s}', (s * 0.08, 0, 0.55), 0.07, 0.025, rm, parent=root, rot=(math.pi / 2, 0, s * 0.5))
    return root


def fireplace():
    """暖炉（スタート地点、幅 1.8 x 奥行 0.8）。前は -Y（ゲームでは +Z。置くときに回す）"""
    brick = mat('brick', '#B5574B', 0.85)
    root = empty('fireplace')
    rbox('body', (0, 0, 0.75), (1.8, 0.8, 1.5), brick, bevel=0.04, parent=root)
    rbox('mantle', (0, -0.04, 1.52), (2.0, 0.95, 0.12), mat('mantle', '#F2E6D8', 0.6), bevel=0.03, parent=root)
    rbox('hole', (0, -0.38, 0.48), (0.9, 0.08, 0.75), mat('soot', '#1A1416', 0.9), bevel=0.02, parent=root)
    rbox('hearth', (0, -0.55, 0.04), (1.9, 0.35, 0.08), mat('hearth', '#8A8A92', 0.8), bevel=0.02, parent=root)
    fire = mat('fire', '#FF8A3C', 0.5, emit='#FF5A00', emit_strength=6)
    for i, (x, h) in enumerate(((-0.18, 0.35), (0.02, 0.48), (0.2, 0.3))):
        skin(f'flame{i}', [(x, -0.44, 0.14, 0.09), (x, -0.45, 0.14 + h * 0.6, 0.06), (x + 0.02, -0.46, 0.14 + h, 0.01)], fire, subsurf=1, parent=root)
    for x in (-0.6, 0.6):  # 靴下
        sock = mat('stocking', '#C8202F', 0.8, sheen=0.6)
        skin(f'sock{x}', [(x, -0.55, 1.42, 0.08), (x, -0.56, 1.12, 0.09), (x - 0.12, -0.57, 1.05, 0.08)], sock, subsurf=1, parent=root)
        torus(f'socktop{x}', (x, -0.55, 1.42), 0.08, 0.035, mat('fur', '#FBF7F0', 0.95, sheen=0.8), parent=root)
    return root


def cookies():
    root = empty('cookies')
    cyl('plate', (0, 0, 0.03), 0.42, 0.05, mat('plate', '#FFFFFF', 0.2), 28, r2=0.36, parent=root)
    for k in range(4):
        a = k * 1.7
        c = cyl(f'cookie{k}', (math.cos(a) * 0.17, math.sin(a) * 0.17, 0.08 + (k == 3) * 0.04), 0.12, 0.04, mat('cookie', '#D99B55', 0.8), 16, parent=root)
        for j in range(3):
            ellipsoid(f'chip{k}{j}', (math.cos(a) * 0.17 + 0.05 * math.cos(j * 2), math.sin(a) * 0.17 + 0.05 * math.sin(j * 2), 0.105 + (k == 3) * 0.04), (0.02, 0.02, 0.01), mat('chip', '#4A2A1A', 0.6), 6, 4, parent=root)
    cyl('milk', (0.3, 0.25, 0.17), 0.08, 0.3, mat('glass', '#F4F8FF', 0.1), 16, parent=root)
    return root


def toys():
    root = empty('toys')
    cols = ['#E53946', '#3D7BFF', '#FFC82E', '#2DC47E']
    rnd = random.Random(11)
    for k in range(5):
        x, y = rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3)
        z = 0.08 + (k == 4) * 0.16
        col = cols[k % 4]
        b = rbox(f'brick{k}', (x, y, z), (0.32, 0.16, 0.16), mat('toy' + col, col, 0.25), bevel=0.015, parent=root, rot=(0, 0, rnd.uniform(0, 3)))
        for j in (-1, 1):
            cyl(f'stud{k}{j}', (x + j * 0.07 * math.cos(b.rotation_euler.z), y + j * 0.07 * math.sin(b.rotation_euler.z), z + 0.1), 0.04, 0.04, mat('toy' + col, col, 0.25), 12, parent=root)
    return root
