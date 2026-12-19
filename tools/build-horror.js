#!/usr/bin/env node
/* ホラー耐性チェック：ゲームを1ファイルに束ね、タイプ別の共有ページと OGP 画像を作る
   準備:   cd tools && npm install
   使い方: node tools/build-horror.js        （game.js と共有ページ）
          node tools/build-horror.js --og   （OGP画像・サムネイルも Playwright で書き出す） */
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const T = require('../play/horror-check/types.js');

const ROOT = path.join(__dirname, '..');
const GAME = path.join(ROOT, 'play/horror-check');
const BASE = 'https://piktaf-studio.com/play/horror-check/';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function bundle() {
    esbuild.buildSync({
        entryPoints: [path.join(GAME, 'src/main.js')],
        bundle: true, minify: true, format: 'iife', target: 'es2019',
        nodePaths: [path.join(__dirname, 'node_modules')],
        outfile: path.join(GAME, 'game.js'),
        legalComments: 'none',
        banner: { js: '/* ホラー耐性チェック - PIKTAF STUDIO / three.js (MIT License) */' }
    });
    console.log('game.js', (fs.statSync(path.join(GAME, 'game.js')).size / 1024).toFixed(0) + 'KB');
}

function typePage(t) {
    const title = `ホラー耐性「${t.title}」だった｜ホラー耐性チェック`;
    const desc = `${t.lead} 暗い迷路で化け物から逃げるブラウザゲーム。`;
    const url = `${BASE}r/${t.id}/`;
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
    <meta property="og:image" content="${BASE}og/${t.id}.jpg">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="/favicon.ico" sizes="32x32">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;700;800&display=swap">
    <link rel="stylesheet" href="/css/play.css">
    <link rel="stylesheet" href="/play/horror-check/style.css">
    <script>(function(){var t=null;try{t=localStorage.getItem('theme')}catch(e){}if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t)})();</script>
    <script src="/js/analytics.js"></script>
</head>
<body>
    <header class="topbar"><div class="wrap topbar-inner">
        <a href="/" class="logo"><span class="logo-mark" aria-hidden="true"></span>PIKTAF STUDIO</a>
        <nav class="topnav"><a href="/#games">ゲーム一覧</a></nav>
    </div></header>
    <main class="wrap" style="max-width:560px;padding-top:28px">
        <div class="card result" style="margin:0 auto">
            <p class="kicker">ホラー耐性チェック</p>
            <p class="o-you">この人は…</p>
            <h1 class="o-type" style="color:${t.color}">${esc(t.title)}</h1>
            <p class="o-lead">${esc(t.lead)}</p>
            <img src="/play/horror-check/og/${t.id}.jpg" alt="" width="1200" height="630" style="border-radius:14px;margin:6px 0 16px">
            <a class="btn btn-pink btn-big btn-block" href="/play/horror-check/">▶ あなたも遊ぶ（無料）</a>
        </div>
        <div class="more" id="more"></div>
    </main>
    <footer class="footer"><ul class="footer-links"><li><a href="/">PIKTAF STUDIO トップ</a></li><li><a href="/privacy.html">プライバシーポリシー</a></li></ul><p>&copy; 2026 PIKTAF STUDIO</p></footer>
    <script src="/play/games.js"></script>
    <script src="/play/_kit/kit.js"></script>
    <script>PK.track('shared_landing',{game:'horror-check',result:'${t.id}'});PK.mountMore(document.getElementById('more'),'');</script>
</body>
</html>
`;
}

const FONT = "@import url('https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@700;800&display=swap');";
function ogHTML(t, shot) {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${FONT}
      *{margin:0;padding:0;box-sizing:border-box}
      body{width:1200px;height:630px;overflow:hidden;font-family:'M PLUS Rounded 1c';font-weight:800;color:#1F2440;position:relative}
      .bg{position:absolute;inset:0;background:url('${shot}') center/cover}
      .shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,23,41,.88) 0%,rgba(20,23,41,.6) 55%,rgba(20,23,41,.1) 100%)}
      .c{position:absolute;left:70px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;color:#fff;width:720px}
      .k{display:inline-block;align-self:flex-start;background:#FF5C93;border-radius:999px;padding:4px 22px;font-size:30px}
      .y{font-size:40px;margin-top:26px;opacity:.9}
      .t{font-size:${t && Array.from(t.title).length > 7 ? 84 : 100}px;line-height:1.15;color:${t ? t.color : '#FFC82E'};text-shadow:0 4px 0 rgba(0,0,0,.35);filter:brightness(1.25)}
      .l{font-size:32px;margin-top:16px;line-height:1.5;opacity:.95}
      .f{position:absolute;right:40px;bottom:30px;color:#fff;font-size:26px;font-weight:700;opacity:.9}</style></head><body>
      <div class="bg"></div><div class="shade"></div>
      <div class="c">${t
        ? `<span class="k">ホラー耐性チェック</span><p class="y">この人は…</p><p class="t">${esc(t.title)}</p><p class="l">${esc(t.lead)}</p>`
        : `<span class="k">ホラー耐性チェック</span><p class="t" style="font-size:96px;margin-top:20px;color:#fff">化け物から、<br>逃げきれるか。</p><p class="l">暗い迷路で、オルゴールの鳴る出口へ。<br>逃げ方から、あなたのホラー耐性を判定。</p>`}</div>
      <p class="f">piktaf-studio.com</p></body></html>`;
}

async function renderImages() {
    const { chromium } = require('playwright');
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const port = 8765;
    const http = require('http');
    const server = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]);
        let f = path.join(ROOT, u);
        if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
        if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
        const ext = path.extname(f);
        res.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream' });
        fs.createReadStream(f).pipe(res);
    }).listen(port + 1);
    // ゲーム画面を撮って背景にする
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    // 迷路の廊下と、その奥に立つケイビイン
    await page.goto(`http://localhost:${port + 1}/play/horror-check/?autostart=1&nomonster=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__horror.mode === 'play', null, { timeout: 60000 });
    await page.evaluate(() => {
        const st = window.__horror;
        st.shot(3.2); // 廊下の奥にケイビイン
        st.mode = 'shot'; // ゴール判定などを止める
        document.querySelector('#hint').hidden = true;
        document.querySelector('#hud').style.visibility = 'hidden';
        document.querySelector('#frame').style.borderRadius = '0';
    });
    await page.waitForTimeout(2500);
    const shotPath = path.join(GAME, 'og/_shot.png');
    fs.mkdirSync(path.join(GAME, 'og'), { recursive: true });
    await page.locator('#stage').screenshot({ path: shotPath });
    const jobs = [[null, 'main'], ...T.TYPES.map((t) => [t, t.id])];
    for (const [t, name] of jobs) {
        await page.setContent(ogHTML(t, 'data:image/png;base64,' + fs.readFileSync(shotPath).toString('base64')), { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(GAME, 'og', name + '.jpg'), type: 'jpeg', quality: 86 });
        console.log('og', name);
    }
    // 一覧用サムネイル（正方形）
    await page.setViewportSize({ width: 800, height: 800 });
    await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${FONT}
      *{margin:0;box-sizing:border-box}body{width:800px;height:800px;overflow:hidden;font-family:'M PLUS Rounded 1c';font-weight:800;position:relative}
      .bg{position:absolute;inset:0;background:url('data:image/png;base64,${fs.readFileSync(shotPath).toString('base64')}') 60% center/cover}
      .s{position:absolute;left:0;right:0;bottom:0;height:330px;background:linear-gradient(transparent,rgba(20,23,41,.92) 45%)}
      .t{position:absolute;left:44px;bottom:48px;color:#fff;font-size:112px;line-height:1.1;text-shadow:0 5px 0 rgba(0,0,0,.35)}
      .k{position:absolute;left:44px;top:40px;background:#FF5C93;color:#fff;border-radius:999px;padding:6px 26px;font-size:40px}</style></head>
      <body><div class="bg"></div><div class="s"></div><span class="k">ホラー耐性チェック</span><p class="t" style="font-size:96px">化け物から<br>逃げきれるか</p></body></html>`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.join(GAME, 'img'), { recursive: true });
    await page.screenshot({ path: path.join(GAME, 'img/thumb.jpg'), type: 'jpeg', quality: 86 });
    console.log('thumb');
    fs.unlinkSync(shotPath);
    await browser.close();
    server.close();
}

(async () => {
    bundle();
    for (const t of T.TYPES) {
        const dir = path.join(GAME, 'r', t.id);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), typePage(t));
    }
    console.log('pages', T.TYPES.length);
    if (process.argv.includes('--og')) await renderImages();
})();
