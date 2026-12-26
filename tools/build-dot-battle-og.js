#!/usr/bin/env node
/* ドットカードバトル体験版の共有画像（play/dot-battle/og/main.jpg と og/en/main.jpg、1200x630）を、実際のページから作る
   カードの絵は手元の dotgacha から読む（DOTGACHA_DIR、なければ ../dotgacha）
   使い方: node tools/build-dot-battle-og.js [組み方.数字]   （友だちに送るリンク ?m= の、版のあと） */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'play/dot-battle/og'), DECK = process.argv[2] || 'r.hn'; // 生き物・食べもの・宝石・雪の妖精がまざった、明るい「ごちゃまぜ」。deal.json の版が変わったら選び直す
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
// 左に題名とひとこと、右に配られる20枚
const CSS = `.topbar,.more,.about-game,.end,.match{display:none!important}
.game-frame{position:fixed!important;inset:0;width:1200px!important;height:630px!important;margin:0!important;z-index:999}
.scr-title{display:block!important}.scr-deal{display:block!important;background:none!important}
.deal-name,.power,.deal-status,.deal-foot,.note,.menu .bt,.menu .box>:not(.headline){display:none!important}
.dcb-logo{position:absolute!important;left:44px;top:70px;width:500px!important;margin:0!important}.trial{font-size:26px!important;padding:8px 22px!important}
.menu{position:absolute;left:44px;bottom:62px;width:500px!important}.menu .box{padding:20px 12px!important}.headline{font-size:32px!important}
.deal{--g:8px!important;--h:570px!important;position:absolute;right:24px;top:14px;display:block!important;padding:8px!important}
.deal-cards{width:calc((var(--h) - 3 * var(--g)) / 1.2 + 4 * var(--g))}
.dc,.dc *{animation:none!important;transition:none!important}`;
(async () => {
    const { chromium } = require('playwright');
    const { routeOutside } = await import(path.join(process.env.DOTGACHA_DIR || path.join(ROOT, '../dotgacha'), 'tools/card_battle/battle-screen.mjs'));
    const server = http.createServer((q, r) => {
        let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
        if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
        r.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    });
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
    const browser = await chromium.launch(), version = JSON.parse(fs.readFileSync(path.join(ROOT, 'play/dot-battle/deal.json'), 'utf8')).version;
    for (const lang of ['ja', 'en']) {
        const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' });
        await page.addInitScript(() => { localStorage.setItem('analytics-consent', 'denied'); localStorage.setItem('theme', 'light'); });
        await routeOutside(page);
        await page.goto(`http://127.0.0.1:${server.address().port}${lang === 'ja' ? '' : '/en'}/play/dot-battle/?m=${version}.${DECK}`);
        await page.click('#btn-start');
        await page.waitForFunction(() => !document.querySelector('#btn-go').disabled && [...document.querySelectorAll('#deal-grid img')].every((i) => i.naturalWidth), null, { timeout: 60000 });
        await page.addStyleTag({ content: CSS }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
        const f = path.join(OUT, lang === 'ja' ? '' : lang, 'main.jpg'); fs.mkdirSync(path.dirname(f), { recursive: true });
        await page.screenshot({ path: f, type: 'jpeg', quality: 86 });
        console.log(path.relative(ROOT, f), Math.round(fs.statSync(f).size / 1024) + 'KB'); await page.close();
    }
    await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
