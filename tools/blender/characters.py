"""人物と犬のモデル。各部品は関節の位置を原点にしてあり、three.js 側で回して動かす。
部品の名前: body / head / arm_L / arm_R / leg_L / leg_R（犬は head / tail / leg_*）"""
import math
from kit import mat, ellipsoid, rbox, cyl, torus, skin, empty, join, parent_keep

SKIN = '#F6C9A8'


def face(prefix, head_c, r, parent, eye_style='open', cheeks=True, brows='#5A3A2A', nose=True):
    """顔のパーツ（目・ほお・眉・鼻）。head_c は頭の中心、r は頭の半径"""
    x0, y0, z0 = head_c
    eye_m = mat('eye', '#1E1B24', 0.15)
    hi_m = mat('eye_hi', '#FFFFFF', 0.2, emit='#FFFFFF', emit_strength=0.3)
    parts = []
    for s in (-1, 1):
        ex, ey, ez = x0 + s * r * 0.36, y0 - r * 0.9, z0 + r * 0.08
        if eye_style == 'open':
            parts.append(ellipsoid(f'{prefix}eye{s}', (ex, ey, ez), (r * 0.11, r * 0.07, r * 0.15), eye_m, 16, 10))
            parts.append(ellipsoid(f'{prefix}eyehi{s}', (ex + r * 0.03, ey - r * 0.05, ez + r * 0.05), (r * 0.035, r * 0.02, r * 0.035), hi_m, 8, 6))
        else:
            parts.append(rbox(f'{prefix}eyec{s}', (ex, ey + r * 0.02, ez - r * 0.02), (r * 0.24, r * 0.05, r * 0.05), eye_m, bevel=r * 0.02))
        if brows:
            parts.append(rbox(f'{prefix}brow{s}', (ex, ey - r * 0.02, ez + r * 0.27), (r * 0.26, r * 0.06, r * 0.06), mat('brow' + brows, brows, 0.8), bevel=r * 0.025, rot=(0, s * 0.15, 0)))
        if cheeks:
            parts.append(ellipsoid(f'{prefix}cheek{s}', (x0 + s * r * 0.55, y0 - r * 0.78, z0 - r * 0.22), (r * 0.16, r * 0.05, r * 0.1), mat('cheek', '#F59AA0', 0.7), 12, 8))
    if nose:
        parts.append(ellipsoid(f'{prefix}nose', (x0, y0 - r * 1.0, z0 - r * 0.12), (r * 0.12, r * 0.1, r * 0.1), mat('nose', '#F0A889', 0.55), 12, 8))
    for p in parts:
        parent_keep(p, parent)
    return parts


# ---------------------------------------------------------------- サンタ
def santa():
    red = mat('santa_red', '#C8202F', 0.55, sheen=0.4)
    fur = mat('fur', '#FBF7F0', 0.95, sheen=0.8)
    black = mat('boot', '#1F1A1E', 0.35)
    gold = mat('gold', '#E9B53A', 0.25, metal=0.9)
    skin_m = mat('skin', SKIN, 0.55)
    glove = mat('glove', '#2B2A2F', 0.6)
    sack_m = mat('sack', '#B48A57', 0.9, sheen=0.3)

    root = empty('santa')
    body = empty('body', (0, 0, 0), root)
    # 胴体（丸いお腹）
    ellipsoid('belly', (0, 0, 1.28), (0.47, 0.42, 0.52), red, parent=body)
    ellipsoid('chest', (0, 0.02, 1.62), (0.4, 0.34, 0.3), red, parent=body)
    torus('hem', (0, 0, 0.86), 0.4, 0.075, fur, parent=body, scale=(1, 0.9, 1))
    torus('belt', (0, 0, 1.17), 0.46, 0.06, black, parent=body, scale=(1.0, 0.9, 1.2))
    rbox('buckle', (0, -0.44, 1.17), (0.2, 0.05, 0.16), gold, bevel=0.02, parent=body)
    rbox('buckle_in', (0, -0.465, 1.17), (0.11, 0.02, 0.08), black, bevel=0.01, parent=body)
    rbox('placket', (0, -0.4, 1.42), (0.09, 0.08, 0.5), fur, bevel=0.035, parent=body, rot=(-0.12, 0, 0))
    torus('collar', (0, 0, 1.84), 0.2, 0.07, fur, parent=body)
    # 背中の袋
    sack = ellipsoid('sack', (0, 0.48, 1.45), (0.36, 0.28, 0.44), sack_m, parent=body)
    skin('sack_top', [(0, 0.5, 1.84, 0.1), (0.02, 0.52, 2.0, 0.07), (0.06, 0.55, 2.08, 0.05)], sack_m, subsurf=1, parent=body)
    torus('sack_tie', (0, 0.5, 1.86), 0.09, 0.025, mat('rope', '#7A4F2E', 0.9), parent=body)

    # 頭（首の位置が原点）
    head = empty('head', (0, 0, 1.88), body)
    hc = (0, -0.02, 2.12)
    ellipsoid('face', hc, (0.27, 0.26, 0.27), skin_m, parent=head)
    face('s_', hc, 0.27, head, brows='#F4F1EC')
    # ひげ（もこもこを重ねる）
    for i, (x, y, z, sx, sy, sz) in enumerate([
        (0, -0.16, 1.93, 0.27, 0.16, 0.22), (-0.16, -0.12, 1.99, 0.14, 0.12, 0.17), (0.16, -0.12, 1.99, 0.14, 0.12, 0.17),
        (0, -0.2, 1.8, 0.17, 0.12, 0.13), (-0.08, -0.22, 2.03, 0.12, 0.06, 0.05), (0.08, -0.22, 2.03, 0.12, 0.06, 0.05)]):
        ellipsoid(f'beard{i}', (x, y, z), (sx, sy, sz), fur, 18, 12, parent=head)
    ellipsoid('mouth', (0, -0.245, 1.99), (0.05, 0.02, 0.025), mat('mouth', '#8A3A3A', 0.6), 10, 6, parent=head)
    for s in (-1, 1):
        ellipsoid(f'ear{s}', (s * 0.27, 0, 2.12), (0.05, 0.07, 0.09), skin_m, 12, 8, parent=head)
    # 帽子（後ろに垂れる）
    torus('brim', (0, 0, 2.3), 0.26, 0.075, fur, parent=head, scale=(1, 1.02, 1))
    skin('hat', [(0, 0.0, 2.3, 0.26), (0, 0.04, 2.5, 0.2), (0, 0.14, 2.66, 0.13), (0, 0.3, 2.7, 0.08), (0, 0.42, 2.56, 0.05)], red, parent=head)
    ellipsoid('pom', (0, 0.44, 2.5), (0.09, 0.09, 0.09), fur, parent=head)

    # 腕（肩が原点）
    for s, side in ((-1, 'L'), (1, 'R')):
        sh = (s * 0.42, 0, 1.68)
        arm = skin(f'arm_{side}_m', [(*sh, 0.14), (s * 0.55, -0.02, 1.43, 0.13), (s * 0.6, -0.06, 1.2, 0.11)], red)
        cuff = torus(f'cuff{side}', (s * 0.6, -0.06, 1.17), 0.1, 0.045, fur)
        hand = ellipsoid(f'hand{side}', (s * 0.61, -0.07, 1.04), (0.1, 0.1, 0.11), glove)
        thumb = ellipsoid(f'thumb{side}', (s * 0.55, -0.15, 1.07), (0.04, 0.04, 0.05), glove, 10, 8)
        a = join(f'arm_{side}', [arm, cuff, hand, thumb], origin=sh)
        parent_keep(a, body)

    # 脚（股関節が原点）
    for s, side in ((-1, 'L'), (1, 'R')):
        hip = (s * 0.19, 0, 0.92)
        leg = skin(f'leg_{side}_m', [(*hip, 0.17), (s * 0.2, 0, 0.62, 0.15), (s * 0.2, 0, 0.34, 0.13)], red)
        cuffb = torus(f'bootcuff{side}', (s * 0.2, 0, 0.33), 0.14, 0.05, fur)
        boot = skin(f'boot{side}', [(s * 0.2, 0.0, 0.32, 0.14), (s * 0.2, 0.0, 0.1, 0.13), (s * 0.2, -0.16, 0.08, 0.11)], black)
        sole = rbox(f'sole{side}', (s * 0.2, -0.07, 0.025), (0.26, 0.42, 0.05), black, bevel=0.02)
        lg = join(f'leg_{side}', [leg, cuffb, boot, sole], origin=hip)
        parent_keep(lg, body)
    return root


# ---------------------------------------------------------------- 大人（パパ・ママ）
def adult(name, top, bottom, hair, hair_style, accessory=None):
    top_m = mat(name + '_top', top, 0.75, sheen=0.5)
    bot_m = mat(name + '_bot', bottom, 0.75, sheen=0.5)
    hair_m = mat(name + '_hair', hair, 0.5, sheen=0.3)
    skin_m = mat('skin', SKIN, 0.55)
    slip = mat(name + '_slip', '#E8DCCB', 0.9)
    root = empty(name)
    body = empty('body', (0, 0, 0), root)
    # 胴体
    skin('torso', [(0, 0, 1.0, 0.3), (0, 0, 1.3, 0.32), (0, 0, 1.6, 0.33), (0, 0, 1.78, 0.2)], top_m, subsurf=2, parent=body)
    ellipsoid('hips', (0, 0, 1.0), (0.3, 0.25, 0.2), bot_m, parent=body)
    ellipsoid('shoulders', (0, 0, 1.68), (0.36, 0.26, 0.14), top_m, parent=body)
    torus('collar', (0, 0, 1.8), 0.13, 0.04, mat(name + '_collar', '#FFFFFF', 0.8), parent=body)
    if hair_style == 'long':  # パジャマのワンピース風の裾
        skin('skirt', [(0, 0, 1.1, 0.33), (0, 0, 0.82, 0.37), (0, 0, 0.6, 0.4)], top_m, subsurf=2, parent=body)
    # 頭
    head = empty('head', (0, 0, 1.82), body)
    hc = (0, 0, 2.08)
    ellipsoid('face', hc, (0.25, 0.25, 0.27), skin_m, parent=head)
    ellipsoid('neck', (0, 0, 1.86), (0.11, 0.11, 0.12), skin_m, 12, 8, parent=head)
    face(name[0] + '_', hc, 0.26, head, brows=hair)
    ellipsoid('mouth', (0, -0.235, 1.97), (0.05, 0.02, 0.02), mat('mouth2', '#B8595E', 0.6), 10, 6, parent=head)
    for s in (-1, 1):
        ellipsoid(f'ear{s}', (s * 0.25, 0, 2.08), (0.05, 0.06, 0.08), skin_m, 12, 8, parent=head)
    if hair_style == 'short':
        ellipsoid('hair', (0, 0.03, 2.2), (0.27, 0.27, 0.2), hair_m, parent=head)
        ellipsoid('bangs', (0.04, -0.17, 2.25), (0.2, 0.1, 0.08), hair_m, 14, 8, parent=head)
    else:
        ellipsoid('hair', (0, 0.03, 2.18), (0.28, 0.28, 0.23), hair_m, parent=head)
        skin('hair_back', [(0, 0.12, 2.15, 0.26), (0, 0.16, 1.9, 0.24), (0, 0.15, 1.72, 0.18)], hair_m, subsurf=2, parent=head)
        ellipsoid('bangs', (-0.06, -0.18, 2.24), (0.2, 0.09, 0.08), hair_m, 14, 8, parent=head)
    if accessory == 'glasses':
        gm = mat('glass_frame', '#2A2A35', 0.3, metal=0.4)
        for s in (-1, 1):
            torus(f'lens{s}', (s * 0.095, -0.245, 2.1), 0.065, 0.012, gm, parent=head, rot=(math.pi / 2, 0, 0))
        rbox('bridge', (0, -0.25, 2.11), (0.06, 0.015, 0.015), gm, bevel=0.005, parent=head)
    # 腕
    for s, side in ((-1, 'L'), (1, 'R')):
        sh = (s * 0.34, 0, 1.68)
        arm = skin(f'arm_{side}_m', [(*sh, 0.11), (s * 0.42, 0, 1.4, 0.095), (s * 0.45, -0.02, 1.12, 0.085)], top_m)
        hand = ellipsoid(f'hand{side}', (s * 0.46, -0.03, 1.04), (0.075, 0.07, 0.09), skin_m)
        a = join(f'arm_{side}', [arm, hand], origin=sh)
        parent_keep(a, body)
    # 脚
    for s, side in ((-1, 'L'), (1, 'R')):
        hip = (s * 0.15, 0, 0.98)
        leg = skin(f'leg_{side}_m', [(*hip, 0.13), (s * 0.15, 0, 0.55, 0.11), (s * 0.15, 0, 0.14, 0.09)], bot_m)
        foot = skin(f'slipper{side}', [(s * 0.15, 0.04, 0.06, 0.08), (s * 0.15, -0.14, 0.05, 0.08)], slip, subsurf=2)
        lg = join(f'leg_{side}', [leg, foot], origin=hip)
        parent_keep(lg, body)
    return root


# ---------------------------------------------------------------- 犬（柴犬ふう）
def dog():
    fur_m = mat('dog_fur', '#D9934A', 0.85, sheen=0.6)
    cream = mat('dog_cream', '#F6E6CF', 0.85, sheen=0.6)
    dark = mat('dog_dark', '#2A2224', 0.3)
    collar = mat('dog_collar', '#D83A4A', 0.5)
    root = empty('dog')
    body = empty('body', (0, 0, 0), root)
    skin('torso', [(0, 0.38, 0.55, 0.22), (0, 0.05, 0.57, 0.24), (0, -0.3, 0.6, 0.23)], fur_m, subsurf=2, parent=body)
    ellipsoid('chest', (0, -0.36, 0.52), (0.16, 0.12, 0.17), cream, parent=body)
    torus('collar', (0, -0.42, 0.73), 0.14, 0.03, collar, parent=body, rot=(0.5, 0, 0))
    ellipsoid('tag', (0, -0.56, 0.64), (0.035, 0.012, 0.035), mat('gold', '#E9B53A', 0.25, metal=0.9), 10, 6, parent=body)
    head = empty('head', (0, -0.45, 0.78), body)
    ellipsoid('skull', (0, -0.55, 0.92), (0.2, 0.19, 0.18), fur_m, parent=head)
    ellipsoid('cheekL', (-0.1, -0.66, 0.86), (0.1, 0.09, 0.08), cream, 14, 10, parent=head)
    ellipsoid('cheekR', (0.1, -0.66, 0.86), (0.1, 0.09, 0.08), cream, 14, 10, parent=head)
    ellipsoid('snout', (0, -0.73, 0.86), (0.09, 0.11, 0.07), cream, 14, 10, parent=head)
    ellipsoid('nose', (0, -0.84, 0.89), (0.035, 0.025, 0.028), dark, 10, 6, parent=head)
    eyes = empty('eyes', (0, -0.7, 0.96), head)
    for s in (-1, 1):
        ellipsoid(f'eye{s}', (s * 0.08, -0.72, 0.97), (0.028, 0.015, 0.03), dark, 10, 6, parent=eyes)
        skin(f'earD{s}', [(s * 0.11, -0.52, 1.04, 0.06), (s * 0.13, -0.53, 1.17, 0.02)], fur_m, subsurf=1, parent=head)
    tail = skin('tail', [(0, 0.55, 0.62, 0.07), (0, 0.62, 0.8, 0.07), (0, 0.55, 0.92, 0.06), (0, 0.45, 0.88, 0.05)], fur_m, origin=(0, 0.55, 0.62))
    tail.name = 'tail'
    parent_keep(tail, body)
    for name, x, y in (('leg_FL', -0.12, -0.28), ('leg_FR', 0.12, -0.28), ('leg_BL', -0.12, 0.3), ('leg_BR', 0.12, 0.3)):
        l = skin(name + '_m', [(x, y, 0.5, 0.075), (x, y - 0.02, 0.25, 0.06), (x, y - 0.05, 0.05, 0.06)], fur_m)
        paw = ellipsoid(name + 'paw', (x, y - 0.07, 0.04), (0.065, 0.08, 0.04), cream, 10, 6)
        lg = join(name, [l, paw], origin=(x, y, 0.5))
        parent_keep(lg, body)
    return root
