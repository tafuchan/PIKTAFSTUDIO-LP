# 部屋づくりの約束（SPEC.md より優先）

紳士（まるまる太った連れ。幅 0.75 m）が一緒に歩き、先にお手本を見せる。画面は一度も暗転しない: 今の部屋と次の部屋を同時に置き、開いた扉の向こうに**本物の次の部屋**が見え、そのまま歩いて入る。

## 手本
`room_mirror.py`（完成品）と `play/chumon/a/mirror`。作り・質・書き方はこれにそろえる。`kit.py` `ornate.py` は読むだけ（足りない道具は自分の room_*.py の中に書く）。

## 座標とつなぎ
- 1=1m、Z 上、前 +Y。原点 = うしろの扉の床の中心、うしろの壁の内面。正面の壁の内面は y=L。壁の厚み 0.16。次の部屋の原点 = (出口の x, L+0.16)。
- 扉は 0.95×2.15×.045。`door_next` = 正面の壁の扉（表。彫り＋貼り紙）。`door_prev` = うしろの壁の扉（前の部屋の扉の裏。文字を書いた平らな面、`back_plain=True`）。**room_mirror.py の door_next / door_prev / note / dec（文字）/ plate / block / sill / door_trim と同じ組み方**（蝶番の側・y・表裏）にする。ゲームでは敷居をまたいだ瞬間に door_next と次の部屋の door_prev がすりかわるので、材質・彫り・取っ手の位置をそろえること:
  hall→mirror 青 `m_bluewood` ／ mirror→gun 生成り `m_creamwood` ／ gun→safe 黒 `m_lacquer`（rows を1枚+2枚にしてよい）／ safe→perfume 生成りの古い扉 `m_creamwood` ／ perfume→salt 赤茶 `m_darkwood`（色を赤めに）。
- どちらの扉も +Y 方向（歩く向き）へ開く。**各部屋の x −0.55…0.60, y 0…1.1 には何も置かない**。入口から出口まで幅 0.9 m の通り道をあける。
- 出口の x: field 0 / hall 0 / mirror +0.60 / gun −0.40 / safe +0.75 / perfume 0 / salt 0。
- うしろの扉の上に絵（mirror と同じ picture_frame .66×.48）: gun=`pic_2` safe=`pic_3` perfume=`pic_4` salt=`pic_5`。hall は無し。
- 裏の文字の面: 鏡の部屋の `card('blue_back', .70,.90, …)` と同じ置き方。gun=`d_mirror_back` safe=`d_black_back` perfume=`d_cream_back` salt=`d_perfume_back`。表の貼り紙: hall=`n_blue_front` gun=`n_black_front` safe の出口=`n_cream_front` perfume=`n_perfume_front`。文字は必ず正しい向きで読めること（鏡文字に注意。必ず絵で確認）。
- 貼り紙と裏の文字は、開くと一緒に動くよう**別の部品名**で書き出す: `<部屋>_note` と `<部屋>_backtext`（ゲーム側で扉に付ける）。

## 光
- 昼の光（太陽＋窓の面光源）= lmA、ランプ = lmB。`bake2` を使う。部屋の外の world は 0。明るさの目標は SPEC 2.4 の表（承認済みの絵の平均・p98）。**ゲーム画面で** 平均 ±15、白飛び 0.5% 未満。
- 焼き込み: 静止物は `join` して `cull`（見えない面を消す）→ bake2 → export。lmA 2048、lmB 1024。動く物は別部品で、原点を回転の中心（蝶番・掛け具）に置く。**動く物の影は焼きつけない**（visible_shadow=visible_diffuse=False）。大きく動かない家具の影は焼く。
- 景色は `backdrop` という名前の1枚絵（unlit）。窓から斜めに見ても端が切れない大きさにする。両側から見えない側に置く。
- 三角形: 1部屋 14万以下（布 lace は1枚 5千以下）。glb は 1.6MB 以下。

## 出すもの
`tools/chumon3d/room_<id>.py`、`tools/chumon3d/out/<id>/`、`node pack.mjs <id>` で `play/chumon/a/<id>/{room.glb,lmA.webp,lmB.webp,room.json}` と `a/tex/*`。room.json の META は mirror と同じ項目: mats, poly（歩ける床の多角形）, len, eye, entry, boxes [[x,y,半径]…]（ぶつかる家具）, lampPos, さらに **`spots`**: 芝居で使う点の一覧（例 `{"bench":[x,y,z], …}`。物の中心、紳士の立ち位置、プレイヤーの立ち位置など、分かりやすい名前で）。
部品名は SPEC 3 章の Nodes の名前を使う。材質名は部屋の中で一意（名前に brass / gold を含むと金色の補正がかかる）。

## 道具と順番（4コアを全員で共有）
- 試し描き: `S=/tmp/claude-0/s/811223654967/scratchpad; $S/slot.sh python3 room_x.py out/x --look ref 480 320`（**必ず slot.sh を通す**。小さく・少ないサンプルで）。
- 焼き込み: `flock $S/bake.lock python3 -u room_x.py out/x --bake > out/x/log.txt 2>&1`（1回 4〜8 分。`run_in_background` で待つ。順番待ちあり。目標は2回、多くて3回）。形・配置・文字の向き・明るさは焼く前に --look で決めきる。
- ゲームの描画で見る: `NODE_PATH=$(npm root -g) $S/slot.sh node $S/view.js <id> <out.png> 600 400 "x,y,yaw,pitch,eye,紳士x,紳士y,紳士yaw" …`（390×844 でも見る）。**承認済みの絵 `$S/codeximg/sc0N_*.png` と並べて見くらべ**、違いを自分で挙げて直す。
- 質感は `tex/` にある: 壁 wall_0(hall) wall_2(gun) wall_3b(safe) wall_3c(クリームの間) wall_4b(perfume) wall_5b/wall_5c(salt)、床 floor_check/floor_plum/floor_red/m_boards、runner, painting, board（看板の地）, n_board（文字入り看板）, jar_blue, m_iris, apron(透過), susuki_a/b(透過), hills_far/near(透過), sky_pano, m_brick, tex_roof, m_dirt, tex_ground, bg_<部屋>, d_glass_*（金の文字）, d_last_front（銀の文字）。足りない絵は `$S/codeximg/run.sh 名前 比率 "説明"` で作れる（人・動物・文字は描かせない）。**ただし承認済みの絵に無い新しいモチーフ・置き物は足さない。**
- git には触らない（commit しない）。play/chumon/src と他の人のファイルを変えない。`/tmp` 直下に書かない。
