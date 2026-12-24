#!/usr/bin/env node
/* 書き出したサイトの点検。リンク切れ・必須タグ・言語の対・消してはいけないURLを調べる
   使い方: node tools/check-site.js */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), C = require('../site/config.js'), { ver } = require('../site/layout.js');
const errs = [], bad = (f, m) => errs.push(`${f}: ${m}`), notes = [];
const BATTLE = 'play/dot-battle/app'; // ドットガチャのリポジトリから書き出したバトルの画面。ページとしては調べず、書き出したままかだけを 7. で調べる
const exists = (u) => { const f = path.join(ROOT, decodeURIComponent(u)); return fs.existsSync(f) && (fs.statSync(f).isFile() || fs.existsSync(path.join(f, 'index.html'))); };
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) return ['node_modules', '.git', 'gift-intelligence', 'tools', 'site', 'src'].includes(e.name) || p === BATTLE ? [] : walk(p);
    return e.name.endsWith('.html') ? [p] : [];
});
const pages = walk('.'), html = Object.fromEntries(pages.map((p) => [p, fs.readFileSync(path.join(ROOT, p), 'utf8')]));
const get = (h, re) => (h.match(re) || [])[1];

// 1. 昔からあるURL（ストアや広告の登録、X の投稿から来る）
const KEEP = ['app-ads.txt', 'google8ed7c1f9809bc995.html', 'CNAME', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'privacy.html', 'privacy-en.html', 'privacy-fr.html',
    'dotgacha/index.html', 'dotgacha/delete-account.html', 'dotgacha/privacy.html', 'dotgacha/terms.html', 'okurune/index.html', 'okurune/privacy.html', 'okurune/terms.html', 'okurune/data/articles.json', 'okurune/articles/index.html',
    'simpletodo/index.html', 'pointstudy/index.html', 'css/style.css', 'js/main.js', 'robots.txt', 'sitemap.xml', '404.html'];
KEEP.forEach((k) => { if (!fs.existsSync(path.join(ROOT, k))) bad(k, '消してはいけないファイルがない'); });

// 2. リンクと素材
for (const p of pages) {
    const base = '/' + path.dirname(p).replace(/^\.$/, '') + '/';
    for (const [, u] of html[p].matchAll(/(?:href|src|data-clip)="([^"]+)"/g)) {
        if (/^(https?:|mailto:|tel:|data:|#|javascript:)/.test(u) || u.includes("'")) continue;
        const [file, hash] = u.split('?')[0].split('#'), v = get(u, /\?v=(\w+)/), full = path.posix.normalize(file.startsWith('/') ? file : base + file).replace(/\/+/g, '/');
        if (!exists(full)) { bad(p, 'リンク切れ ' + u); continue; }
        if (v && /\.(css|js)$/.test(full) && v !== ver(full)) bad(p, `版が古い ${u} → node tools/build-site.js で書き出し直す`);
        if (hash) { const t = html[(/\.html$/.test(full) ? full : path.join(full, 'index.html')).replace(/^\//, '')]; if (t && !t.includes(`id="${hash}"`)) bad(p, 'ページ内の行き先がない ' + u); }
    }
}
// 3. site/ から書き出したページの必須タグと、言語の対
const mine = pages.filter((p) => /data-prefix=/.test(html[p]));
for (const p of mine) {
    const h = html[p], url = '/' + p.replace(/index\.html$/, '');
    if (/undefined|\[object Object\]|\{\w+\}<\//.test(h.replace(/<script[\s\S]*?<\/script>/g, ''))) bad(p, '埋まっていない文言がある');
    if (p === '404.html') continue;
    for (const [n, re] of [['title', /<title>([^<]+)/], ['description', /name="description" content="([^"]+)/], ['canonical', /rel="canonical" href="([^"]+)/], ['og:image', /og:image" content="([^"]+)/], ['h1', /<h1[^>]*>([\s\S]+?)<\/h1>/]]) if (!get(h, re)) bad(p, n + ' がない');
    if ((h.match(/<h1[\s>]/g) || []).length !== 1) bad(p, 'h1 が1つではない');
    const can = get(h, /rel="canonical" href="([^"]+)/), img = get(h, /og:image" content="([^"]+)/);
    if (!exists(img.replace(C.url, ''))) bad(p, 'og:image の画像がない ' + img);
    if (!exists(can.replace(C.url, ''))) bad(p, 'canonical の先がない ' + can);
    const isResult = /\/r\/[^/]+\/$/.test(url);
    if (!isResult && can !== C.url + url) bad(p, 'canonical が自分を指していない');
    const alts = [...h.matchAll(/hreflang="([\w-]+)" href="(https:[^"]+)"/g)].map((m) => [m[1], m[2]]);
    if (isResult && alts.length) bad(p, '結果ページに hreflang がある');
    for (const [c, u] of alts) {
        const o = html[(u.replace(C.url + '/', '') + 'index.html')];
        if (!o) bad(p, `hreflang ${c} の先がない ${u}`);
        else if (!o.includes(`href="${C.url + url}"`)) bad(p, `hreflang ${c} の先から戻りがない`);
    }
    const lang = get(h, /<html lang="(\w+)/), body = h.slice(h.indexOf('<body>')).replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]*lang="ja"[^>]*>[^<]*(<[^/][^>]*>[^<]*)*/g, '').replace(/<[^>]+>/g, ' ');
    if (lang === 'en' && /[ぁ-んァ-ヶ一-龥]/.test(body)) bad(p, '英語ページに日本語が残っている: ' + body.match(/.{0,20}[ぁ-んァ-ヶ一-龥]+.{0,10}/)[0].trim());
    for (const [, j] of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) try { JSON.parse(j); } catch (e) { bad(p, 'JSON-LD が壊れている'); }
}
// 4. sitemap の行き先
for (const [, u] of fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)</g)) if (!exists(u.replace(C.url, ''))) bad('sitemap.xml', '行き先がない ' + u);
// 5. GitHub Pages が配信しない名前。_config.yml の exclude は、名前の先頭が同じものをすべて外す
const exclude = [...fs.readFileSync(path.join(ROOT, '_config.yml'), 'utf8').matchAll(/^\s+- (\S+)/gm)].map((m) => m[1]);
KEEP.concat(pages, 'css/', 'js/', 'fonts/', 'img/').forEach((p) => {
    if (/(^|\/)_(?!config)/.test(p)) bad(p, '_ で始まる名前は GitHub Pages で配信されない');
    if (exclude.some((x) => p.startsWith(x))) bad('_config.yml', '配信されなくなる ' + p);
});

// 6. 自前のフォントに入っていない字（あると、その字だけ別の書体になる）
try { require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'build-fonts.js'), '--check'], { stdio: 'pipe' }); }
catch (e) { bad('css/fonts.css', '字が足りない。node tools/build-fonts.js を実行する\n' + String(e.stdout || '') + String(e.stderr || '')); }

// 7. ドットカードバトル体験版の、書き出したバトルの画面と配るデッキ
for (const [f, tool] of [[BATTLE, 'build-dot-battle.mjs'], ['play/dot-battle/decks.json', 'build-dot-battle-decks.mjs']]) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    try { require('child_process').execFileSync(process.execPath, [path.join(__dirname, tool), '--check'], { stdio: 'pipe' }); }
    catch (e) { bad(f, String(e.stderr || e).trim()); }
}

// 8. ドットカードバトル体験版を公開する前に
if (C.games.includes('dot-battle')) {
    const { online } = require('../site/games/dot-battle.js');
    ['privacy.html', 'privacy-en.html', 'privacy-fr.html'].forEach((p) => { if (online && !html[p].includes('Turnstile')) bad(p, '人との対戦のサーバーと Turnstile の説明がない（文は site/games/dot-battle.js の SERVER の所にある）'); });
    try {
        if (!require('child_process').execFileSync('git', ['ls-files', `${BATTLE}/card_battle/index.html`], { cwd: ROOT, stdio: 'pipe' }).length) notes.push(`${BATTLE} がまだ git に入っていない。このまま公開すると、ドットカードバトル体験版は始まらない`);
    } catch (e) { }   // git がない所では調べない
}

console.log(`${pages.length} ページ（うち site/ から ${mine.length}）を点検`);
notes.forEach((n) => console.log('お知らせ: ' + n));
if (errs.length) { console.error(errs.length + ' 件の問題\n  ' + errs.join('\n  ')); process.exit(1); }
console.log('問題なし');
