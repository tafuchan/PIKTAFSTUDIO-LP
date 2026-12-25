#!/usr/bin/env node
/* トップのカードで流す短い動画（img/clip.mp4）と、その1コマ目（img/clip.jpg）を、実際のゲーム画面から作る
   準備:   ffmpeg と playwright が使えること
   使い方: node tools/build-clips.js [slug]     （slug を省くと全部）
          node tools/build-clips.js slug --keep （撮ったコマを一時フォルダに残す）
   ゲームを足すとき: 下の CLIPS に { langs, view, scale, crop, css, record } を1つ足す。
     langs  絵の中に文字があるゲームだけ書く（ja は clip.*、ほかは clip-<言語>.*）
     view   撮るときの画面の大きさ。scale をかけて（crop があればその範囲だけ切り出して）540x720 になるようにする
     prepare ページを開く前にすること（省ける）
     record 録り方。g.open で開く → g.freeze で時計を止める → g.roll で1コマずつ進めながら撮る → g.startAt で1コマ目を選ぶ */
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const FPS = 15, W = 540, H = 720, MAX_MP4 = 350, MAX_JPG = 60; // 上限は KB

const CLIPS = {
    // 20枚が配られて、めくれる（デッキ名とリーダースキルも出る）→ 別の20枚。カードの絵は手元の dotgacha から読む（DOTGACHA_DIR、なければ ../dotgacha）
    'dot-battle': {
        langs: ['ja', 'en'], view: [360, 480], scale: 1.5,
        css: `.scr-title,.deal-kicker,.deal-foot{display:none!important}
            .scr-deal{padding:10px!important;gap:8px!important;justify-content:center}.deal-head{margin:0!important}.deal-name{font-size:19px!important}
            .deal-grid{width:288px!important;gap:6px!important;grid-template-columns:repeat(5,1fr)!important}`,
        async prepare(page) { await (await import(path.join(process.env.DOTGACHA_DIR || path.join(ROOT, '../dotgacha'), 'tools/card_battle/battle-screen.mjs'))).routeOutside(page); },
        // 見せるデッキ（組み方と、?m= の終わりの数字）。1k7 はサイボーグとライオンとエビ、18 はドラゴン。deal.json の版が変わったら選び直す
        decks: [['r', '1k7'], ['t', '18']],
        async record(g) {
            await g.open('#frame', () => document.querySelector('#btn-start'));
            const opened = () => !document.querySelector('#btn-go').disabled && [...document.querySelectorAll('#deal-grid img')].every((i) => i.complete && i.naturalWidth);
            await g.page.evaluate(() => document.querySelector('#btn-start').click());   // 1回目は読み込みのため（撮らない）
            await g.page.waitForFunction(opened, null, { timeout: 60000 });
            await g.freeze();
            for (const deck of CLIPS['dot-battle'].decks) {
                await g.page.evaluate(([kind, seed]) => {
                    crypto.getRandomValues = (a) => a.fill(parseInt(seed, 36));
                    document.querySelector(`#kinds-again input[value="${kind}"]`).click(); document.querySelector('#btn-again').click();
                }, deck);
                await g.rollUntil(opened); await g.roll(26);
            }
            g.startAt(38);
        }
    },

    // ケイビインが廊下の奥から迫ってくる。横長（PC）の画面の、まんなかだけを使う（人が大きく映り、まわりの暗い所が入らない）
    'horror-check': {
        gl: true, view: [960, 720], scale: 1.5, crop: [300, 120, 360, 480], eq: 'gamma=1.25',
        css: '#hud,#hint,#stick,#scr-title,#scr-over{display:none!important}',
        // ゲームの中の化け物を、置き場所を決められるようにつかんでおく
        init: () => {
            const assign = Object.assign;
            Object.assign = (o, ...a) => { if (a[0] && 'repath' in a[0]) window.__monster = o; return assign(o, ...a); };
        },
        async record(g) {
            await g.open('#frame', () => window.__horror && window.__horror.ready);
            await g.freeze();
            // まっすぐで長い廊下のある迷路になるまで作り直す
            const hall = await g.page.evaluate(() => {
                for (let seed = 1; seed < 400; seed++) {
                    window.__seed(seed);
                    document.querySelector('#btn-start').click();
                    const b = window.__horror.shot(0);
                    if (b.n >= 10) return b;
                }
                throw new Error('長い廊下が見つからない');
            });
            await g.page.evaluate(() => { Math.random = () => 0.99; }); // 懐中電灯をちらつかせない
            // うしろに下がれるように、廊下の中ほどまで歩いておく（最後まで同じマスに並ばない距離。並ぶと化け物が立ち止まる）
            await g.run(3.45, () => { window.__horror.debugMove = { f: 1, s: 0, run: false }; });
            // 6m 先から追ってくるケイビインと、うしろ向きに下がるプレイヤー（速さも動きもゲームのまま）
            await g.page.evaluate((b) => {
                const st = window.__horror, M = window.__monster, [x, z] = st.ppos();
                M.g.position.set(x + b.dx * 6.4, 0, z + b.dz * 6.4);
                M.g.rotation.y = Math.atan2(-b.dx, -b.dz);
                Object.assign(M, { state: 'hunt', path: [], repath: 0 });
                st.debugMove = { f: -1, s: 0, run: false };
            }, hall);
            await g.run(0.3);
            // 近づききったら、ゲームの暗転（#fade）で暗くして、はじめに戻る
            const n = 48, fade = 5;
            await g.roll(n, ([i, n, fade]) => {
                const st = window.__horror, near = Math.min((i + 1) / fade, (n - i) / fade, 1);
                document.querySelector('#fade').style.opacity = 1 - near;
                st.pitch = -0.05 + 0.07 * i / n;
            }, fade);
            g.startAt(20);
        }
    },

    // 結果（絵と題名）→ スロット → 別の結果 → スロット → はじめの結果
    'unsei-2027': {
        langs: ['ja', 'en'], view: [270, 360], scale: 2,
        css: `.game-head,.result-body,.meters,.lucky,.result-actions,.collection,.rare-badge{display:none!important}
            .game-panel{display:grid!important;align-content:center;padding-top:14px} /* 上のふちにはカードの NEW が少し重なる */
            .screen{padding:0 5px!important}
            .result-icon svg{width:156px!important;height:156px!important}
            .result-lead{font-size:17px!important;line-height:1.5!important}
            .slot{min-height:0!important;padding:0 4px 14px}
            .slot-label{font-size:26px!important}
            .slot-window{font-size:24px!important;letter-spacing:-.02em;width:100%;padding:30px 0!important} /* いちばん長い Blanket Burrito Year が入る大きさ */
            :lang(en) .result-icon svg{width:142px!important;height:142px!important}
            :lang(en) .result-title{font-size:31px!important}
            :lang(en) .result-lead{padding:0 24px}
            :lang(ja) .result-title{font-size:38px!important}
            :lang(ja) .slot-window{font-size:30px!important}`,
        async record(g) {
            await g.open('#machine', () => document.querySelector('#form'));
            const name = { ja: 'ぴくたふ', en: 'Piktaf' }[g.lang];
            // その結果になる誕生日を探して、フォームに入れて送る
            const play = (id) => g.page.evaluate(([id, name]) => {
                const D = window.UNSEI, key = name.normalize('NFKC').toLowerCase();
                for (let m = 1; m <= 12; m++) for (let d = 1; d <= 28; d++) {
                    const h = window.PK.hash(key + '|' + m + '-' + d + '|2027');
                    if (h % 100 === 7 || D.RESULTS[(h >>> 8) % D.RESULTS.length].id !== id) continue;
                    document.querySelector('#name').value = name;
                    document.querySelector('#month').value = m; document.querySelector('#day').value = d;
                    document.querySelector('#btn-again').click();
                    document.querySelector('#name').value = name;
                    document.querySelector('#form').requestSubmit();
                    return;
                }
                throw new Error('この名前では出ない結果: ' + id);
            }, [id, name]);
            const shown = () => !document.querySelector('#screen-result').hidden;
            await g.freeze();
            await play('gyakuten');
            await g.runUntil(shown);
            for (const next of ['kinun', 'gyakuten']) {
                await g.roll(26);           // 結果（はじめの6コマは、ぽんと出る動き）
                await play(next);
                await g.roll(5);            // スロットは、速いはじめと、ゆっくり止まる終わりを使う
                await g.run(2.4);           // 題名が1周する分だけ飛ばすので、つなぎ目でも順番のまま続く
                await g.rollUntil(shown);
            }
            g.startAt(7);
        }
    }
};

/* ---------- ページの中で動かすもの ---------- */

// 時計。freeze のあとは、__step(ミリ秒) と言われた分だけ進む（重い画面でも、コマの間隔がそろう）
const CLOCK = () => {
    try { localStorage.setItem('analytics-consent', 'denied'); localStorage.setItem('theme', 'light'); } catch (e) { }
    let s = 1;
    window.__seed = (n) => { s = n; };
    Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let now = 0, id = 1e6, frames = [], timers = [], frozen = false;
    const anims = new WeakMap(), raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => raf((t) => { if (frozen) frames.push([++id, f]); else f(t); });
    window.__freeze = () => {
        now = performance.now(); frozen = true;
        performance.now = () => now;
        window.requestAnimationFrame = (f) => { frames.push([++id, f]); return id; };
        window.cancelAnimationFrame = (n) => { frames = frames.filter((x) => x[0] !== n); };
        window.setTimeout = (f, ms = 0, ...a) => { timers.push([++id, now + (+ms || 0), () => f(...a)]); return id; };
        const clear = window.clearTimeout;
        window.clearTimeout = (n) => { timers = timers.filter((x) => x[0] !== n); clear(n); };
    };
    window.__step = (ms) => {
        for (let k = Math.ceil(ms / 34), d = ms / k; k > 0; k--) {
            now += d;
            for (let due; (due = timers.filter((x) => x[1] <= now).sort((a, b) => a[1] - b[1])[0]);) { timers.splice(timers.indexOf(due), 1); due[2](); }
            const q = frames; frames = [];
            for (const [, f] of q) f(now);
            // CSS の動きも同じ時計で進める
            for (const a of document.getAnimations()) {
                const t = anims.has(a) ? anims.get(a) + d : 0; anims.set(a, t);
                if (t >= a.effect.getComputedTiming().endTime) a.finish(); else { a.pause(); a.currentTime = t; }
            }
        }
    };
};
// ゲームの部分だけを画面いっぱいに出す（ヘッダーや説明など、まわりは消す）
const ONLY = (sel) => {
    const el = document.querySelector(sel);
    for (let e = el; e !== document.body; e = e.parentElement) for (const s of e.parentElement.children) if (s !== e) s.style.setProperty('display', 'none', 'important');
    const full = { position: 'fixed', inset: 0, width: '100vw', height: '100vh', 'max-width': 'none', 'max-height': 'none', 'min-height': 0, margin: 0, border: 0, 'border-radius': 0, 'box-shadow': 'none', 'z-index': 999 };
    for (const k in full) el.style.setProperty(k, full[k], 'important');
    window.dispatchEvent(new Event('resize'));
};

/* ---------- 録る ---------- */

function serve() {
    const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.json': 'application/json' };
    const server = http.createServer((req, res) => {
        let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
        if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
        if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' });
        fs.createReadStream(f).pipe(res);
    });
    return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

async function record(browser, base, slug, lang) {
    const c = CLIPS[slug], [w, h] = c.view, [x, y, cw, ch] = c.crop || [0, 0, w, h];
    if (cw * c.scale !== W || ch * c.scale !== H) throw new Error(`${slug}: 切り出した大きさが ${W}x${H} にならない`);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: c.scale, locale: lang === 'ja' ? 'ja-JP' : lang, colorScheme: 'light', timezoneId: 'Asia/Tokyo' });
    await ctx.route(/googletagmanager|google-analytics/, (r) => r.abort());
    await ctx.addInitScript(CLOCK);
    if (c.init) await ctx.addInitScript(c.init);
    const page = await ctx.newPage();
    if (c.prepare) await c.prepare(page);
    page.on('pageerror', (e) => { console.error(slug, 'ページのエラー:', e.message); process.exitCode = 1; });

    let shots = [];
    const step = 1000 / FPS;
    const g = {
        page, lang,
        async open(sel, ready) {
            await page.goto(`${base}${lang === 'ja' ? '' : '/' + lang}/play/${slug}/`, { waitUntil: 'load' });
            await page.waitForFunction(ready, null, { timeout: 60000 });
            await page.evaluate(ONLY, sel);
            await page.addStyleTag({ content: c.css || '' });
            await page.evaluate(() => document.fonts.ready);
            // サイトのフォントが届かないまま撮ると、字の形が変わってしまう
            if (c.langs && !(await page.evaluate(() => [...document.fonts].some((f) => f.status === 'loaded')))) throw new Error(slug + ': フォントを読めていない');
        },
        async freeze() { await page.evaluate(() => window.__freeze()); await page.waitForTimeout(200); await g.run(0.2); },
        // 撮らずに進める（秒）。before は進める前に1回だけ呼ぶ
        async run(sec, before) { if (before) await page.evaluate(before); for (let i = 0; i < Math.round(sec * FPS); i++) await page.evaluate((ms) => window.__step(ms), step); },
        async runUntil(done) { for (let i = 0; i < FPS * 20; i++) { if (await page.evaluate(done)) return; await g.run(1 / FPS); } throw new Error('終わらない'); },
        // n コマ撮る。each は1コマごとに、進める前に呼ぶ（[何コマ目, n, arg] を受け取る）
        async roll(n, each, arg) {
            for (let i = 0; i < n; i++) {
                if (each) await page.evaluate(each, [i, n, arg]);
                await page.evaluate((ms) => window.__step(ms), step);
                shots.push(await page.screenshot({ type: 'png', clip: { x, y, width: cw, height: ch } }));
            }
        },
        async rollUntil(done) { for (let i = 0; i < FPS * 20; i++) { await g.roll(1); if (await page.evaluate(done)) return; } throw new Error('終わらない'); },
        // 1コマ目にするコマ。その前のコマは終わりにつなぐ
        startAt(i) { shots = shots.slice(i).concat(shots.slice(0, i)); }
    };
    await c.record(g);
    await ctx.close();
    return shots;
}

/* ---------- 書き出す ---------- */

const ffmpeg = (...a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a]);
const kb = (f) => fs.statSync(f).size / 1024;
function encode(shots, out, eq) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-')), mp4 = path.join(dir, 'out.mp4'), jpg = path.join(dir, 'out.jpg'), first = path.join(dir, 'first.png');
    try {
        shots.forEach((b, i) => fs.writeFileSync(path.join(dir, String(i).padStart(3, '0') + '.png'), b));
        // 大きすぎるときは画質を少しずつ下げる
        for (let crf = 23; ; crf++) {
            ffmpeg('-framerate', String(FPS), '-i', path.join(dir, '%03d.png'),
                '-vf', (eq ? `eq=${eq},` : '') + 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
                '-c:v', 'libx264', '-profile:v', 'main', '-preset', 'veryslow', '-crf', String(crf), '-an',
                '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', mp4);
            if (kb(mp4) <= MAX_MP4) break;
            if (crf > 36) throw new Error('小さくならない: ' + out + '.mp4');
        }
        // 静止画は、動画の1コマ目そのもの（再生が始まるときに絵が動かないように）
        ffmpeg('-i', mp4, '-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709:in_range=tv,format=rgb24', first);
        for (let q = 2; ; q++) {
            ffmpeg('-i', first, '-q:v', String(q), '-pix_fmt', 'yuvj420p', jpg);
            if (kb(jpg) <= MAX_JPG) break;
            if (q > 20) throw new Error('小さくならない: ' + out + '.jpg');
        }
        // 両方できてから置く（途中で止まっても、前の動画と静止画の組がくずれない）
        fs.copyFileSync(mp4, out + '.mp4'); fs.copyFileSync(jpg, out + '.jpg');
    } finally {
        if (process.argv.includes('--keep')) console.log('  コマ:', dir); else fs.rmSync(dir, { recursive: true });
    }
}

(async () => {
    const only = process.argv.slice(2).find((a) => !a.startsWith('--'));
    if (only && !CLIPS[only]) throw new Error(`${only} の録り方がない（CLIPS に足す）`);
    const { chromium } = require('playwright');
    const server = await serve(), base = `http://127.0.0.1:${server.address().port}`;
    try {
        for (const slug of only ? [only] : Object.keys(CLIPS)) {
            const c = CLIPS[slug];
            const browser = await chromium.launch({ args: c.gl ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] });
            try {
                for (const lang of c.langs || ['ja']) {
                    const shots = await record(browser, base, slug, lang);
                    const out = path.join(ROOT, 'play', slug, 'img', lang === 'ja' ? 'clip' : 'clip-' + lang);
                    fs.mkdirSync(path.dirname(out), { recursive: true });
                    encode(shots, out, c.eq);
                    console.log(path.relative(ROOT, out), `${(shots.length / FPS).toFixed(1)}秒`, `mp4 ${kb(out + '.mp4').toFixed(0)}KB`, `jpg ${kb(out + '.jpg').toFixed(0)}KB`);
                }
            } finally { await browser.close(); }
        }
    } finally { server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
