/* ホラー耐性チェック：一覧に出す情報と、ページの中身 */
const T = require('../../play/horror-check/types.js');
module.exports = {
    slug: 'horror-check', released: '2026-12-19', updated: '2026-12-24', genre: 'horror', langs: ['ja', 'en'],
    color: '#3A4466', app: 'dotgacha', schemaGenre: ['Horror', 'Maze'], webgl: true,
    ids: T.TYPES.map((t) => t.id), colors: Object.fromEntries(T.TYPES.map((t) => [t.id, t.color])),
    meta: {
        ja: {
            title: 'ホラー耐性チェック', time: '3分',
            catch: '暗い迷路で化け物から逃げる。逃げ方でホラー耐性がわかる。',
            seoTitle: 'ホラー耐性チェック｜逃げ方で診断する無料3Dホラーゲーム - PIKTAF STUDIO',
            seoDesc: '暗い3D迷路で化け物から逃げ、オルゴールの鳴る出口をめざす無料ホラーゲーム。質問ではなく逃げ方から、ホラー耐性を%と全8タイプで診断します。約3分、登録なし、スマホ・PCのブラウザで遊べます。',
            ogTitle: 'ホラー耐性チェック｜化け物から逃げきれるか', ogDesc: '暗い迷路で化け物から逃げろ。怖いときの動き方から、ホラー耐性を判定。',
            resultTitle: 'ホラー耐性「{type}」だった｜ホラー耐性チェック', resultDesc: '{lead} 暗い迷路で化け物から逃げるブラウザゲーム。',
            about: [
                '目が覚めると、そこは知らない建物の中。懐中電灯の明かりだけをたよりに、オルゴールの音が鳴る出口をめざす、一人称の3Dホラー迷路です。',
                '建物の中には、もうひとり歩いているものがいます。走れば速いけれど、足音で気づかれる。立ち止まれば、それだけ近づいてくる。迷路は遊ぶたびに変わります。',
                '終わると、質問に答えるのではなく「怖いときに実際どう動いたか」（固まった時間、行き止まりに入った回数、あわてて振り返った回数など）から、ホラー耐性を%とタイプで判定します。'
            ],
            faq: [
                ['無料ですか？', 'はい。登録もインストールもいりません。'],
                ['スマホで遊べますか？', '遊べます。画面の左側をドラッグすると歩き、右側をドラッグすると見回せます。'],
                ['急に驚かされますか？', '急に大きな音が鳴る演出や、激しい点滅はありません。追いかけられる怖さと、足音の怖さです。'],
                ['音は必要ですか？', '音なしでも遊べますが、出口の方向はオルゴールの音で伝えるので、イヤホンがあると有利です。']
            ]
        },
        en: {
            title: 'How Scared Are You?', time: '3 min',
            catch: 'Escape a dark maze. The way you run reveals your horror tolerance.',
            seoTitle: 'How Scared Are You? Free 3D Horror Maze Game in Your Browser',
            seoDesc: 'Get out of a dark 3D maze while something hunts you by sound. How you run, freeze or panic decides your horror tolerance % and your type. Free, about 3 minutes, no download, on phone or PC.',
            ogTitle: 'How Scared Are You? Escape the maze to find out', ogDesc: 'Something is walking in the dark. The way you run reveals your horror tolerance.',
            resultTitle: '“{type}” | How Scared Are You?', resultDesc: '{lead} A free 3D horror maze you can play in your browser.',
            about: [
                'You wake up in a building you don’t know, with only a flashlight. Follow the sound of the music box through a first-person 3D maze and find the way out.',
                'You are not the only one walking in there. Running is fast, but it hears your footsteps. Standing still is quiet, but it keeps getting closer. The maze is different every time.',
                'There are no quiz questions. Your score and type come from what you actually did when you were scared: how long you froze, how many dead ends you hit, and how often you spun around to look behind you.'
            ],
            faq: [
                ['Is it free?', 'Yes. There is nothing to install and no sign-up.'],
                ['Does it work on phones?', 'Yes. Drag on the left side of the screen to walk and on the right side to look around.'],
                ['Are there jump scares?', 'There are no sudden loud noises and no heavy flashing. The fear comes from being followed and hearing footsteps.'],
                ['Do I need sound?', 'You can play without it, but the music box tells you where the exit is, so headphones help.']
            ]
        }
    },
    frame: (t, esc) => `
        <div class="game-frame" id="frame">
            <canvas id="stage" aria-label="${esc(t.stage)}"></canvas>
            <div class="vignette" id="vignette" aria-hidden="true"></div>
            <div class="fade" id="fade" aria-hidden="true"></div>
            <div class="stick" id="stick" hidden aria-hidden="true"><span class="stick-knob" id="stick-knob"></span></div>

            <!-- 遊んでいる間の表示 -->
            <div class="hud" id="hud" hidden>
                <span class="hud-pill stamina" id="stamina">${t.breath} <span class="st-track"><span id="stamina-bar"></span></span></span>
                <button class="hud-pill hud-sound" id="btn-sound" type="button">${t.soundOn}</button>
                <button class="run-btn" id="btn-run" type="button">${t.run}</button>
                <p class="hint" id="hint" hidden>${t.hint}</p>
            </div>

            <!-- タイトル -->
            <div class="overlay" id="scr-title">
                <div class="card">
                    <div class="card-text">
                        <h1 class="kicker">${t.name}</h1>
                        <p class="title">${t.headline}</p>
                        <p class="lead">${t.lead}</p>
                        <ul class="rules">${t.rules.map((r, i) => `<li${i ? '' : ' class="k-pc"'}>${r}</li>`).join('')}</ul>
                        <p class="note">${t.note}</p>
                    </div>
                    <button class="btn btn-pink btn-big btn-block" id="btn-start" type="button">${t.start}</button>
                </div>
            </div>

            <!-- 結果 -->
            <div class="overlay" id="scr-over" hidden>
                <div class="card result">
                    <p class="kicker" id="o-head"></p>
                    <p class="o-you">${t.yourScore}</p>
                    <p class="o-pct"><span id="o-pct">0</span>%</p>
                    <h2 class="o-type" id="o-type"></h2>
                    <p class="o-lead" id="o-lead"></p>
                    <dl class="o-stats" id="o-stats"></dl>
                    <button class="btn btn-x btn-big btn-block" id="btn-share" type="button">𝕏 ${t.share}</button>
                    <button class="btn btn-ghost btn-block" id="btn-retry" type="button">${t.retry}</button>
                </div>
            </div>
        </div>`,
    result: (t, id) => ({ title: t.types[id].title, lead: t.types[id].lead })
};
