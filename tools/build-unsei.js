#!/usr/bin/env node
/* 2027年 運勢診断：言語ごとの共有画像（og/）と、一覧用サムネイル（img/thumb.jpg）を作る
   使い方: node tools/build-unsei.js
   ページ（index.html と r/）は tools/build-site.js が書き出す */
const fs = require('fs');
const path = require('path');
const D = require('../play/unsei-2027/results.js');

const GAME = path.join(__dirname, '../play/unsei-2027');
const LANGS = require('../site/games/unsei-2027.js').langs;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// メインの共有画像にだけ出す文
const MAIN = {
    ja: { kicker: '名前と誕生日を入れるだけ・30秒', big: '2027<span>年</span>', title: '運勢診断', lead: 'あなたの2027年は「何の年」？' },
    en: { kicker: 'Just your name and birthday', big: '2027', title: 'Fortune Quiz', lead: 'What kind of year will your 2027 be?' }
};

function pixelSVG(r, px) {
    const pal = D.palette(r), rows = D.ICONS[r.icon], w = Math.max(...rows.map((x) => x.length));
    let rects = '';
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[ch]}"/>`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${rows.length}" width="${w * px}" height="${rows.length * px}" shape-rendering="crispEdges">${rects}</svg>`;
}

const FONT = "@import url('https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@700;800&display=swap');";
const BASE = "*{margin:0;padding:0;box-sizing:border-box}body{overflow:hidden;font-family:'M PLUS Rounded 1c';font-weight:800;color:#1F2440;background:linear-gradient(135deg,#FF5C93,#FF8A3C)}";

function ogHTML(r, lang) {
    const L = require(`../play/unsei-2027/i18n/${lang}.js`), M = MAIN[lang], x = r && L.types[r.id];
    // .fit は、幅に収まるまで字を小さくする（fit 関数）。英語の題名は長いので、最後の単語（Year）で改行して2行に
    const title = x && (lang === 'ja' ? esc(x.title) : esc(x.title).replace(/ (?=\S+$)/, '<br>'));
    const css = `${FONT}${BASE}
      body{width:1200px;height:630px;padding:40px}
      .card{background:#fff;border-radius:36px;height:100%;display:flex;align-items:center;gap:52px;padding:0 60px;position:relative}
      .box{width:290px;height:290px;flex-shrink:0;background:#EEF3FF;border-radius:28px;display:grid;place-items:center}
      .c{width:660px;padding-bottom:16px}
      .fit{white-space:nowrap}
      .kicker{color:#E0457B;font-size:32px}
      .who{font-size:38px;color:#5D6386;margin-top:12px}
      .title{font-size:116px;line-height:1.2}
      :lang(en) .title{font-size:94px;line-height:1.12;margin-top:6px}
      .title span{padding:0 .06em;margin-left:-.06em;-webkit-box-decoration-break:clone;background:linear-gradient(transparent 64%,color-mix(in srgb,${r ? r.color : '#FF5C93'} 55%,transparent) 64% 92%,transparent 92%)}
      .lead{font-size:34px;margin-top:14px}
      .rare{display:inline-block;margin-left:14px;background:#FFC82E;border-radius:999px;padding:2px 18px;font-size:26px;vertical-align:middle;color:#1F2440}
      .foot{position:absolute;right:50px;bottom:28px;font-size:24px;color:#5D6386;font-weight:700}
      .big{font-size:150px;line-height:1;color:#FF5C93}.big span{font-size:84px;color:#1F2440}`;
    const body = r
        ? `<div class="box">${pixelSVG(r, 22)}</div><div class="c">
             <p class="kicker fit">${esc(L.name)}${r.rare ? `<span class="rare">${esc(L.rareShort)}</span>` : ''}</p>
             <p class="who fit">${esc(L.thisPerson)}</p><p class="title fit"><span>${title}</span></p><p class="lead fit">${esc(L.quote.replace('{lead}', x.lead))}</p></div>
           <p class="foot">${esc(L.tryIt)} ▶ piktaf-studio.com</p>`
        : `<div class="box" style="grid-template-columns:repeat(3,1fr);padding:26px;gap:10px">${D.RESULTS.slice(0, 9).map((k) => pixelSVG(k, 7)).join('')}</div><div class="c">
             <p class="kicker fit">${M.kicker}</p><p class="big">${M.big}</p><p class="fit" style="font-size:96px;line-height:1.25">${M.title}</p>
             <p class="lead fit" style="color:#5D6386;margin-top:6px">${M.lead}</p></div>
           <p class="foot">piktaf-studio.com</p>`;
    return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><style>${css}</style></head><body><div class="card">${body}</div></body></html>`;
}
// 一覧用サムネイル（正方形・文字なし。どの言語でも同じ1枚）。まんなかにレア結果の王冠
function thumbHTML() {
    const R = D.RESULTS, cells = [R[0], R[2], R[3], R[4], D.RARE, R[5], R[1], R[8], R[6]];
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${BASE}
      body{width:800px;height:800px;padding:44px;display:grid;grid-template-columns:repeat(3,1fr);gap:26px}
      div{background:#fff;border-radius:44px;display:grid;place-items:center;box-shadow:0 10px 0 rgba(0,0,0,.12)}
      div:nth-child(5){background:#FFF3C4}</style></head><body>${cells.map((r) => `<div>${pixelSVG(r, 15)}</div>`).join('')}</body></html>`;
}
// 幅に収まるまで字を小さくする
const fit = () => document.querySelectorAll('.fit').forEach((el) => {
    let s = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth && s > 16) el.style.fontSize = --s + 'px';
});

(async () => {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    const shoot = async (html, file) => {
        await page.setContent(html, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(fit);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await page.screenshot({ path: file, type: 'jpeg', quality: 82 });
        console.log(path.relative(GAME, file), (fs.statSync(file).size / 1024).toFixed(0) + 'KB');
    };
    for (const lang of LANGS) {
        const dir = path.join(GAME, 'og', lang === 'ja' ? '' : lang);
        await shoot(ogHTML(null, lang), path.join(dir, 'main.jpg'));
        for (const r of D.all()) await shoot(ogHTML(r, lang), path.join(dir, r.id + '.jpg'));
    }
    await page.setViewportSize({ width: 800, height: 800 });
    await shoot(thumbHTML(), path.join(GAME, 'img/thumb.jpg'));
    await browser.close();
})();
