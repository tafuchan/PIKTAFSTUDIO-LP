/* どのページにも共通する <head>・ヘッダー・フッター・「ほかのゲーム」 */
const C = require('./config.js'), UI = require('./ui.js'), APPS = require('./apps.js');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const loc = (code) => C.locales.find((l) => l.code === code);
const abs = (lang, path) => C.url + loc(lang).prefix + path;
const strip = (s) => s.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '');
const jsonld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

/* p = { lang, path, langs, title, desc, ogTitle, ogDesc, ogImage, ogUrl, canonical, alternates, css, fonts, ld, robots, page, body, scripts } */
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
        `<link rel="preconnect" href="https://fonts.googleapis.com">`, `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`,
        `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${p.fonts || 'M+PLUS+Rounded+1c:wght@400;700;800'}&display=swap">`,
        ...p.css.map((h) => `<link rel="stylesheet" href="${h}">`),
        `<script>(function(){var t=null;try{t=localStorage.getItem('theme')}catch(e){}if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t)})();</script>`,
        `<script src="/js/analytics.js"></script>`,
        ...(p.ld || []).map(jsonld)
    ].filter(Boolean).map((x) => '    ' + x).join('\n');
    return `<!DOCTYPE html>
<html lang="${p.lang}" data-prefix="${l.prefix}" data-page="${p.page}">
<head>
${head}
</head>
<body>
    <a class="skip" href="#main">${ui.skip}</a>
${header(p, others)}
${p.body}
${footer(p.lang)}
${(p.scripts || []).map((s) => '    ' + s).join('\n')}
</body>
</html>
`;
}

function header(p, others) {
    const l = loc(p.lang), ui = UI[p.lang], home = l.prefix + '/';
    const o = others[0];
    return `    <header class="topbar">
        <div class="wrap topbar-inner">
            <a href="${home}" class="logo"><span class="logo-mark" aria-hidden="true"></span>${C.name}</a>
            <nav class="topnav">
                <a href="${home}#games">${ui.navGames}</a>
                <a href="${home}#apps">${ui.navApps}</a>
                ${o ? `<a class="lang" href="${loc(o).prefix + p.path}" hreflang="${o}" lang="${o}" data-track="lang:${o}">${loc(o).name}</a>` : ''}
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
    return `    <footer class="footer">
        <ul class="footer-links">
            <li><a href="${l.prefix}/">${C.name}</a></li>
            <li><a href="${l.privacy}">${ui.privacy}</a></li>
            <li><a href="mailto:${C.email}">${ui.contact}</a></li>
            <li><button type="button" data-consent-settings>${ui.cookie}</button></li>
        </ul>
        <p>&copy; ${C.year} ${C.name}</p>
    </footer>`;
}

const thumb = (g, lang) => (g.thumbs && g.thumbs[lang]) || `/play/${g.slug}/img/thumb.jpg`;
function gameCard(g, lang, h = 'h3') {
    const m = g.meta[lang], ui = UI[lang];
    return `<a class="game-card" href="${loc(lang).prefix}/play/${g.slug}/" data-track="game:${g.slug}">
                <span class="badge-new" data-released="${g.released}" hidden>${ui.isNew}</span>
                <span class="game-thumb"><img src="${thumb(g, lang)}" alt="${esc(fill(ui.screenAlt, { title: m.title }))}" width="800" height="800" loading="lazy" decoding="async"></span>
                <span class="game-body"><${h} class="game-title">${esc(m.title)}</${h}>
                <span class="game-catch">${esc(m.catch)}</span>
                <span class="game-meta"><span class="chip chip-${g.genre}">${ui.genre[g.genre]}</span><span class="chip">${m.time}</span></span></span></a>`;
}
const appUrl = (a, lang) => a.url[lang] || a.url[C.defaultLang];
function appRow(a, lang) {
    return `<a class="app-row" href="${appUrl(a, lang)}" data-track="app:${a.id}">
                <img src="${a.icon}" alt="" width="64" height="64" loading="lazy">
                <span><h3>${esc(a[lang].name)}</h3><span class="app-desc">${esc(a[lang].desc)}</span><span class="chip">${a.os.join(' / ')}</span></span></a>`;
}
/* 結果・ゲームの下に出す：ほかのゲーム → フォロー → アプリ1本 */
function more(games, lang, slug, appId) {
    const ui = UI[lang], others = games.filter((g) => g.slug !== slug && g.langs.includes(lang)).slice(0, 6);
    const app = APPS.find((a) => a.id === appId);
    return `        <div class="more">
            ${others.length ? `<h2 class="section-title">${ui.moreGames}</h2>
            <div class="games-grid">${others.map((g) => gameCard(g, lang)).join('\n            ')}</div>` : ''}
            <div class="follow-box"><p>${ui.followTitle}</p><a class="btn btn-x" href="https://x.com/intent/follow?screen_name=${C.xHandle}" target="_blank" rel="noopener" data-track="follow:x">𝕏 ${ui.followBtn}</a></div>
            ${app ? `<h2 class="section-title">${ui.appsTitle}</h2>
            <div class="apps-grid">${appRow(app, lang)}</div>` : ''}
        </div>`;
}
module.exports = { C, UI, APPS, esc, fill, loc, abs, strip, page, gameCard, appRow, more, thumb };
