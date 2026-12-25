/* トップ・ゲーム・結果・404 の各ページ */
const L = require('./layout.js');
const { C, UI, APPS, esc, ph, fill, loc, abs, page, header, footer, shelf, gameCard, appItem, icon, more, screen, followUrl } = L;
const org = { '@type': 'Organization', '@id': C.url + '/#org', name: C.name, url: C.url + '/', logo: C.url + '/apple-touch-icon.png', sameAs: ['https://x.com/' + C.xHandle] };

const ogTop = (lang) => `/img/og-top${lang === C.defaultLang ? '' : '-' + lang}.jpg`;

function home(games, lang) {
    const ui = UI[lang], list = games.filter((g) => g.langs.includes(lang));
    return page({
        lang, path: '/', langs: C.locales.map((l) => l.code), page: 'top',
        title: ui.seoTitle, desc: ui.seoDesc, ogTitle: `${C.name} | ${ui.h1}`, ogImage: ogTop(lang),
        css: ['/css/play.css', '/css/portal.css'],
        ld: lang === C.defaultLang ? [{ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', '@id': C.url + '/#site', name: C.name, alternateName: C.altNames, url: C.url + '/', publisher: { '@id': C.url + '/#org' } }, org] }] : [],
        body: `    <main id="main">
        <section id="games" class="wrap">
            <div class="intro">
                <h1 class="ph">${ph(ui.h1, lang)}</h1>
                <div class="intro-row"><p class="ph">${ph(ui.sub, lang)}</p>
                    <a class="mini" href="#apps" aria-label="${ui.appsTitle}"><b>${ui.appsTitle}</b>${APPS.map(icon).join('').replace(/ loading="lazy" decoding="async"/g, '')}</a></div>
            </div>
            <h2 class="sr-only">${ui.gamesTitle}</h2>
            ${shelf(list.map((g, i) => gameCard(g, lang, { now: i < 3 })))}
        </section>
        <section id="apps" class="apps"><div class="wrap">
            <div>
                <h2 class="ph">${ph(ui.appsTitle, lang)}</h2>
                <p class="apps-sub ph">${ph(ui.appsSub, lang)}</p>
            </div>
            <ul class="applist">
            ${APPS.map((a) => appItem(a, lang)).join('\n            ')}</ul>
        </div></section>
    </main>`,
        end: `    <div class="end">
        <section class="follow">
            <h2 class="ph">${ph(ui.followTitle, lang)}</h2>
            <a class="pill pill-x" href="${followUrl}" target="_blank" rel="noopener" data-track="follow:x">${ui.followBtn}</a>
        </section>
        <section class="about-s" id="about"><span id="contact"></span>
            <h2>${ui.aboutTitle}</h2>
            <p class="ph">${ph(ui.about, lang)}</p>
            <p class="ph">${ph(ui.streaming, lang)}</p>
        </section>${footer(lang)}</div>`,
        scripts: ['<script src="/play/kit/kit.js"></script>']
    });
}

const texts = (g, lang) => require(`../play/${g.slug}/i18n/${lang}.js`);
const og = (g, lang, id) => `/play/${g.slug}/og/${lang === C.defaultLang ? '' : lang + '/'}${id}.jpg`;

function game(games, g, lang) {
    const ui = UI[lang], m = g.meta[lang], t = texts(g, lang), dir = `/play/${g.slug}/`;
    const ld = [{ '@context': 'https://schema.org', '@graph': [
        { '@type': g.genre === 'quiz' ? 'WebApplication' : ['VideoGame', 'WebApplication'], name: m.title, url: abs(lang, dir), description: m.seoDesc,
          image: C.url + og(g, lang, 'main'), inLanguage: lang, applicationCategory: g.genre === 'quiz' ? 'EntertainmentApplication' : 'GameApplication', operatingSystem: 'Any',
          ...(g.webgl ? { browserRequirements: 'Requires WebGL' } : {}), ...(g.genre === 'quiz' ? {} : { gamePlatform: 'Web browser', playMode: g.online ? ['https://schema.org/SinglePlayer', 'https://schema.org/MultiPlayer'] : 'https://schema.org/SinglePlayer', genre: g.schemaGenre }),
          isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: lang === 'ja' ? 'JPY' : 'USD' }, datePublished: g.released, publisher: { '@type': 'Organization', name: C.name, url: C.url + '/' } },
        { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: ui.navGames, item: abs(lang, '/') }, { '@type': 'ListItem', position: 2, name: m.title }] }] }];
    return page({
        lang, path: dir, langs: g.langs, page: g.slug, cover: g.cover, title: m.seoTitle, desc: m.seoDesc, ogTitle: m.ogTitle, ogDesc: m.ogDesc, ogImage: og(g, lang, 'main'),
        css: [...(g.names ? ['/css/fonts-names.css'] : []), '/css/play.css', dir + 'style.css'], head: g.head, ld,
        body: `    <main id="main">
    <div class="wrap play-wrap"><noscript><p class="need-js">${ui.needJs}</p></noscript>${g.frame(t, esc, lang)}
    </div>
${more(games, lang, g.slug, g.app)}
    <div class="wrap">
        <div class="about-game">
            <section><h2>${ui.aboutGame}</h2>${m.about.map((x) => `<p>${x}</p>`).join('')}</section>
            <section><h2>${ui.howto}</h2><ul>${(m.howto || t.rules).map((x) => `<li>${x}</li>`).join('')}</ul></section>
            ${m.spoiler === false ? '' : `<section><h2>${ui.results}</h2><ul class="kinds">${g.ids.map((id) => `<li>${esc(g.result(t, id).title)}</li>`).join('')}</ul></section>`}
            <section><h2>${ui.faq}</h2><dl>${m.faq.map(([q, a]) => `<dt>${q}</dt><dd>${a}</dd>`).join('')}</dl></section>
            ${m.credit ? `<p class="credit">${m.credit}</p>` : ''}
        </div>
    </div>
    </main>`,
        scripts: [`<script src="${dir}i18n/${lang}.js"></script>`, '<script src="/play/kit/kit.js"></script>', ...(g.scripts || ['game.js']).map((s) => `<script src="${dir}${s}"></script>`)]
    });
}

/* 結果ごとの共有ページ。canonical はゲーム本体、og:url と画像はこの結果のもの */
function result(games, g, lang, id) {
    const ui = UI[lang], m = g.meta[lang], t = texts(g, lang), dir = `/play/${g.slug}/`, r = g.result(t, id);
    return page({
        lang, path: `${dir}r/${id}/`, langs: g.langs, alternates: false, canonical: abs(lang, dir), page: g.slug + '-result',
        title: fill(m.resultTitle, { type: r.title }), desc: fill(m.resultDesc, { lead: r.lead }), ogImage: og(g, lang, id),
        css: ['/css/play.css', dir + 'style.css'],
        body: `    <main id="main">
    <div class="wrap play-wrap">
        <div class="card result share-card">
            <p class="kicker">${esc(m.title)}</p>
            <p class="o-you">${t.thisPerson || ui.thisPerson}</p>
            <h1 class="o-type" style="--c:${g.colors[id]}">${esc(r.title)}</h1>
            <p class="o-lead">${esc(r.lead)}</p>
            <img class="share-img" src="${og(g, lang, id)}" alt="${esc(`${m.title}: ${r.title}`)}" width="1200" height="630">
            <a class="btn btn-pink btn-big btn-block" href="${loc(lang).prefix}${dir}" data-track="cta:${g.slug}">${ui.playFree}</a>
        </div>
    </div>
${more(games, lang, g.slug, g.app)}
    </main>`,
        scripts: ['<script src="/play/kit/kit.js"></script>', `<script>PK.track('shared_landing',{game:'${g.slug}',result:'${id}'})</script>`]
    });
}

/* 404 は1枚だけ。アドレスが /en/ などで始まればその言語、ほかは見る人のブラウザの言語に、ヘッダーとフッターごと切り替える */
function notFound(games) {
    const title = (lang) => `${UI[lang].nfTitle} - ${C.name}`;
    const block = (lang) => `<div data-l="${lang}" lang="${lang}"${lang === C.defaultLang ? '' : ' hidden'}><div class="intro"><h1 class="ph">${ph(UI[lang].nfTitle, lang)}</h1><p class="ph">${ph(UI[lang].nfText, lang)}</p></div>
            ${shelf(games.filter((g) => g.langs.includes(lang)).slice(0, 6).map((g) => gameCard(g, lang, { h: 'h2' })))}</div>`;
    const parts = Object.fromEntries(C.locales.filter((l) => l.code !== C.defaultLang).map((l) => [l.code, { title: title(l.code), prefix: l.prefix, skip: UI[l.code].skip, top: header({ lang: l.code, path: '/' }, []), foot: footer(l.code) }]));
    return page({
        lang: C.defaultLang, path: '/', langs: [C.defaultLang], page: '404', noCanonical: true, robots: 'noindex',
        title: title(C.defaultLang), desc: UI[C.defaultLang].nfText, ogImage: ogTop(C.defaultLang), css: ['/css/play.css', '/css/portal.css'],
        body: `    <main class="wrap" id="main">${C.locales.map((l) => block(l.code)).join('\n        ')}
    </main>`,
        scripts: [`<script>(function(){var P=${JSON.stringify(parts).replace(/</g, '\\u003c')},d=document,r=d.documentElement,$=function(s){return d.querySelector(s)};
    var c=[(location.pathname.match(/^\\/(\\w\\w)\\//)||[])[1]].concat([].slice.call(navigator.languages||[navigator.language]),'${C.xDefault}').map(function(x){return String(x).slice(0,2).toLowerCase()}).filter(function(x){return $('[data-l="'+x+'"]')})[0],p=P[c];if(!p)return;
    d.querySelectorAll('[data-l]').forEach(function(x){x.hidden=x.getAttribute('data-l')!==c});
    r.lang=c;r.setAttribute('data-prefix',p.prefix);d.title=p.title;$('.skip').textContent=p.skip;$('.topbar').outerHTML=p.top;$('.foot').outerHTML=p.foot})();</script>`, '<script src="/play/kit/kit.js"></script>']
    });
}

function sitemap(games) {
    const urls = [];
    const add = (path, langs, mod, img) => langs.forEach((lang) => {
        const alts = langs.length > 1 ? [...langs.map((c) => [c, abs(c, path)]), ['x-default', abs(langs.includes(C.xDefault) ? C.xDefault : C.defaultLang, path)]] : [];
        urls.push(`  <url><loc>${abs(lang, path)}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}${alts.map(([c, u]) => `<xhtml:link rel="alternate" hreflang="${c}" href="${u}"/>`).join('')}${img ? `<image:image><image:loc>${C.url}${img(lang)}</image:loc></image:image>` : ''}</url>`);
    });
    add('/', C.locales.map((l) => l.code), games.map((g) => g.updated || g.released).sort().pop());
    games.forEach((g) => add(`/play/${g.slug}/`, g.langs, g.updated || g.released, (lang) => og(g, lang, 'main')));
    ['/dotgacha/', '/simpletodo/'].forEach((p) => add(p, ['ja']));
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
}
module.exports = { home, game, result, notFound, sitemap, texts, og };
