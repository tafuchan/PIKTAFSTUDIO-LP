#!/usr/bin/env node
/* ドットカードバトル体験版のバトルの画面（play/dot-battle/app/）を、アプリ「ドットガチャ」のリポジトリから書き出す
   app/ の中は、この道具の書き出しだけで作る。手で直さない（直す場所はドットガチャのリポジトリ）
   使い方: node tools/build-dot-battle.mjs [ドットガチャのフォルダ]      書き出す（省くと $DOTGACHA_DIR、それもなければ となりの dotgacha）
           node tools/build-dot-battle.mjs --check                      app/ が書き出したままか調べる（ドットガチャのフォルダはいらない）
           node tools/build-dot-battle.mjs --local-art=<フォルダ>        下見用。カードの絵も手元から読む写しを、サイトの外のフォルダに作る
                                            （絵は decks.json のカードだけ。--all-art を足すと全部で約82MB。書き出しと --check には関係しない） */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { decodeDeck } from './dot-battle-code.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), APP = path.join(ROOT, 'play/dot-battle/app'), DECKS = path.join(ROOT, 'play/dot-battle/decks.json');
const args = process.argv.slice(2), opt = (name) => args.filter((a) => a === name || a.startsWith(name + '=')).map((a) => a.slice(name.length + 1))[0];
const sha = (data) => createHash('sha256').update(data).digest('hex');
const stop = (message) => { console.error(message); process.exit(1); };
const need = (ok, message) => { if (!ok) stop('書き出しを止めた: ' + message); };
const mb = (n) => (n / 1e6).toFixed(1) + 'MB';

/* 体験版では見えないのに、ページが必ず読みに行く絵。ファイルごと無くすと、読めなかった絵の読み直し（最大6回）が走るので、
   同じ名前で 1×1 の透明な絵を置く。どれもホーム・図鑑・ストーリーの画面のもので、体験版はその画面を出さない */
const BLANK = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64');
const BLANKS = {
    'card_battle/castle-home.webp': 'ホームの背景',
    'card_battle/battle-title.webp': 'ホームの題字',
    'card_battle/battle-title-en.webp': 'ホームの題字（英語）',
    'card_battle/retro-library.webp': '図鑑の背景（対戦中は闘技場の絵に替わる）',
    'card_battle/story-scroll.webp': 'ストーリーの背景',
};
/* チュートリアルの画面だけが読む絵。体験版はチュートリアルを出さないので、読みに行くことがない */
const LEFT_OUT = ['card_battle/reward-ticket.webp', 'card_battle/reward-coin.webp'];

const PRIVATE = /[\w.+-]+@[\w-]+\.[a-z]{2,}|AIza[\w-]{35}|(?:gh[pousr]_|github_pat_|xox[abp]-|AKIA|sk-|rcb_)\w{16,}|-----BEGIN [A-Z ]*PRIVATE KEY|\.(?:workers\.dev|pages\.dev|cloudfunctions\.net|firebaseapp\.com|firebaseio\.com)\b/;

const walk = (dir, base = '') => fs.readdirSync(path.join(dir, base), { withFileTypes: true }).flatMap((e) => {
    const name = base ? base + '/' + e.name : e.name;
    return e.isDirectory() ? walk(dir, name) : [name];
}).sort();

/* ---------- 点検 ---------- */
function check() {
    const record = path.join(APP, 'SOURCE.json');
    if (!fs.existsSync(record)) stop('play/dot-battle/app/SOURCE.json がない。node tools/build-dot-battle.mjs で書き出し直す');
    let source;
    try { source = JSON.parse(fs.readFileSync(record, 'utf8')); } catch (e) { stop('play/dot-battle/app/SOURCE.json が壊れている: ' + e.message); }
    const want = source.sha256 || {}, have = walk(APP).filter((f) => f !== 'SOURCE.json'), bad = [];
    let bytes = 0;
    for (const f of have) {
        const data = fs.readFileSync(path.join(APP, f));
        bytes += data.length;
        if (!Object.hasOwn(want, f)) bad.push('足されている  ' + f);
        else if (sha(data) !== want[f]) bad.push('変わっている  ' + f);
    }
    const there = new Set(have);
    for (const f of Object.keys(want)) if (!there.has(f)) bad.push('なくなっている  ' + f);
    if (!bad.length && (have.length !== source.files || bytes !== source.bytes)) bad.push(`数が合わない  記録 ${source.files}個 ${source.bytes}バイト、実際 ${have.length}個 ${bytes}バイト`);
    if (bad.length) stop(`play/dot-battle/app/ が書き出したままではない（${bad.length} 件）。手で直さず、ドットガチャ側を直して node tools/build-dot-battle.mjs で書き出し直す\n  `
        + bad.slice(0, 20).join('\n  ') + (bad.length > 20 ? `\n  ほか ${bad.length - 20} 件` : ''));
    console.log(`バトルの画面は書き出したまま（${have.length}個 ${mb(bytes)}、ルール版 ${source.rulesVersion.slice(0, 8)}、元 ${source.commit.slice(0, 8)}）`);
}

/* ---------- 材料を集める ---------- */
// dotgacha のコミットされているファイルだけを使う。app の中の名前 → 中身
function collect(src) {
    const git = (...a) => execFileSync('git', ['-C', src, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }).replace(/\n$/, '');
    const PATHS = ['assets/battle_rules', 'assets/data/catalog.json', 'assets/l10n', 'tools/card_battle/runtime', 'tools/card_battle/presentation.json',
        'tools/card_battle/token-art-lock.json', 'tools/card_battle/sandbox-ui-assets.json', 'tools/card_battle/rules/rules.json', 'web'];
    need(fs.existsSync(path.join(src, 'assets/battle_rules/index.html')), `ドットガチャのフォルダではない ${src}（場所を引数か DOTGACHA_DIR で渡す）`);
    const dirty = git('status', '--porcelain', '--', ...PATHS);
    need(!dirty, 'ドットガチャ側にコミットしていない変更がある\n' + dirty);
    const tracked = git('ls-files', '-z', '--', ...PATHS).split('\0').filter(Boolean);
    const read = (f) => fs.readFileSync(path.join(src, f)), json = (f) => JSON.parse(read(f).toString('utf8'));
    const commit = git('rev-parse', 'HEAD'), committedAt = git('show', '-s', '--format=%cI', 'HEAD');

    // 同梱のバトル（assets/battle_rules）が、今のルールと、今の画面の部品でできていることを確かめる
    const verification = json('assets/battle_rules/dg3-verification.json'), parts = json('tools/card_battle/presentation.json'), rules = json('tools/card_battle/rules/rules.json');
    const html = read('assets/battle_rules/index.html').toString('utf8'), designs = read('assets/battle_rules/dg3-card-designs.json');
    need(verification.rulesVersionSHA256 === rules.rulesVersionSHA256, '同梱のバトルのルール版が tools/card_battle/rules と違う（同梱を作り直すのが先）');
    need(sha(html) === verification.runtimeSHA256, '同梱のバトルの index.html が照合の記録と違う');
    need(sha(designs) === verification.mappingSHA256, '同梱のカードの定義が照合の記録と違う');
    const script = battleScript(html);
    need(sha(script) === verification.runtimeScriptSHA256, '同梱の対戦の処理が照合の記録と違う');
    for (const [f, digest] of Object.entries(json('tools/card_battle/sandbox-ui-assets.json'))) need(sha(read('web/' + f)) === digest, '画面の部品が確認済みのものと違う web/' + f);
    const lock = json('tools/card_battle/token-art-lock.json');
    need(sha(read('web/battle_tokens/manifest.json')) === lock.manifestSHA256 && sha(read('web/battle_token_art.js')) === lock.resolverSHA256, 'トークンの絵の一覧が確認済みのものと違う');

    const out = new Map([['card_battle/index.html', Buffer.from(webPage(html, parts, verification))], ['card_battle/catalog.json', read('assets/data/catalog.json')],
        ['card_battle/dg3-card-designs.json', designs], ['card_battle/dg3-verification.json', read('assets/battle_rules/dg3-verification.json')]]);
    need(battleScript(out.get('card_battle/index.html').toString('utf8')) === script, '対戦の処理が変わってしまった');
    const under = (dir) => tracked.filter((f) => f.startsWith(dir + '/'));
    for (const f of under('tools/card_battle/runtime')) out.set('card_battle/' + f.slice('tools/card_battle/runtime/'.length), read(f));
    for (const f of under('web')) { const name = f.slice(4); if (/^battle_[a-z_]+\.js$|^battle_ui\/|^battle_tokens\/|^card_battle_news\.json$/.test(name)) out.set(name, read(f)); }
    for (const f of ['battle_text_keys.json', 'battle_text_en.json']) out.set('assets/assets/l10n/' + f, read('assets/l10n/' + f));
    for (const f of LEFT_OUT) need(out.delete(f), '外すはずの絵がない ' + f);
    for (const f of Object.keys(BLANKS)) { need(out.has(f), '透明にするはずの絵がない ' + f); out.set(f, BLANK); }

    // 画面が名前で指しているファイルがそろっているか
    const manifest = json('web/battle_tokens/manifest.json');
    for (const f of [...Object.values(manifest.tokens), ...Object.values(manifest.common), ...Object.values(manifest.choices || {})]) need(out.has('battle_tokens/' + f), 'トークンの絵がない ' + f);
    for (const [, f] of out.get('card_battle/index.html').toString('utf8').matchAll(/<script\b[^>]* src="\.\.\/([^"]+)"/g)) need(out.has(f), 'ページが読む部品がない ' + f);
    // 元は非公開のリポジトリ、書き出す先は公開のリポジトリ。連絡先・鍵・内部の接続先が混ざっていたら止める（中身は表示しない）
    for (const [f, data] of out) if (/\.(?:js|json|css|html|txt)$/.test(f)) need(!PRIVATE.test(data.toString('utf8')), '公開してはいけないもの（連絡先・鍵・内部の接続先）が混ざっている ' + f);
    return { out, commit, committedAt, rulesVersion: verification.rulesVersionSHA256, src };
}
function battleScript(html) {
    const found = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.includes('const dg3LoadedScript=document.currentScript;'));
    need(found.length === 1, '対戦の処理のスクリプトが1つに決まらない');
    return found[0];
}
// アプリ用のページを Web 用にする。対戦の処理の外側だけを、ドットガチャの Web 版（token_presentation.py の page_parts）と同じ部品で替える
function webPage(html, parts, verification) {
    const P = parts.pageParts, once = (text, what) => need(html.split(text).length === 2, 'ページの中に1つだけあるはずのものが違う ' + what);
    const swap = (from, to) => { html = html.replace(from, () => to); };
    once('<head>', '<head>'); once('</head>', '</head>'); once('</body>', '</body>');
    once(parts.tokenArtLoader, 'トークンの絵の部品'); once(parts.uiLoaders, '画面の部品');
    if (!html.includes('name="dotgacha-battle-rules"')) swap('<head>', '<head>' + P.webRulesMeta.replace('{rules}', verification.rulesVersionSHA256));
    if (!html.includes('id="dotgacha-battle-audio"')) swap('</body>', P.audio + '\n</body>');
    if (html.includes(P.nativeCanvas)) swap(P.nativeCanvas, P.webCanvasGuard); // アプリは演出の Canvas をいつも止める。Web は触る端末だけ
    else if (!html.includes(P.webCanvasGuard)) swap('</head>', P.webCanvasGuard + '\n</head>');
    swap('<head>', '<head><meta name="robots" content="noindex">'); // 体験版のページの中で開くもの。単独では検索に出さない（dotgacha.com は robots.txt で外している）
    once(P.audio, '音の部品'); once(P.webCanvasGuard, '演出の Canvas の部品'); need(!html.includes(P.nativeCanvas), 'アプリ用の Canvas の指定が残った');
    return html;
}
const save = (dir, files) => { for (const [name, data] of files) { const f = path.join(dir, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); } };

/* ---------- 書き出し ---------- */
function build({ out, commit, committedAt, rulesVersion }) {
    const names = [...out.keys()].sort(), bytes = names.reduce((n, f) => n + out.get(f).length, 0);
    const source = {
        about: 'tools/build-dot-battle.mjs が書き出したもの。手で直さない。調べるときは node tools/build-dot-battle.mjs --check',
        app: 'ドットガチャ', commit, committedAt, rulesVersion, files: names.length, bytes,
        blank: Object.keys(BLANKS), leftOut: LEFT_OUT,
        sha256: Object.fromEntries(names.map((f) => [f, sha(out.get(f))])),
    };
    // 途中で止まっても半端な app/ を残さないよう、となりに作ってから入れ替える
    const next = APP + '.next';
    fs.rmSync(next, { recursive: true, force: true });
    save(next, names.map((f) => [f, out.get(f)]));
    fs.writeFileSync(path.join(next, 'SOURCE.json'), JSON.stringify(source, null, 1) + '\n');
    fs.rmSync(APP, { recursive: true, force: true });
    fs.renameSync(next, APP);
    console.log(`play/dot-battle/app/ に ${names.length}個 ${mb(bytes)} を書き出した（元 ${commit.slice(0, 8)}、ルール版 ${rulesVersion.slice(0, 8)}）`);
}

/* ---------- 下見用の写し（絵を手元から読む） ---------- */
// <フォルダ>/ は app/ の代わりに置けるもの。絵は <フォルダ>/art/<分類>/<番号>_full.webp に入れ、配信元の絵の URL を読むところだけ差し替える
const LOCAL_ART = `<script id="preview-local-art">{const CDN='https://assets.dotgacha.com/assets/catalog/',near=u=>typeof u==='string'&&u.startsWith(CDN)?new URL('../art/'+u.slice(CDN.length).split('?')[0],location.href).href:u,p=HTMLImageElement.prototype,d=Object.getOwnPropertyDescriptor(p,'src'),set=p.setAttribute;Object.defineProperty(p,'src',{...d,set(u){d.set.call(this,near(u))}});p.setAttribute=function(n,v){return set.call(this,n,n==='src'?near(v):v)}}</script>`;
function preview({ out, src }, to) {
    need(to, '--local-art=<フォルダ> と書く');
    const dir = path.resolve(to);
    need(path.relative(ROOT, dir).startsWith('..'), '下見用の写しはサイトの外に作る（公開するものと混ざるため） ' + dir);
    need(!fs.existsSync(dir) || !fs.readdirSync(dir).length || fs.existsSync(path.join(dir, 'PREVIEW.txt')), '空でないフォルダには作らない ' + dir);
    const all = args.includes('--all-art');
    need(all || fs.existsSync(DECKS), 'play/dot-battle/decks.json がない（先に tools/build-dot-battle-decks.mjs。または --all-art）');
    const catalog = JSON.parse(out.get('card_battle/catalog.json')), slug = new Map(catalog.categories.map((c) => [c.id, c.slug]));
    const want = all ? null : new Set(JSON.parse(fs.readFileSync(DECKS, 'utf8')).decks.flatMap((d) => decodeDeck(d.c).ids));
    fs.rmSync(dir, { recursive: true, force: true });
    save(dir, out);
    save(dir, [['card_battle/index.html', out.get('card_battle/index.html').toString('utf8').replace('<head>', () => '<head>' + LOCAL_ART)], ['PREVIEW.txt', '下見用の写し。公開しない（tools/build-dot-battle.mjs --local-art）\n']]);
    // アプリの中の絵は鍵で混ぜてある。鍵はこの公開リポジトリに書かず、バトルのページにあるものを読む
    const found = out.get('card_battle/index.html').toString('utf8').match(/const SPRITE_KEY = new TextEncoder\(\)\.encode\('([^']+)'\)/);
    need(found, '絵の鍵がページの中に見つからない');
    const key = Buffer.from(found[1]);
    let count = 0, bytes = 0;
    for (const item of catalog.items) {
        if (want && !want.has(item.id)) continue;
        const name = `${slug.get(item.c)}/${item.id}_full.webp`, data = fs.readFileSync(path.join(src, 'assets/sprites', name));
        if (data.subarray(0, 4).toString('latin1') !== 'RIFF') for (let i = 0; i < data.length; i++) data[i] ^= key[i % key.length];
        need(data.subarray(0, 4).toString('latin1') === 'RIFF', '絵が読めない ' + name);
        save(dir, [['art/' + name, data]]);
        count++; bytes += data.length;
    }
    console.log(`下見用の写しを ${dir} に作った（カードの絵 ${count}枚 ${mb(bytes)}）。サイトの play/dot-battle/app/ の代わりに置いて見る`);
}

if (args.includes('--check')) check();
else {
    const files = collect(path.resolve(args.find((a) => !a.startsWith('--')) || process.env.DOTGACHA_DIR || path.join(ROOT, '../dotgacha')));
    if (opt('--local-art') !== undefined) preview(files, opt('--local-art'));
    else build(files);
}
