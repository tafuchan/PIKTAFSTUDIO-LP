/* どのページにも共通する <head>・ヘッダー・フッター・「ほかのゲーム」 */
const fs = require('fs'), path = require('path');
const C = require('./config.js'), UI = require('./ui.js'), APPS = require('./apps.js'), { phrase } = require('./phrase.js');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const loc = (code) => C.locales.find((l) => l.code === code);
const abs = (lang, path) => C.url + loc(lang).prefix + path;
const strip = (s) => s.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '');
const ph = (s, lang) => phrase(s, lang, esc);   // 文節で折り返す文（class="ph" と組で使う）
// css と js の名前に付ける版。中身が変わると名前も変わるので、前に見た人の古い写しと新しいページが混ざらない
const ver = (u) => require('crypto').createHash('sha256').update(fs.readFileSync(path.join(__dirname, '..', u))).digest('hex').slice(0, 8);
const versioned = (html) => html.replace(/ (href|src)="(\/[^"?]+\.(?:css|js))"/g, (m, a, u) => ` ${a}="${u}?v=${ver(u)}"`);
const jsonld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

/* p = { lang, path, langs, title, desc, ogTitle, ogDesc, ogImage, canonical, noCanonical, alternates, css, cover, ld, robots, page, head, body, end, scripts } */
function page(p) {
    const l = loc(p.lang), ui = UI[p.lang];
    const url = abs(p.lang, p.path), canonical = p.canonical || url;
    const alt = p.alternates !== false && p.langs.length > 1
        ? [...p.langs.map((c) => [c, abs(c, p.path)]), ['x-default', abs(p.langs.includes(C.xDefault) ? C.xDefault : C.defaultLang, p.path)]] : [];
    // 切り替え先（結果ページのように hreflang を付けないページでも、相手の言語のページへ直接行けるように）
    const others = p.langs.filter((c) => c !== p.lang);
    const head = [
        `<meta charset="UTF-8">`,
        `<meta name="viewport" content="width=device-width, initial-scale=1${p.cover ? ', viewport-fit=cover' : ''}">`,
        `<title>${esc(p.title)}</title>`,
        `<meta name="description" content="${esc(p.desc)}">`,
        `<meta name="robots" content="${p.robots || 'max-image-preview:large'}">`,
        p.noCanonical ? '' : `<link rel="canonical" href="${canonical}">`,
        ...alt.map(([c, u]) => `<link rel="alternate" hreflang="${c}" href="${u}">`),
        `<meta property="og:type" content="website">`,
        `<meta property="og:site_name" content="${C.name}">`,
        `<meta property="og:title" content="${esc(p.ogTitle || p.title)}">`,
        `<meta property="og:description" content="${esc(p.ogDesc || p.desc)}">`,
        p.noCanonical ? '' : `<meta property="og:url" content="${url}">`,
        `<meta property="og:locale" content="${l.og}">`,
        ...others.map((c) => `<meta property="og:locale:alternate" content="${loc(c).og}">`),
        `<meta property="og:image" content="${C.url}${p.ogImage}">`,
        `<meta property="og:image:width" content="1200">`, `<meta property="og:image:height" content="630">`,
        `<meta name="twitter:card" content="summary_large_image">`, `<meta name="twitter:site" content="@${C.xHandle}">`,
        `<link rel="icon" href="/favicon.ico" sizes="32x32">`, `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`,
        `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`,
        `<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">`, `<meta name="theme-color" content="#17151c" media="(prefers-color-scheme: dark)">`,
        `<link rel="stylesheet" href="/css/fonts.css">`,
        ...p.css.map((h) => `<link rel="stylesheet" href="${h}">`),
        `<script>(function(){var t=null;try{t=localStorage.getItem('theme')}catch(e){}if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t)})();</script>`,
        `<script src="/js/analytics.js"></script>`,
        ...(p.head || []),
        ...(p.ld || []).map(jsonld)
    ].filter(Boolean).map((x) => '    ' + x).join('\n');
    return versioned(`<!DOCTYPE html>
<html lang="${p.lang}" data-prefix="${l.prefix}" data-page="${p.page}">
<head>
${head}
</head>
<body>
    <a class="skip" href="#main">${ui.skip}</a>
${header(p, others)}
${p.body}
${p.end || `    <div class="end end-slim">${footer(p.lang)}</div>`}
${(p.scripts || []).map((s) => '    ' + s).join('\n')}
</body>
</html>
`);
}

function header(p, others) {
    const l = loc(p.lang), ui = UI[p.lang], home = l.prefix + '/';
    const o = others[0];
    return `    <header class="topbar">
        <div class="wrap topbar-inner">
            <a href="${home}" class="logo"><img src="/favicon.svg" alt="" width="30" height="30">${C.name}</a>
            <nav class="topnav">
                <a href="${home}#games">${ui.navGames}</a>
                <a href="${home}#apps">${ui.navApps}</a>
                <a class="nav-about" href="${home}#about">${ui.navAbout}</a>
                ${o ? `<a class="lang" href="${loc(o).prefix + p.path}" hreflang="${o}" lang="${o}" data-track="lang:${o}"><span>${loc(o).name}</span></a>` : ''}
            </nav>
        </div>
    </header>${o ? '\n' + langTip(p, others) : ''}`;
}

/* 見る人の言語に合うページがあるときだけ、上に1行で知らせる。自動では移動しない。
   表示前に決めるので、あとから画面がずれない */
function langTip(p, others) {
    return others.map((o) => `    <div class="lang-tip" id="lang-tip" data-lang="${o}" lang="${o}" hidden><a href="${loc(o).prefix + p.path}" hreflang="${o}" data-track="langtip:${o}">${UI[o].langTip}</a><button type="button" aria-label="${UI[o].close}">×</button></div>`).join('\n') + `
    <script>(function(){var k='lang-tip',b=document.getElementById(k);try{if(localStorage.getItem(k))return}catch(e){}
    var me=document.documentElement.lang,w=(navigator.languages||[navigator.language]).map(function(x){return String(x).slice(0,2).toLowerCase()}),have=[me].concat([].map.call(document.querySelectorAll('.lang-tip'),function(x){return x.dataset.lang}));
    var hit=w.filter(function(x){return have.indexOf(x)>-1})[0]||'${C.xDefault}';if(hit===me||have.indexOf(hit)<0)return;
    document.querySelectorAll('.lang-tip').forEach(function(x){if(x.dataset.lang===hit)x.hidden=false;x.addEventListener('click',function(e){try{localStorage.setItem(k,'1')}catch(_){}if(e.target.tagName==='BUTTON')x.hidden=true})})})();</script>`;
}

function footer(lang) {
    const l = loc(lang), ui = UI[lang];
    return `
        <footer class="foot">
            <a href="${l.privacy}">${ui.privacy}</a>
            <a href="mailto:${C.email}">${ui.contact}</a>
            <button type="button" data-consent-settings>${ui.cookie}</button>
            <small>&copy; ${C.year} ${C.name}</small>
        </footer>
    `;
}

/* 地色が明るければ文字は濃い色、暗ければ白 */
function lum(hex) {
    const v = [1, 3, 5].map((i) => { const c = parseInt(hex.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
const tone = (hex) => (lum(hex) > 0.2 ? `--c:${hex};--on:#17151c;--chip:rgba(255,255,255,.42)` : `--c:${hex};--on:#fff;--chip:rgba(0,0,0,.22)`);
const TRI = '<svg viewBox="0 0 13 15" width="13" height="15" aria-hidden="true"><path d="M2.2 2.1v10.8l8.8-5.4z" fill="currentColor" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>';

/* カードの絵と動画。img/clip.mp4 と clip.jpg（動画の1コマ目）。絵の中に文字があるゲームは clip-en.* のように言語ごとに置く。無ければ thumb.jpg */
const has = (f) => fs.existsSync(path.join(__dirname, '..', f));
function screen(g, lang) {
    const dir = `/play/${g.slug}/img/`, name = [`clip-${lang}`, 'clip'].find((n) => has(dir + n + '.jpg'));
    return name ? { img: dir + name + '.jpg', mp4: has(dir + name + '.mp4') ? dir + name + '.mp4' : '', w: 540, h: 720 } : { img: dir + 'thumb.jpg', mp4: '', w: 800, h: 800 };
}
/* o = { h: 見出しの段, now: 最初の画面に出る（すぐ読み込む） } */
function gameCard(g, lang, o = {}) {
    const m = g.meta[lang], ui = UI[lang], s = screen(g, lang), h = o.h || 'h3';
    return `<li><a class="gc gc-${g.genre}" href="${loc(lang).prefix}/play/${g.slug}/" style="${tone(g.color)}" data-track="game:${g.slug}">
                <span class="gc-screen"${s.mp4 ? ` data-clip="${s.mp4}"` : ''}><img src="${s.img}" alt="${esc(fill(ui.screenAlt, { title: m.title }))}" width="${s.w}" height="${s.h}"${o.now ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}></span><span class="gc-new" data-released="${g.released}" hidden>${ui.isNew}</span>
                <span class="gc-panel"><${h} class="gc-title ph">${ph(m.title, lang)}</${h}>
                <span class="gc-meta"><span class="gc-genre">${ui.genre[g.genre]}</span><span>${m.time}</span></span>
                <span class="gc-catch ph">${ph(m.catch, lang)}</span>
                <span class="gc-slot"><span class="gc-go">${TRI}${ui.play}</span></span></span></a></li>`;
}
const shelf = (cards, cls = '') => `<ul class="shelf n${Math.min(cards.length, 5)}${cards.length > 3 ? ' many' : ''}${cls}">
            ${cards.join('\n            ')}</ul>`;

const store = {
    iPhone: (a, lang) => `https://apps.apple.com/${lang === 'ja' ? 'jp/' : ''}app/id${a.storeId.ios}`,
    Android: (a, lang) => `https://play.google.com/store/apps/details?id=${a.storeId.android}${lang === 'ja' ? '' : '&amp;hl=' + lang}`
};
const icon = (a) => `<span class="ico"><img src="${a.icon}" alt="" width="256" height="256" loading="lazy" decoding="async"></span>`;
/* アプリの帯の1つ。その言語の紹介ページがあれば、絵と名前から行ける */
function appItem(a, lang) {
    const t = a[lang], url = a.url[lang], link = (x, extra = '') => (url ? `<a href="${url}" data-track="app:${a.id}"${extra}>${x}</a>` : x);
    return `<li class="app">${link(icon(a), ' tabindex="-1" aria-hidden="true"')}<div><h3>${link(esc(t.name))}</h3><p class="ph">${ph(t.desc, lang)}</p>
                <div class="os">${a.os.map((o) => `<a class="pill" href="${store[o](a, lang)}" target="_blank" rel="noopener" aria-label="${esc(t.name)} ${o}" data-track="store:${a.id}-${o.toLowerCase()}">${o}</a>`).join('')}</div></div></li>`;
}
/* ゲームの下の棚にまぜるアプリのカード（棚の形はゲームと同じ）。紹介ページがない言語ではストアへ直接行く。Android の人の行き先は data-android（kit.js が差し替える） */
function appCard(a, lang) {
    const t = a[lang], ui = UI[lang], url = a.url[lang], os = a.os[0];
    return `<li><a class="gc gc-app" href="${url || store[os](a, lang)}"${url ? '' : ` target="_blank" rel="noopener"${a.os.includes('Android') ? ` data-android="${store.Android(a, lang)}"` : ''}`} style="--c:#14bdb2;--on:#17151c;--chip:rgba(255,255,255,.42)" data-track="app:${a.id}">
                <span class="gc-screen">${icon(a)}</span>
                <span class="gc-panel"><h3 class="gc-title ph">${ph(t.name, lang)}</h3>
                <span class="gc-meta"><span class="gc-genre">${ui.app}</span><span>${a.os.join(' / ')}</span></span>
                <span class="gc-catch ph">${ph(t.desc, lang)}</span>
                <span class="gc-slot"><span class="gc-go">${ui.see}</span></span></span></a></li>`;
}
const followUrl = `https://x.com/intent/follow?screen_name=${C.xHandle}`;
/* ゲームのすぐ下に出す：ほかのゲームとアプリ1本の棚 → フォロー */
function more(games, lang, slug, appId) {
    const ui = UI[lang], others = games.filter((g) => g.slug !== slug && g.langs.includes(lang)).slice(0, 5), app = APPS.find((a) => a.id === appId);
    return `    <section class="wrap more" aria-labelledby="more-h">
        <h2 class="more-title" id="more-h">${ui.moreGames}</h2>
        ${shelf([...others.map((g) => gameCard(g, lang)), ...(app ? [appCard(app, lang)] : [])])}
        <div class="follow-bar"><p class="ph">${ph(ui.followTitle, lang)}</p><a class="pill pill-x" href="${followUrl}" target="_blank" rel="noopener" data-track="follow:x">${ui.followBtn}</a></div>
    </section>`;
}
module.exports = { C, UI, APPS, ver, esc, ph, fill, loc, abs, page, header, footer, shelf, gameCard, appItem, icon, more, screen, followUrl };
