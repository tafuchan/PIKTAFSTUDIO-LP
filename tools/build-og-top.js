#!/usr/bin/env node
/* トップページを X などで共有したときに出る画像（1200x630）を、言語ごとに img/og-top*.jpg へ書き出す
   ゲームの並びや見出しを変えたら作り直す。使い方: node tools/build-og-top.js */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
const { C, UI, APPS, ph, screen } = require('../site/layout.js');
const games = C.games.map((s) => require(`../site/games/${s}.js`));

function html(lang, base) {
    const ui = UI[lang], list = games.filter((g) => g.langs.includes(lang)).slice(0, 3), w = list.length > 2 ? 206 : 268;
    return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><base href="${base}"><link rel="stylesheet" href="/css/fonts.css"><style>
      *{margin:0;padding:0;box-sizing:border-box}
      body{width:1200px;height:630px;overflow:hidden;background:#fff;color:#17151c;font-family:'M PLUS Rounded 1c';font-weight:900;position:relative}
      .l{position:absolute;left:56px;top:0;bottom:0;width:520px;display:flex;flex-direction:column;justify-content:center}
      .n{display:flex;align-items:center;gap:12px;font-size:30px}.n img{width:42px;border-radius:9px}
      h1{font-size:${lang === 'ja' ? 88 : 72}px;line-height:1.16;margin:24px 0 32px;font-feature-settings:"palt";word-break:${lang === 'ja' ? 'keep-all' : 'normal'};letter-spacing:${lang === 'ja' ? 0 : '-.015em'}}
      .a{align-self:flex-start;display:flex;align-items:center;gap:10px;background:#14bdb2;box-shadow:0 7px 0 #0c8a82;border-radius:24px;padding:11px 13px 11px 24px;font-size:25px}
      .a img{width:58px;height:58px;border-radius:14px;background:#fff;object-fit:cover}.a b{margin-right:6px}
      .r{position:absolute;right:48px;top:0;bottom:0;display:flex;align-items:center;gap:18px}
      .c{width:${w}px;padding:9px;border-radius:32px;background:var(--c);color:var(--t)}
      .c img{display:block;width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:23px}
      .c p{font-size:${list.length > 2 ? 21 : 26}px;line-height:1.25;padding:12px 6px 8px;word-break:${lang === 'ja' ? 'keep-all' : 'normal'};text-wrap:balance;min-height:${list.length > 2 ? 72 : 84}px;display:grid;place-items:center;text-align:center}
    </style></head><body>
      <div class="l"><p class="n"><img src="/favicon.svg" alt="">${C.name}</p><h1>${ui.h1Lines.join('<br>')}</h1>
        <p class="a"><b>${ui.appsTitle}</b>${APPS.map((a) => `<img src="${a.icon}" alt="">`).join('')}</p></div>
      <div class="r">${list.map((g) => `<div class="c" style="--c:${g.color};--t:${/^#F/i.test(g.color) ? '#17151c' : '#fff'}"><img src="${screen(g, lang).img}" alt=""><p><span>${ph(g.meta[lang].title, lang)}</span></p></div>`).join('')}</div>
    </body></html>`;
}

(async () => {
    const { chromium } = require('playwright');
    const TYPE = { '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
    const server = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), m = u.match(/^\/og-top-(\w+)$/), f = path.join(ROOT, u);
        if (m) { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(html(m[1], '/')); }
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
        r.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    });
    await new Promise((ok) => server.listen(0, ok));
    const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    for (const { code } of C.locales) {
        await page.goto(`http://localhost:${server.address().port}/og-top-${code}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        const file = `img/og-top${code === C.defaultLang ? '' : '-' + code}.jpg`;
        await page.screenshot({ path: path.join(ROOT, file), type: 'jpeg', quality: 88 });
        console.log(file, (fs.statSync(path.join(ROOT, file)).size / 1024).toFixed(0) + 'KB');
    }
    await browser.close(); server.close();
})();
