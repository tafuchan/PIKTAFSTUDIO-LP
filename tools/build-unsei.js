#!/usr/bin/env node
/* 2027年 運勢診断：結果ごとの共有ページと OGP 画像を作る
   使い方: node tools/build-unsei.js        （ページのみ）
          node tools/build-unsei.js --og   （OGP画像も Playwright で書き出す）
   X は共有URLの og:image を表示するので、結果ごとに別URL・別画像にしている。 */
const fs = require('fs');
const path = require('path');
const D = require('../play/unsei-2027/results.js');

const ROOT = path.join(__dirname, '..');
const GAME = path.join(ROOT, 'play/unsei-2027');
const BASE = 'https://piktaf-studio.com/play/unsei-2027/';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function pixelSVG(rows, pal, px) {
    let rects = '', w = 0;
    rows.forEach((r, y) => { w = Math.max(w, r.length); [...r].forEach((ch, x) => { if (pal[ch]) rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[ch]}"/>`; }); });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${rows.length}" width="${w * px}" height="${rows.length * px}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

const HEAD = (title, desc, url, img) => `<!DOCTYPE html>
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
    <meta property="og:image" content="${img}">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="/favicon.ico" sizes="32x32">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;700;800&display=swap">
    <link rel="stylesheet" href="/css/play.css">
    <link rel="stylesheet" href="/play/unsei-2027/style.css">
    <script>(function(){var t=null;try{t=localStorage.getItem('theme')}catch(e){}if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t)})();</script>
    <script src="/js/analytics.js"></script>
</head>`;

function resultPage(r) {
    const title = `2027年は「${r.title}」でした｜2027年 運勢診断`;
    const desc = `${r.lead} あなたの2027年は何の年？名前を入れるだけ、30秒でわかる運勢診断。`;
    const url = `${BASE}r/${r.id}/`;
    const meters = D.METER_LABELS.map((l, i) => `<dt>${l}</dt><dd>${[0, 1, 2, 3, 4].map((k) => `<i class="${k < r.meters[i] ? 'on' : ''}"></i>`).join('')}</dd>`).join('');
    return `${HEAD(title, desc, url, `${BASE}og/${r.id}.png`)}
<body>
    <header class="topbar"><div class="wrap topbar-inner">
        <a href="/" class="logo"><span class="logo-mark" aria-hidden="true"></span>PIKTAF STUDIO</a>
        <nav class="topnav"><a href="/#games">ゲーム一覧</a></nav>
    </div></header>
    <main class="wrap game-wrap">
        <section class="game-panel">
            <div class="game-head">
                <p class="game-kicker">30秒でわかる</p>
                <h1 class="game-h1"><span class="year">2027</span>年 運勢診断</h1>
            </div>
            <div class="screen">
                <article class="result-card" style="--rc:${r.color}">
                    <p class="result-who">この人の2027年は…</p>
                    <div class="result-icon">${pixelSVG(D.ICONS[r.icon], D.palette(r), 12)}</div>
                    <h2 class="result-title">${esc(r.title)}</h2>
                    <p class="result-lead">${esc(r.lead)}</p>
                    ${r.rare ? '<p class="rare-badge">出る確率1%のレア結果</p>' : ''}
                    <p class="result-body">${esc(r.body)}</p>
                    <dl class="meters">${meters}</dl>
                </article>
                <div class="result-actions">
                    <a class="btn btn-pink btn-big btn-block" href="/play/unsei-2027/" data-track="cta">▶ あなたも診断する（無料）</a>
                </div>
            </div>
        </section>
        <div class="more" id="more"></div>
    </main>
    <footer class="footer"><ul class="footer-links"><li><a href="/">PIKTAF STUDIO トップ</a></li><li><a href="/privacy.html">プライバシーポリシー</a></li></ul><p>&copy; 2026 PIKTAF STUDIO</p></footer>
    <script src="/play/games.js"></script>
    <script src="/play/_kit/kit.js"></script>
    <script>PK.track('shared_landing',{game:'unsei-2027',result:'${r.id}'});PK.mountMore(document.getElementById('more'),'');</script>
</body>
</html>
`;
}

// OGP画像・サムネイル用のテンプレート（Playwrightで撮る）
const FONT = "@import url('https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@700;800&display=swap');";
function ogHTML(r) {
    const css = `${FONT}
      *{margin:0;padding:0;box-sizing:border-box}
      body{width:1200px;height:630px;overflow:hidden;font-family:'M PLUS Rounded 1c';font-weight:800;color:#1F2440;
        background:linear-gradient(135deg,#FF5C93,#FF8A3C);padding:40px}
      .card{background:#fff;border-radius:36px;height:100%;display:flex;align-items:center;gap:60px;padding:0 70px;position:relative}
      .box{width:300px;height:300px;flex-shrink:0;background:#EEF3FF;border-radius:28px;display:grid;place-items:center}
      .kicker{color:#FF5C93;font-size:32px}
      .who{font-size:38px;color:#5D6386;margin-top:18px}
      .title{font-size:${r && Array.from(r.title).length > 5 ? 100 : 124}px;line-height:1.15;color:${r ? r.color : '#FF5C93'};white-space:nowrap}
      .lead{font-size:34px;margin-top:14px}
      .rare{display:inline-block;margin-left:14px;background:#FFC82E;border-radius:999px;padding:2px 18px;font-size:26px;vertical-align:middle;color:#1F2440}
      .foot{position:absolute;right:56px;bottom:34px;font-size:24px;color:#5D6386;font-weight:700}
      .big{font-size:150px;line-height:1;color:#FF5C93}.big span{font-size:84px;color:#1F2440}`;
    const icons = D.RESULTS.slice(0, 9).map((x) => pixelSVG(D.ICONS[x.icon], D.palette(x), 7)).join('');
    const body = r
        ? `<div class="box">${pixelSVG(D.ICONS[r.icon], D.palette(r), 22)}</div><div>
             <p class="kicker">2027年 運勢診断${r.rare ? '<span class="rare">確率1%のレア</span>' : ''}</p>
             <p class="who">この人の2027年は…</p><p class="title">${esc(r.title)}</p><p class="lead">「${esc(r.lead)}」</p></div>
           <p class="foot">あなたも診断する ▶ piktaf-studio.com</p>`
        : `<div class="box" style="grid-template-columns:repeat(3,1fr);padding:28px;gap:10px">${icons}</div><div>
             <p class="kicker">名前を入れるだけ・30秒</p><p class="big">2027<span>年</span></p><p class="title" style="font-size:92px;color:#1F2440">運勢診断</p>
             <p class="lead" style="color:#5D6386">あなたの2027年は「何の年」？</p></div>
           <p class="foot">piktaf-studio.com</p>`;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="card">${body}</div></body></html>`;
}
function thumbHTML() {
    const icons = D.RESULTS.slice(0, 6).map((x) => pixelSVG(D.ICONS[x.icon], D.palette(x), 9)).join('');
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${FONT}
      *{margin:0;padding:0;box-sizing:border-box}
      body{width:800px;height:800px;overflow:hidden;font-family:'M PLUS Rounded 1c';font-weight:800;color:#fff;
        background:linear-gradient(135deg,#FF5C93,#FF8A3C);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center}
      .y{font-size:250px;line-height:1;letter-spacing:-4px;text-shadow:0 10px 0 rgba(0,0,0,.12)}
      .t{font-size:110px;line-height:1.1}
      .s{font-size:44px;background:#fff;color:#FF5C93;border-radius:999px;padding:6px 34px;margin-top:22px}
      .i{display:flex;gap:18px;margin-top:40px;background:rgba(255,255,255,.92);padding:18px 26px;border-radius:30px}
    </style></head><body><p class="y">2027</p><p class="t">運勢診断</p><p class="s">あなたは何の年？</p><div class="i">${icons}</div></body></html>`;
}

async function renderOG() {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    const out = path.join(GAME, 'og');
    fs.mkdirSync(out, { recursive: true });
    const jobs = [[null, 'main'], ...D.all().map((r) => [r, r.id])];
    // ゲーム一覧用サムネイル（800x800）
    {
        const tmp = path.join(out, '_thumb.html');
        fs.writeFileSync(tmp, thumbHTML());
        await page.setViewportSize({ width: 800, height: 800 });
        await page.goto('file://' + tmp, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(GAME, 'img/thumb.png') });
        fs.unlinkSync(tmp);
        await page.setViewportSize({ width: 1200, height: 630 });
        console.log('thumb');
    }
    for (const [r, name] of jobs) {
        const tmp = path.join(out, `_${name}.html`);
        fs.writeFileSync(tmp, ogHTML(r));
        await page.goto('file://' + tmp, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(out, `${name}.png`) });
        fs.unlinkSync(tmp);
        console.log('og', name);
    }
    await browser.close();
}

(async () => {
    for (const r of D.all()) {
        const dir = path.join(GAME, 'r', r.id);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), resultPage(r));
    }
    console.log('pages', D.all().length);
    if (process.argv.includes('--og')) await renderOG();
})();
