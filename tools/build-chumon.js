#!/usr/bin/env node
/* 注文の多い料理店 3D脱出：ゲームのまとめ（esbuild）、結果ごとの共有ページ、OGP画像とサムネイル
   使い方: node tools/build-chumon.js        （game.js と結果ページ）
          node tools/build-chumon.js --og   （OGP画像・サムネも Playwright で書き出す。
                                              先に リポジトリ直下で python3 -m http.server 8123 を起動しておく） */
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const D = require('../play/chumon/results.js');

const ROOT = path.join(__dirname, '..');
const GAME = path.join(ROOT, 'play/chumon');
const BASE = 'https://piktaf-studio.com/play/chumon/';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function bundle() {
    esbuild.buildSync({
        entryPoints: [path.join(GAME, 'src/main.js')],
        bundle: true, minify: true, format: 'iife', target: 'es2019',
        nodePaths: [path.join(__dirname, 'node_modules')],
        outfile: path.join(GAME, 'game.js'),
        legalComments: 'none',
        banner: { js: '/* 注文の多い料理店 3D脱出 - PIKTAF STUDIO / three.js (MIT License) */' }
    });
    console.log('game.js', (fs.statSync(path.join(GAME, 'game.js')).size / 1024).toFixed(0) + 'KB');
}

function resultPage(r) {
    const title = `「${r.title}」でした｜注文の多い料理店 3D脱出`;
    const desc = `${r.lead} 宮沢賢治『注文の多い料理店』を歩く3D脱出ゲーム。何枚目の扉で気づく？`;
    const url = `${BASE}r/${r.id}/`;
    return `<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}">
    <link rel="canonical" href="${BASE}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="PIKTAF STUDIO">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${BASE}og/${r.id}.jpg">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="/favicon.ico" sizes="32x32">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;700;800&family=Shippori+Mincho+B1:wght@800&display=swap">
    <link rel="stylesheet" href="/css/play.css">
    <link rel="stylesheet" href="/play/chumon/style.css">
    <script>(function(){var t=null;try{t=localStorage.getItem('theme')}catch(e){}if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t)})();</script>
    <script src="/js/analytics.js"></script>
</head>
<body>
    <header class="topbar"><div class="wrap topbar-inner">
        <a href="/" class="logo"><span class="logo-mark" aria-hidden="true"></span>PIKTAF STUDIO</a>
        <nav class="topnav"><a href="/#games">ゲーム一覧</a></nav>
    </div></header>
    <main class="wrap play-wrap">
        <div class="card result share-card">
            <img class="share-img" src="/play/chumon/og/${r.id}.jpg" alt="" width="1200" height="630">
            <p class="kicker">注文の多い料理店 3D脱出</p>
            <h1 class="o-type" style="color:${r.color}">${esc(r.title)}</h1>
            ${r.rare ? '<p class="rare">レア結末</p>' : ''}
            <p class="o-lead">${esc(r.lead)}</p>
            <p class="o-body">${esc(r.body)}</p>
            <a class="btn btn-pink btn-big btn-block" href="/play/chumon/" data-track="cta">▶ あなたも入ってみる</a>
        </div>
        <div class="more" id="more"></div>
    </main>
    <footer class="footer"><ul class="footer-links"><li><a href="/">PIKTAF STUDIO トップ</a></li><li><a href="/privacy.html">プライバシーポリシー</a></li></ul><p>&copy; 2026 PIKTAF STUDIO</p></footer>
    <script src="/play/games.js"></script>
    <script src="/play/_kit/kit.js"></script>
    <script>PK.track('shared_landing',{game:'chumon',result:'${r.id}'});PK.mountMore(document.getElementById('more'),'');</script>
</body>
</html>
`;
}

/* ---------- 画像（ゲーム画面を撮って、文字を重ねる） ---------- */
const FONT = "@import url('https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@700;800&family=Shippori+Mincho+B1:wght@800&display=swap');";
function ogHTML(bg, r) {
    const css = `${FONT}
      *{margin:0;padding:0;box-sizing:border-box}
      body{width:1200px;height:630px;overflow:hidden;font-family:'M PLUS Rounded 1c';font-weight:800;color:#2A1A30;
        background:url(${bg}) center/cover;position:relative}
      .panel{position:absolute;right:40px;top:40px;bottom:40px;width:580px;background:rgba(255,253,246,.95);border-radius:28px;
        border:6px solid #C9A24A;padding:40px 44px;display:flex;flex-direction:column;justify-content:center}
      .k{font-size:28px;color:#B0306A}
      .m{font-family:'Shippori Mincho B1';font-size:64px;line-height:1.15;color:#5B2E63;margin-top:6px}
      .who{font-size:30px;color:#6B5A70;margin-top:22px}
      .t{font-size:${r ? (Array.from(r.title).length >= 7 ? 54 : 64) : 64}px;white-space:nowrap;line-height:1.2;color:${r ? r.color : '#5B2E63'}}
      .l{font-size:28px;margin-top:12px;color:#2A1A30}
      .foot{margin-top:26px;font-size:22px;color:#6B5A70}
      .rare{display:inline-block;background:#FFC82E;border-radius:999px;padding:2px 16px;font-size:24px;margin-left:10px;vertical-align:middle}`;
    const body = r
        ? `<div class="panel"><p class="k">注文の多い料理店 3D脱出${r.rare ? '<span class="rare">レア</span>' : ''}</p>
             <p class="who">${esc(r.door)}で…</p><p class="t">${esc(r.title)}</p><p class="l">${esc(r.lead)}</p>
             <p class="foot">何枚目で気づく？ ▶ piktaf-studio.com</p></div>`
        : `<div class="panel"><p class="k">宮沢賢治の名作を歩く・3D脱出</p><p class="m">注文の多い<br>料理店</p>
             <p class="l" style="margin-top:22px">扉の注文にしたがうか、逃げ出すか。<br>あなたは何枚目の扉で気づく？</p>
             <p class="foot">全9種の結末 ▶ piktaf-studio.com</p></div>`;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`;
}
function thumbHTML(bg) {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${FONT}
      *{margin:0;padding:0;box-sizing:border-box}
      body{width:800px;height:800px;overflow:hidden;background:url(${bg}) center/cover;font-family:'M PLUS Rounded 1c';font-weight:800;
        display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:56px;gap:14px}
      .m{font-family:'Shippori Mincho B1';font-size:104px;line-height:1.1;color:#fff;text-align:center;
        text-shadow:0 6px 0 #5B2E63,0 0 24px rgba(60,20,60,.6)}
      .s{font-size:40px;background:#fff;color:#B0306A;border-radius:999px;padding:6px 32px}
    </style></head><body><p class="m">注文の多い<br>料理店</p><p class="s">3D脱出・全9結末</p></body></html>`;
}

async function shootScenes(browser) {
    // ゲームを開いて、決めた位置からキャンバスだけを撮る
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    await page.addInitScript(() => { window.__CHUMON_DEBUG = true; });
    await page.goto('http://localhost:8123/play/chumon/', { waitUntil: 'load' });
    await page.waitForFunction(() => window.__G, null, { timeout: 30000 });
    await page.addStyleTag({ content: '.overlay,.hud,.signcard,.subtitle,.prompt,.toast{display:none!important}.game-frame{border-radius:0!important;width:1200px!important;height:630px!important;max-width:none}' });
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    const shots = {};
    const scenes = { facade: [0, 13, 0, 0.1], ogfacade: [0, 12, -0.42, 0.1], door: [0.9, -29.6, -0.33, 0.03] };
    for (const [name, [x, z, yaw, pitch]] of Object.entries(scenes)) {
        await page.evaluate(([x, z, yaw, pitch]) => {
            const G = window.__G; G.P.x = x; G.P.z = z; G.P.yaw = yaw; G.P.pitch = pitch;
            if (z < -27) G.doorObjs[6].eyes.forEach((e) => { e.visible = true; });
        }, [x, z, yaw, pitch]);
        await page.waitForTimeout(900);
        const file = path.join(GAME, 'og', `_${name}.png`);
        await (await page.$('#frame')).screenshot({ path: file });
        shots[name] = file;
    }
    await page.close();
    return shots;
}

async function renderOG() {
    const { chromium } = require('playwright');
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const out = path.join(GAME, 'og');
    fs.mkdirSync(out, { recursive: true });
    fs.mkdirSync(path.join(GAME, 'img'), { recursive: true });
    const shots = await shootScenes(browser);
    const page = await browser.newPage({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 1 });
    const snap = async (html, file, w, h) => {
        const tmp = path.join(out, '_tmp.html');
        fs.writeFileSync(tmp, html);
        await page.setViewportSize({ width: w, height: h });
        await page.goto('file://' + tmp, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: file, type: 'jpeg', quality: 86 });
        fs.unlinkSync(tmp);
        console.log(path.relative(ROOT, file));
    };
    await snap(thumbHTML('_facade.png'), path.join(GAME, 'img/thumb.jpg'), 800, 800);
    await snap(ogHTML('_ogfacade.png', null), path.join(out, 'main.jpg'), 1200, 630);
    for (const r of D.RESULTS) await snap(ogHTML(r.id === 'kaeru' || r.id === 'kan' ? '_ogfacade.png' : '_door.png', r), path.join(out, `${r.id}.jpg`), 1200, 630);
    Object.values(shots).forEach((f) => fs.unlinkSync(f));
    await browser.close();
}

(async () => {
    bundle();
    for (const r of D.RESULTS) {
        const dir = path.join(GAME, 'r', r.id);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), resultPage(r));
    }
    console.log('pages', D.RESULTS.length);
    if (process.argv.includes('--og')) await renderOG();
})();
