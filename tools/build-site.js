#!/usr/bin/env node
/* サイトの全ページを site/ の元データから書き出す（トップ・ゲーム・結果ページを言語ごとに、sitemap・robots・404 も）
   使い方: node tools/build-site.js        ゲームを足す手順は site/README.md */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require('../site/config.js'), P = require('../site/pages.js');
const games = C.games.map((s) => require(`../site/games/${s}.js`));

let n = 0;
const out = (file, text) => {
    const f = path.join(ROOT, file);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text.replace(/[ \t]+$/gm, '')); n++;
};
// どの言語にも同じ項目があるか（足りないと画面に項目名が出てしまう）
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, p + k + '.') : [p + k + (Array.isArray(v) ? '#' + v.length : '')])).sort();
const same = (a, b, what) => {
    const A = keys(a), B = keys(b), miss = [...A.filter((k) => !B.includes(k)).map((k) => '足りない ' + k), ...B.filter((k) => !A.includes(k)).map((k) => '余分 ' + k)];
    if (miss.length) { console.error(`文言がそろっていません（${what}）\n  ` + miss.join('\n  ')); process.exit(1); }
};
const UI = require('../site/ui.js');
C.locales.slice(1).forEach((l) => same(UI[C.defaultLang], UI[l.code], 'ui ' + l.code));
games.forEach((g) => g.langs.slice(1).forEach((c) => { same(P.texts(g, g.langs[0]), P.texts(g, c), g.slug + ' ' + c); same(g.meta[g.langs[0]], g.meta[c], g.slug + ' meta ' + c); }));

for (const { code, prefix } of C.locales) {
    const dir = prefix ? prefix.slice(1) + '/' : '';
    out(dir + 'index.html', P.home(games, code));
    for (const g of games.filter((x) => x.langs.includes(code))) {
        out(`${dir}play/${g.slug}/index.html`, P.game(games, g, code));
        g.ids.forEach((id) => out(`${dir}play/${g.slug}/r/${id}/index.html`, P.result(games, g, code, id)));
    }
}
out('404.html', P.notFound(games));
out('sitemap.xml', P.sitemap(games));
out('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${C.url}/sitemap.xml\n`);
console.log(n + ' ファイルを書き出しました');
