"""しのび足サンタのモデルを全部作って glb に書き出す
使い方: python3 tools/blender/build.py [--preview 画像の保存先]
（pip install bpy で入る Blender の Python モジュールを使う）"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import kit
import characters as C
import props as P

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'play', 'shinobi-santa', 'models')
MODELS = {
    'santa': C.santa,
    'papa': lambda: C.adult('papa', '#4F79C9', '#3B5C9E', '#3A2A22', 'short', 'glasses'),
    'mama': lambda: C.adult('mama', '#F08DB8', '#E070A0', '#5A3426', 'long'),
    'dog': C.dog,
    'kidbed': P.kid_bed, 'mamabed': P.mama_bed,
    'sofa': P.sofa, 'table': P.table, 'shelf': P.shelf, 'desk': P.desk, 'tv': P.tv,
    'tree': P.tree, 'present': P.present, 'fireplace': P.fireplace, 'cookies': P.cookies, 'toys': P.toys,
}


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, fn in MODELS.items():
        kit.reset()
        root = fn()
        kit.export(os.path.join(OUT, name + '.glb'), root)
        print('exported', name, os.path.getsize(os.path.join(OUT, name + '.glb')) // 1024, 'KB')
    if '--preview' in sys.argv:
        kit.reset()
        layout = [('kidbed', -3, 2), ('mamabed', 0.5, 2.2), ('sofa', 4.5, 2.4), ('tree', -5.6, -0.5), ('fireplace', -3.2, -1.2),
                  ('table', 0, -1), ('shelf', 3.4, -0.6), ('desk', 6, -0.8), ('tv', 6.2, 1.2), ('present', -1.9, -2.6),
                  ('cookies', -1, -2.6), ('toys', 1.6, -2.8)]
        for name, x, y in layout:
            r = MODELS[name](); r.location = (x, y, 0)
        kit.render_preview(sys.argv[sys.argv.index('--preview') + 1], target=(0.3, 0, 0.6), dist=11, size=1100, height=6, samples=20)


main()
