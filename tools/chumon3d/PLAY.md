# 部屋の筋書きの約束（操作と芝居。SPEC.md より優先）

## いちばん大事なこと（依頼主の言葉）
- 「操作が分かりにくい」→ **手のマーク(goal)だけを追えば最後まで行ける**。手は常に1つだけ。タップ＝そこまで自動で歩いて触る。こする操作は `strokes`（どの向きでもよく、つつくだけでも進む）。新しい操作の種類は増やさない。
- 「難しいのはストーリーの演出」→ **紳士の芝居で見せる**。先にお手本→わきへよけて「どうぞ」→プレイヤー→紳士がよろこぶ。紳士はだんだん料理になっていくのに気づかず、ずっとにこにこ。塩の部屋で初めて笑顔が消える。
- 「暗転とかで途切れないようにして」→ 画面を暗くして場面を切りかえない。カメラを瞬間移動させない（必ず glide / ride）。待つだけの時間は 4 秒まで。お手本は1つ 5〜9 秒で、「とばす」（app.ff）が効く。
- 部屋ごとに 35〜50 秒。せりふは `ui.line(id)`（text.json の原文のみ。勝手に足さない）。操作の短い言葉は text.json の `ui` に足してよい（ひらがな中心、10字くらい）。

## 手本
`src/r_mirror.js`（完成品）、`src/stage.js`（扉・どうぞ・ほめる・strokes）、`src/main.js`（app の仕組み）、`src/gent.js`（紳士）、`src/lens.js`（顔のクリーム・水・塩・涙）、`src/audio.js`。

## 部屋の筋書きファイル `src/r_<id>.js` の形
`export default { exitX, next, floor, mark:{x,y,yaw}（入ってきた紳士の立ち位置。通り道をふさがない）, probes:[[x,y]…4〜5点], key:{x,y,h,c,i}（紳士にあたる窓の光）, async setup(app,room), enter(app,room), shut(), start(app,room), step(app)?, update(app,room,dt,t), goal(), demo(), canTurn(), greet(), leave()? }`
- 座標: 今の部屋の原点が世界の原点（`V(x, 奥, 高さ)`）。`setup` はうらで読みこむとき（まだ前の部屋にいる）に呼ばれるので、**紳士・カメラ・音・ui に触らない**。物は必ず `room.root.add`。`enter` = 敷居をまたいだ瞬間（紳士もプレイヤーもまだ歩いている。必ず `room.arrive()`）。`start` = 入り終わって操作できる時。
- 目標: `goal()` は `{label, at:V(...), t:target}`（タップ）か `{label, m:'down'|'side', n, of}`（こする）か null。`demo()` が true の間は手を出さず「とばす」を出す。
- 待ち時間は `app.wait`（部屋を出ると続きが捨てられる）。`app.grab()/app.free()` は必ず対にする。`setTimeout` は使わない（早送り・コマ送りが効かないため）。
- 終わったら `app.reveal()`（次の部屋を置く）→ 扉が開く→ `goal` が扉を指す → `room.push()` が `app.pass` する。次の部屋がまだ読めていなければ reveal が待つ。
- 触れる物は全部、順番を守らなくても壊れないこと。途中で離れる・同じ物を2度触る・お手本中に触る、を必ず考える。用がすんだ物は `off`。
- 紳士の着がえ・状態は部屋をまたいで続く。`enter` で「この部屋に入る時の姿」を必ず設定し直す（途中の部屋から始めても正しい姿になる）。同じくプレイヤーの状態（`app.flags`、lens のクリーム残り、`post` の uSour など）も `enter` で合わせる。

## 物語（部屋ごとの芝居）
**field（野原 → 玄関）** 題名画面はここ（紳士は道の先でこちらに背を向け、腹をさすっている）。「あるく」→ `field.start`。紳士が道を歩きだし、手のマークは道の先 → 家の看板 `field.sign`（紳士が指さす）→ 玄関 `field.porch`。タップ2〜3回で玄関に着く。途中ですすきがゆれ、風、家の灯が1つずつともる。ガラス戸の金文字を読み（`glass_front`）、両開きの戸を「おす」→ 戸ごしに本物の廊下が見えていて、そのまま入る。
**hall（廊下）** 短い部屋（20〜25秒）。入るとガラス戸が閉まり、外の風の音がふっと消える。紳士がふり返って戸の裏の文字を見つけ大よろこび `hall.back_read` → `hall.back_read2`。おなかをぽんとたたく。青い扉へ歩き、貼り紙を読む。`hall.door`。プレイヤーは扉を押すだけ。ただし額の絵（空のお皿）に紳士が見とれる小さな間を入れる。
**gun（銃）** ふり返って裏の文字を読む `gun.back_read`。紳士が背中の銃を台に置き、弾のベルトも外す → どうぞ → プレイヤーは銃を置く（タップ。銃が画面の右下から台へ動く）→ 弾をベルトから並べる（こする6回 or タップ）。黒い扉の貼り紙 `gun.front_read` `gun.front_read2`。紳士が帽子・外套をかけ、靴をぬぐ（はだし/くつ下でぺたぺた。シャツ姿になる）→ プレイヤーも帽子・外套・靴（1つずつタップ、または3回で3つ。画面の上端が明るくなる・目の高さが3cm下がる・足音が bare）。台の下の古い靴の列に気づく `gun.shoes_seen`。
**safe（金庫 → クリーム）** 扉の裏を読む。紳士がネクタイピン・眼鏡…でなく「ピンと財布」を金庫へ。プレイヤーの物（ピン・カフス・財布・眼鏡）を金庫へ（1回のタップで1つ、計4回。眼鏡を置くと遠くがぼやけ uBlur≈.25、部屋を出るまで少し残す）。扉をしめる → 鍵がぱちん `safe.locked` `safe.locked2`。このとき**鍵を取れる**（手のマークは指さない。触った人だけ `app.flags.key=true`。画面の下に小さく見える）。アーチをくぐって壺へ。貼り紙を紳士が読む `safe.cream_read` `safe.cream_read2`。紳士が顔と手にクリームを塗る（g.cream 0→1。とても幸せそう。こっそり一口なめる）→ プレイヤーが画面いっぱいに塗る（m:'side'、lens.stroke 'cream'、8割で完了。手のマークは lens.gap() を指す）→ まばたきのようにクリームが薄れ、ふちに残る。離れると、食堂の椅子が3つともこちらを向いている。
**perfume（香水）** 扉の裏 `耳にもよく`: 紳士が耳に塗り忘れたと気づき、壺から耳へ `perfume.ears`。プレイヤーも左右の耳（画面の左端・右端を1回ずつこする。片耳ずつ音がこもって戻る）。扉の貼り紙。紳士が香水を頭にふりかける（g.wet 0→1。くんくん…変な顔 `perfume.poured`）→ プレイヤーが瓶をふる（m:'down' 5回。上からしずくが流れ lens water, drip、画面がすっぱい黄緑 uSour に1.5秒そまって薄く残る）`perfume.poured2`。その間にエプロンが消えている。夕日が沈んでいく。
**salt（塩）** 音楽が止まる。はだしの足音だけ。扉の裏の長い文字を紳士が読む。笑顔が消えていく `salt.read`→`salt.read2`→`salt.realise`。紳士が扉を押す（がたがた）`salt.push`、皿と塩入れが壁でがたがた。鍵穴に青い目が2つ開く。紳士の顔が**くしゃくしゃの紙くず**になる（g crumple）。声 `salt.v1`〜`v6`。ここで選べる（下の「結末」）。
**plate（皿）** 塩をすりこんだ人だけが入る。
## 結末（4つ。どれも暗転で切らず、今の場面から続けて見せる）
塩の部屋で目が開いたあと、手のマークは **塩の壺「しおをもみこむ」** を指す（素直に従うと食べられる）。それ以外の選び方:
1. `kekko`「大へん結構なお客」: 塩を3回もみこむ（strokes, lens salt）→ `salt.salting`、さいごの扉がひとりでに開く → 皿の間へ歩いて入る → 皿の上に乗るようにカメラが下がり、上から銀のふたが降りてきて閉じる（この暗さは物語の中の暗さ）→ 結果。
2. `kamikuzu`「紙くずの顔」（原作の結末）: 従わず 20 秒くらい待つ、または「いやだ」= 塩の壺以外を触る/涙をぬぐう。涙が下からたまり（lens.rise）、ぬぐうたび部屋が変わる。→ 犬の声 `salt.dogs`、うしろの扉が破れ、足あとだけが2組走りこみ、さいごの扉へ飛びこむ。`salt.dogs2` → 部屋が**煙になって消え**（上から溶ける。カメラは切らない）、気づくと野原。紳士は紙くず顔で震えている。枝に上着、草に靴と財布 `end.hunter` `end.kamikuzu` → 結果。
3. `hikeba`「引けばよかった」: うしろの扉を**引く**（ふりむいて下へなでる）。`salt.pulled` → 扉の向こうはもう野原。2人で走って出る。ふり返ると野原に扉だけが立っている → 結果。扉の「引」の札はずっと見えていた。
4. `heiten`「山猫軒、閉店」: 鍵を持っていれば、鍵穴に「かぎをしめる」の手のマークも出せる（塩の次、小さく2つめ…ではなく、扉に近づいたときだけ手がそちらを指す）。ぱちん。目が閉じる `salt.locked` → 家が煙になり、鍵のかかった扉が1枚だけ野原でがたがた → 結果。
## 結果画面
今の場面の絵はそのまま（ゆっくり動きつづける）、下から紙が1枚上がってくる: 題名（Kaisei Decol）、短い一言、「Xでポスト」「もういちど」「見つけた結末 n / 4」（localStorage、使えなくても壊れない）。もういちど = ページを読み直さずに野原から。`app.finish(id)` を呼ぶと出る（ui 担当）。計測 `window.gtag` があれば `game_start` / `game_result {game:'chumon', result:id}`。

## 追加の道具（土台は完成。ここに書いた物だけ使えば足りる）
**並行作業のビルド**: `ONLY=gun OUT=$S/dev_gun node tools/chumon3d/build.mjs`（自分の部屋だけ本物、ほかは筋書きなし）。配信は `python3 -m http.server <自分のポート> -d $S/dev_gun`。**`node tools/chumon3d/build.mjs` を引数なしで動かさない**（共通の game.js に触るため）。`src/text.js` は text.json から自動で書かれる。必要な操作の言葉は text.json `ui` に用意済み（walk to_sign to_porch see put_gun put_rounds do_rounds hang_hat hang_coat off_boots put_pin put_cuff put_wallet put_glasses shut_safe cream do_cream ears do_ears perfume do_perfume salt do_salt wipe do_wipe pull lock go_in door）。足りなければ報告に書く。
**stage.js**: `rest(o, hide)` = setup で最後の置き場所をおぼえて隠す / `put(app, o, {from:'hand'|世界の点, sec, arc, turn, hand})` = 手もと（または紳士の手 `g.world('handR')`）からそこへ動かす / `blob(room, x, y, z, w, d, {a, normal, parent})` = 丸い影（動く部品の足もと・壁に必ず敷く。parent に部品を渡さない限り動かないので、置いてから見せる） / `smoke(app, room, 世界の点, {n,r,up,size,sec})` / `doors, invite, glad, praise, him, strokes, stand, V, center, near, swing`。
**main.js**: `app.flip()` = 今の部屋を半回転して置きなおす（見た目は不変）。うしろの扉から出る前に呼ぶ。以後 `V()` の座標は使えないが、扉は `{x:0,y:0}`、進む向きは -z。`app.pass({to:'end', open})` でそのまま出られる。/ `app.melt({to:'end', at:[x,y], sec, keep:[x0,x1,y0,y1], onLevel})` = 今の部屋が上から煙になって消え、同じ場所に野原が現れる。at = 今の部屋の原点が野原のどこか。終わると部屋は 'end' に切りかわり `enter` が呼ばれる（`start` は自分で呼ぶ: `app.script.start(app, app.room)`）。先に `app.load('end')` しておく。
**姿**: 部屋へ入るときの服・クリーム・酢・はだし・眼鏡のぼけは `arriveAs`（stage.js）が自動で合わせる。部屋の中で変わる分だけ筋書きが行う。gun を出る時 = 帽子・外套・靴・くつ下・銃なし、`app.flags.bare = true`。safe を出る時 = ネクタイなし・cream(1)・画面のふちにクリーム。perfume を出る時 = wet(1)、uSour≈.12。
**紳士の新しい動き**: `g.wear({...})`、`g.cream/wet/salt(k, sec)`、`g.emote({fear|cry|tear|crumple})`、`g.putHand('L'|'R', fn, opts)`、`g.tremble(k,sec)`、`g.bow() g.wipe(sec,{hand}) g.fall() g.runTo(x,y,face,v)`。着がえは一瞬で切りかわるので、手で体をなでる動き＋布の音＋カメラの向き（物のほうを見る）で見せる。脱いだ物は部屋の部品（gun_hat_his など）を `put(from: 紳士の手)`。
**声**: `g.say(秒)` で口が動く。せりふは `ui.line`。
**音（audio）**: clink(p) coin round rifle cloth(v) boot metal safeShut lockUp squish(v) lick drop(p) pour(sec) sniff cork lid salt(v) plates(v) heart(v) eyeOpen bark dogs(n,v) yowl burst paper fade(sec) bell、続く音 `set('cream'|'brush'|'scrub'|'wind'|'lace', 音量, 高さ)`、`mood(id)`（部屋に入ると自動）。
**布のゆれ**: 左の壁の窓なら `room.windX.value = -1`。
**影の色**: `app.post.u.uLift`（1 = ふつう、皿の間は .15 まで下げる）。
**結末の合図**: `app.flags.how = 'kamikuzu' | 'hikeba' | 'heiten'` を入れてから end を出す。end（r_end.js、野原の「おわり用」）が残りの芝居と `app.finish(how)` をする。`kekko` は plate がする。

## 結末のつなぎ（salt と end の約束）
- **kamikuzu**: salt の中で犬が走りこみ、さいごの扉へ飛びこむ → `app.flags.how='kamikuzu'`; `await app.melt({to:'end', at:[.35, 9.0], sec:5})`; `app.script.start(app, app.room)`。end では紳士は `crumple:1` でふるえている。
- **heiten**: 鍵をしめたあと `keep:[-.80,.80,5.02,5.62]` を付けて同じ melt。さいごの扉だけが野原に残る（end の座標で x -.45〜1.15, 奥 14.0〜14.6）。扉のがたがたは end が `app.prev.node.salt_door` をゆらして行う。
- **hikeba**: `room.behind(true)` のかわりに（doors の `onBack` で true を返す）→ `app.flags.how='hikeba'`; 扉を少し引いて「…あ。」→ `app.flip()` → `app.pass({to:'end', open: うしろの扉を開ききる})`（紳士は走る）。end は野原の歩きだし（0,1.25）に着く。`enter` のあと end が、ふり返りながら `app.prev`（塩の部屋）の portalOn を 0 にし、`meltKeep`（扉のまわり）を残して `melt` を下げ、扉だけにする。`shutAfter` を長くして（結末まで片づけない）扱う。
