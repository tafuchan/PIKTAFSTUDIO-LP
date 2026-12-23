# 注文の多い料理店（3D）の作り方

- 設計書: `SPEC.md` ／ 原文と画面の文字: `text.json`（原文どおり。直すときは青空文庫と照合）
- 部屋は Blender（`pip install bpy`、Python 3.13）で作り、光を焼いてブラウザへ持っていく
  1. `python3 textures.py <Codexの絵のフォルダ>` と `python3 lettering.py` で `tex/` を作る
  2. `python3 room_mirror.py out/mirror --look ref 768 512` で試し描き（約20秒）
  3. `python3 room_mirror.py out/mirror --bake` で焼き込み（4コアで約5分）
  4. `node pack.mjs mirror` で圧縮して `play/chumon/a/` へ、`node build.mjs` で `game.js` と字形をしぼったフォントを作る
- `ph.py` は Poly Haven（CC0）の素材を取ってくる。`kit.py` は壁・腰板・扉・窓・布・ランプ・焼き込み、`ornate.py` は金の飾り
- `npm i` に加えて `@gltf-transform/*`・`meshoptimizer`・`sharp` が必要（`tools/package.json`）
