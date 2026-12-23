#!/usr/bin/env node
/* ホラー耐性チェック：ゲームを1ファイルに束ね、言語ごとの OGP 画像とサムネイルを作る
   準備:   cd tools && npm install
   使い方: node tools/build-horror.js        （game.js だけ）
          node tools/build-horror.js --og   （OGP画像・サムネイルも Playwright で書き出す）
   ページ（index.html と r/）は tools/build-site.js が書き出す */
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const T = require('../play/horror-check/types.js');

const ROOT = path.join(__dirname, '..');
const GAME = path.join(ROOT, 'play/horror-check');
const LANGS = require('../site/games/horror-check.js').langs;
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

const FONT = "@import url('https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@700;800&display=swap');";
function ogHTML(t, shot, L) {
    const lt = t && L.types[t.id], ja = L.name === 'ホラー耐性チェック';
    const len = lt ? Array.from(lt.title).length : 0;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${FONT}
      *{margin:0;padding:0;box-sizing:border-box}
      body{width:1200px;height:630px;overflow:hidden;font-family:'M PLUS Rounded 1c';font-weight:800;color:#1F2440;position:relative}
      .bg{position:absolute;inset:0;background:url('${shot}') center/cover}
      .shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,23,41,.88) 0%,rgba(20,23,41,.6) 55%,rgba(20,23,41,.1) 100%)}
      .c{position:absolute;left:70px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;color:#fff;width:720px}
      .k{display:inline-block;align-self:flex-start;background:#FF5C93;border-radius:999px;padding:4px 22px;font-size:30px}
      .y{font-size:40px;margin-top:26px;opacity:.9}
      .t{font-size:${ja ? (len > 7 ? 84 : 100) : (len > 15 ? 76 : 92)}px;line-height:1.15;color:${t ? t.color : '#FFC82E'};text-shadow:0 4px 0 rgba(0,0,0,.35);filter:brightness(1.25)}
      .l{font-size:32px;margin-top:16px;line-height:1.5;opacity:.95}
      .f{position:absolute;right:40px;bottom:30px;color:#fff;font-size:26px;font-weight:700;opacity:.9}</style></head><body>
      <div class="bg"></div><div class="shade"></div>
      <div class="c">${t
        ? `<span class="k">${esc(L.name)}</span><p class="y">${ja ? 'この人は…' : 'This player is...'}</p><p class="t">${esc(lt.title)}</p><p class="l">${esc(lt.lead)}</p>`
        : `<span class="k">${esc(L.name)}</span><p class="t" style="font-size:${ja ? 96 : 76}px;margin-top:20px;color:#fff">${L.headline}</p><p class="l">${ja ? '暗い迷路で、オルゴールの鳴る出口へ。<br>逃げ方から、あなたのホラー耐性を判定。' : 'Follow the music box out of a dark maze.<br>The way you run reveals your horror tolerance.'}</p>`}</div>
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
    const jobs = LANGS.flatMap((lang) => [[null, 'main', lang], ...T.TYPES.map((t) => [t, t.id, lang])]);
    for (const [t, name, lang] of jobs) {
        const L = require(`../play/horror-check/i18n/${lang}.js`), dir = path.join(GAME, 'og', lang === 'ja' ? '' : lang);
        fs.mkdirSync(dir, { recursive: true });
        await page.setContent(ogHTML(t, 'data:image/png;base64,' + fs.readFileSync(shotPath).toString('base64'), L), { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(dir, name + '.jpg'), type: 'jpeg', quality: 82 });
        console.log('og', lang, name);
    }
    // 一覧用サムネイル（正方形・文字なし。題名はページ側に書くので、どの言語でも同じ1枚を使う）
    await page.setViewportSize({ width: 800, height: 800 });
    await page.setContent(`<style>*{margin:0}body{width:800px;height:800px;background:#000 url('data:image/png;base64,${fs.readFileSync(shotPath).toString('base64')}') 50% 50%/auto 118%}</style>`, { waitUntil: 'networkidle' });
    fs.mkdirSync(path.join(GAME, 'img'), { recursive: true });
    await page.screenshot({ path: path.join(GAME, 'img/thumb.jpg'), type: 'jpeg', quality: 82 });
    console.log('thumb');
    fs.unlinkSync(shotPath);
    await browser.close();
    server.close();
}

(async () => {
    bundle();
    if (process.argv.includes('--og')) await renderImages();
})();
