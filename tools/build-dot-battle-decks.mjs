#!/usr/bin/env node
/* ドットカードバトル体験版で配るデッキ（play/dot-battle/decks.json）を作る
   カードは8,192枚の全部から。デッキの組み方はアプリの「自動で編成」（battle_deck_ui.js の __battleDeckDraft）そのまま
   作ったデッキは全部、体験版と同じ対戦の処理で何度も戦わせ、止まる・必ず勝つ・必ず負けるデッキは作り直す
   材料は書き出し済みの play/dot-battle/app/ だけ（先に node tools/build-dot-battle.mjs）
   使い方: node tools/build-dot-battle-decks.mjs [--decks=500] [--jobs=2] [--seed=20261223] [--report=<ファイル>]   作って試す（約20分）
           node tools/build-dot-battle-decks.mjs --names    英語の名前だけを付け直す（カードは変えない。すぐ終わる）
           node tools/build-dot-battle-decks.mjs --check    decks.json が今の app/ と合っているか調べる */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { encodeDeck, decodeDeck } from './dot-battle-code.mjs';

const DIR = path.resolve(import.meta.dirname, '../play/dot-battle'), APP = path.join(DIR, 'app'), FILE = path.join(DIR, 'decks.json');
const args = process.argv.slice(2), num = (name, fallback) => +(args.find((a) => a.startsWith(name + '=')) || '').split('=')[1] || fallback;
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8'), json = (f) => JSON.parse(read(f));
const HP = 20, GAMES = 6, ROUND_LIMIT = 60; // 体験版の体力、1つの役（先攻の客・相手のコンピューター）で戦う回数、これを過ぎたら決着しないとみなすラウンド
const versionOf = (rules, decks) => createHash('sha256').update(rules + JSON.stringify(decks)).digest('hex').slice(0, 10);
const randomFrom = (seed) => () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };

/* ---------- 対戦の処理 ---------- */
// ページの中のCPU戦（index.html の buildLocalEngineFactory）と同じ組み立て方。違いは、試すのに使う関数を expose で受け取ることだけ
function engineFactory() {
    let source = [...read('card_battle/index.html').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('const dg3LoadedScript=document.currentScript;'));
    const replace = (from, to) => { if (source.split(from).length !== 2) throw Error('対戦の処理を組み立てられない（app/ の作りが変わった） ' + from); source = source.replace(from, () => to); };
    replace("if(who!=='player')picked=runtimeBestPick(options,normalized);else if", 'if');
    replace('  const wait=ms=>new Promise(r=>setTimeout(r,ms));', '  const wait=ms=>Promise.resolve();');
    replace('  init();', 'engineOptions.expose?.({plan:v21AutoPlan,best:runtimeBestPick,cost:cardCost,canPlay,face:battleCanTargetHero,targets:validTargets,power:leaderPowerAvailable,POWERS:DG_LEADER_RULES.POWERS});return roomEnginePort(engineOptions);');
    source = source.replace(/^\s*\(\(\)\s*=>\s*{/, 'return (()=>{');
    const create = new Function('catalog', 'mapping', 'verification', 'seed', 'engineOptions', 'window', `"use strict";
const Math=Object.create(globalThis.Math);let rng=seed>>>0||1;Math.random=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return(rng>>>0)/4294967296};
const node=()=>({classList:{add(){},remove(){},toggle(){},contains(){return false}},style:{},dataset:{},addEventListener(){},querySelectorAll(){return[]},setAttribute(){},getAttribute(){return null},value:'',innerHTML:'',textContent:'',hidden:false,disabled:false});
const nodes=new Map(),storage=new Map(),document={querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s)},querySelectorAll(){return[]}},localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout=()=>0,clearTimeout=()=>{},confirm=()=>true;
const location=undefined,parent=undefined,top=undefined,fetch=()=>Promise.reject(Error("offline")),requestAnimationFrame=undefined,cancelAnimationFrame=undefined,setInterval=()=>0,clearInterval=()=>{},matchMedia=undefined,getComputedStyle=undefined,ResizeObserver=undefined,MutationObserver=undefined,IntersectionObserver=undefined,history=undefined,sessionStorage=undefined,Audio=undefined,Image=undefined;
` + source);
    const data = [json('card_battle/catalog.json'), json('card_battle/dg3-card-designs.json'), json('card_battle/dg3-verification.json')];
    return (seed) => { const host = { scrollTo() {} }; let inside; const engine = create(...data, seed, { cpuAuto: true, expose: (x) => { inside = x; } }, host); return { engine, host, inside }; };
}

// 1試合。客（player）が先攻、相手（cpu）はリーダースキルなしで、体力はどちらも20。simple は「はじめての人」に似せた単純な動き
async function playGame(make, { a, b, seed, simple }) {
    const { engine, host, inside } = make(seed), choose = host.testBattle.chooseTargets;
    host.testBattle.chooseTargets = (req) => (req.who === 'player' ? Promise.resolve(inside.best(req.options, req.selector)) : choose(req)); // 客の対象選びも、AUTO と同じ点数で決める
    engine.initialize([a.ids, b.ids], 'player', [a.powerId, 'none'], [HP, HP]);
    const heavy = (who) => engine.state[who].hand.flatMap((c, i) => (c.cost >= 4 ? [i] : []));
    let steps = 0;
    try {
        await engine.command('cpu', { type: 'mulligan', indices: heavy('cpu') });
        await engine.command('player', { type: 'mulligan', indices: simple ? [] : heavy('player') });
        while (!engine.state.gameOver) {
            if (engine.state.round > ROUND_LIMIT || ++steps > 4000) throw Error('決着しない');
            if (engine.state.phase === 'cpu') { await engine.command('cpu', { type: 'autoCpu' }); continue; }
            const m = simple ? simpleMove(engine.state, inside) : inside.plan('player'), at = m.face ? { face: true } : { target: m.t?.instance };
            await engine.command('player', m.kind === 'attack' ? { type: 'attack', attacker: m.a.instance, ...at } : m.kind === 'leader' ? { type: 'leaderAttack', ...at }
                : m.kind === 'play' ? { type: 'play', index: m.i } : m.kind === 'power' ? { type: 'leaderPower' } : { type: 'end' });
        }
    } catch (e) { return { error: String(e.message || e).slice(0, 200), round: engine.state.round }; }
    return { win: engine.state.cpu.hp <= 0 && engine.state.player.hp > 0, round: engine.state.round };
}
// 出せる中でいちばん重いカードを出し、余ったマナでスキルを使い、攻撃はいつも相手のリーダーへ（止められたら、いちばん左へ）
function simpleMove(state, inside) {
    const me = state.player, card = me.hand.map((c, i) => ({ c, i })).filter((x) => inside.canPlay('player', x.c)).sort((x, y) => inside.cost('player', y.c) - inside.cost('player', x.c))[0];
    if (card) return { kind: 'play', i: card.i };
    if (inside.power('player').ok) return { kind: 'power' };
    for (const a of me.field) {
        if (!a.ready || a.stun || !a.atk || a.attackProhibitedUntil || a.v05Dormant) continue;
        if (inside.face(a)) return { kind: 'attack', a, face: true };
        const t = inside.targets(a, state.cpu)[0];
        if (t) return { kind: 'attack', a, t };
    }
    return { kind: 'end' };
}

/* ---------- デッキを作る ---------- */
const STYLES = ['fast', 'balanced', 'heavy'];
// 英語のデッキ名は、日本語の名前「種族・組み方」から決める（Bird Rush など）。種族はアプリの英語表示の言葉
// 組み方はカードの文の言葉（Last Call・Trigger）か、カードゲームでふつうに使う短い言葉。アプリの言葉をつなぐと Dog Death Synergy のように読みにくい
const THEME_EN = { 横展開: 'Swarm', 破壊時連携: 'Last Call', 登場時連携: 'Triggers', マジック連携: 'Magic', 大型展開: 'Giants', 回復連携: 'Healing', 種族連携: 'Tribe',
    速攻連携: 'Rush', スキル連携: 'Skills', 除去コントロール: 'Control', 守り: 'Defense', バランス: 'Mix' };
const TRIBE_EN = { トップス: 'Tops', 靴: 'Shoe', ズボン: 'Trouser', コスメ: 'Cosmetics', 菓子: 'Sweets', 焼き菓子: 'Baked Sweets', チョコレート菓子: 'Chocolate' }; // 名前の先頭に置くと別の意味に読める言葉だけ
function englishName(ja) {
    const [tribe, theme] = ja.split('・'), t = TRIBE_EN[tribe] || (tribesEn ||= json('assets/assets/l10n/battle_text_en.json').tribes)[tribe], w = THEME_EN[theme];
    if (!t || !w) throw Error(`英語の名前が決まらない ${ja}`);
    return `${t} ${w}`;
}
let tribesEn = null;

function drafter(make, seed) {
    const { engine, inside } = make(1), pool = [...engine.cards.values()];
    const ui = read('battle_deck_ui.js'), context = vm.createContext({});
    vm.runInContext(ui.slice(ui.indexOf('// Owned-card deck planner.')), context);
    const { propose } = context.__battleDeckDraft;
    // はじめから使えるリーダースキル（ストーリーを進めて増えるものは入れない）
    const powers = Object.values(inside.POWERS).filter((p) => p.selectable && !p.hidden && !p.storyStage);
    // 種族ごとのデッキの数は、カードの多い種族ほど多く（枚数の平方根）。12枚に満たない種族は主役にしない
    const size = new Map(), random = randomFrom(seed), used = new Map(), names = new Map(), themes = new Map();
    for (const c of pool) for (const t of c.tribes) size.set(t, (size.get(t) || 0) + 1);
    const tribeList = [...size].filter(([, n]) => n >= 12), slots = [];
    let serial = 0;
    const fill = () => {
        const next = tribeList.flatMap(([t, n]) => Array(Math.max(1, Math.round(Math.sqrt(n) / 3))).fill(t));
        for (let i = next.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [next[i], next[j]] = [next[j], next[i]]; }
        slots.push(...next);
    };
    return {
        pool, powers,
        next(share) {
            for (let tries = 0; ; tries++) {
                if (!slots.length) fill();
                const n = serial++, style = STYLES[n % 3], tribe = slots.shift();
                // 前のデッキで使ったカードほど、材料に入りにくくする（配るデッキ全体で、いろいろなカードに出会えるように）
                const cards = pool.filter((c) => { const u = used.get(c.id) || 0; return !u || random() < [0, .5, .25, .1][Math.min(u, 3)]; });
                const p = propose(cards, [], style, tribe, { seed: seed + n * 7, powers }), en = englishName(p.name);
                // 組み方の偏りと同じ名前の重なりを抑える
                if (p.ids.length !== 20 || new Set(p.ids).size !== 20 || p.warnings.length || !p.ids.includes(p.coverId)) continue;
                if (tries < 6 && ((names.get(p.name) || 0) >= 3 || (themes.get(p.title) || 0) >= share)) continue;
                const deck = { ids: [...p.ids], powerId: p.powerId, cover: p.coverId, ja: p.name, en, style, theme: p.title, tribe };
                this.count(deck, 1);
                return deck;
            }
        },
        count(deck, by) { const add = (map, key) => map.set(key, (map.get(key) || 0) + by); deck.ids.forEach((id) => add(used, id)); add(names, deck.ja); add(themes, deck.theme); },
    };
}

/* ---------- 試す ---------- */
function pool(jobs) {
    const idle = [], waiting = [], all = Array.from({ length: jobs }, () => fork(fileURLToPath(import.meta.url), ['--worker']));
    const next = (w) => { const job = waiting.shift(); if (!job) { idle.push(w); return; } w.once('message', (r) => { job.done(r); next(w); }); w.send(job.games); };
    all.forEach((w) => { w.on('exit', (code) => { if (code) { console.error('試合を流す処理が止まった'); process.exit(1); } }); next(w); });
    return {
        async run(games, label) {
            const chunks = [], from = Date.now();
            for (let i = 0; i < games.length; i += 10) chunks.push(games.slice(i, i + 10));
            let done = 0;
            const parts = await Promise.all(chunks.map((c) => new Promise((resolve) => {
                waiting.push({ games: c, done: (r) => { done += c.length; if (done % 500 < c.length) console.log(`  ${label} ${done}/${games.length}  ${Math.round((Date.now() - from) / 1000)}秒`); resolve(r); } });
                if (idle.length) next(idle.shift());
            })));
            return parts.flat();
        },
        close: () => all.forEach((w) => w.disconnect()),
    };
}
const rate = (list) => +(list.filter((r) => r.win).length / (list.length || 1)).toFixed(3);
const spread = (values) => { const v = [...values].sort((a, b) => a - b), at = (q) => v[Math.min(v.length - 1, Math.floor(v.length * q))]; return { p10: at(.1), median: at(.5), p90: at(.9), max: v.at(-1) }; };

async function build() {
    const count = num('--decks', 500), seed = num('--seed', 20261223), make = engineFactory(), draft = drafter(make, seed), share = Math.ceil(count * .18);
    const source = json('SOURCE.json'), decks = [], from = Date.now(), random = randomFrom(seed + 1), workers = pool(num('--jobs', 2));
    console.log(`カード ${draft.pool.length}枚から ${count} デッキを組む（使うリーダースキル ${draft.powers.map((p) => p.name).join('・')}）`);
    for (let i = 0; i < count; i++) { decks.push(draft.next(share)); if ((i + 1) % 100 === 0) console.log(`  ${i + 1}/${count}  ${Math.round((Date.now() - from) / 1000)}秒`); }

    // each[i] はデッキ i の成績（visitor 客として、cpu 相手として）。どちらの役でも6試合ずつ
    const each = decks.map(() => ({ visitor: [], cpu: [] })), dropped = [], other = (i) => { let j; do j = Math.floor(random() * count); while (j === i); return j; };
    const game = (a, b, simple = false) => ({ i: a, j: b, a: decks[a], b: decks[b], seed: Math.floor(random() * 4294967295) || 1, simple });
    const record = (games, results, only = null) => games.forEach((g, n) => {
        if (!only || only.has(g.i)) each[g.i].visitor.push(results[n]);
        if (!only || only.has(g.j)) each[g.j].cpu.push(results[n].error ? results[n] : { ...results[n], win: !results[n].win });
    });
    let games = Array.from({ length: GAMES }, () => { const shift = 1 + Math.floor(random() * (count - 1)); return decks.map((d, i) => game(i, (i + shift) % count)); }).flat();
    const first = await workers.run(games, '全デッキの試合');
    record(games, first);
    for (let pass = 1; pass <= 12; pass++) {
        // 止まったデッキは作り直す。どちらかの役で全勝・全敗のデッキは、6試合ずつ足してから決める（まぐれと区別する）
        const failed = (i) => [...each[i].visitor, ...each[i].cpu].some((r) => r.error), extreme = (r) => r.length > 0 && (r.every((x) => x.win) || r.every((x) => !x.win));
        const doubt = decks.map((d, i) => i).filter((i) => failed(i) || extreme(each[i].visitor) || extreme(each[i].cpu));
        if (!doubt.length) break;
        const redo = doubt.filter((i) => failed(i) || each[i].visitor.length >= GAMES * 3);
        for (const i of redo) {
            dropped.push({ name: decks[i].ja, visitor: rate(each[i].visitor), cpu: rate(each[i].cpu), errors: [...new Set([...each[i].visitor, ...each[i].cpu].map((r) => r.error).filter(Boolean))] });
            draft.count(decks[i], -1); decks[i] = draft.next(share); each[i] = { visitor: [], cpu: [] };
        }
        games = doubt.flatMap((i) => Array.from({ length: GAMES }, () => [game(i, other(i)), game(other(i), i)]).flat());
        console.log(`  ${pass}回目の見直し  全勝か全敗 ${doubt.length - redo.length} デッキは試合を足す、${redo.length} デッキは作り直す`);
        record(games, await workers.run(games, '見直しの試合'), new Set(doubt));
    }
    const left = decks.filter((d, i) => { const e = each[i]; return [e.visitor, e.cpu].some((r) => r.length < GAMES || r.some((x) => x.error) || r.every((x) => x.win) || r.every((x) => !x.win)); });
    if (left.length) throw Error(`見直しても決まらないデッキが ${left.length} 個残った`);

    games = [0, 1].flatMap(() => decks.map((d, i) => game(i, other(i), true)));
    const simple = await workers.run(games, 'はじめての人に似せた試合');
    workers.close();
    write(decks, source);

    const visitor = each.flatMap((e) => e.visitor), tally = (key) => Object.fromEntries([...decks.reduce((m, d) => m.set(d[key], (m.get(d[key]) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]));
    const used = new Map(); decks.forEach((d) => d.ids.forEach((id) => used.set(id, (used.get(id) || 0) + 1)));
    const wins = (role) => spread(each.map((e) => rate(e[role])));
    const result = {
        デッキ: decks.length, 作り直した数: dropped.length, 作り直したデッキ: dropped, 使ったカードの種類: used.size, 同じカードの最多: Math.max(...used.values()),
        名前の種類: new Set(decks.map((d) => d.ja)).size, 速さ: tally('style'), 組み方: tally('theme'), リーダースキル: tally('powerId'),
        客がAUTOの試合: { 数: visitor.length, 勝率: rate(visitor), ラウンド: spread(visitor.map((r) => r.round)), デッキごとの勝率: wins('visitor'), 相手役のデッキごとの勝率: wins('cpu') },
        速さごとの客の勝率: Object.fromEntries(STYLES.map((s) => [s, rate(each.filter((e, i) => decks[i].style === s).flatMap((e) => e.visitor))])),
        はじめての人に似せた試合: { 数: simple.length, 止まった数: simple.filter((r) => r.error).length, 勝率: rate(simple.filter((r) => !r.error)), ラウンド: spread(simple.filter((r) => !r.error).map((r) => r.round)) },
        初回で止まった試合: first.filter((r) => r.error).length, かかった秒数: Math.round((Date.now() - from) / 1000),
    };
    console.log(JSON.stringify(result, null, 1));
    const file = args.find((a) => a.startsWith('--report='));
    if (file) fs.writeFileSync(file.slice(9), JSON.stringify({ ...result, 一覧: decks.map((d, i) => ({ ...d, visitor: rate(each[i].visitor), cpu: rate(each[i].cpu), games: each[i].visitor.length + each[i].cpu.length })) }, null, 1));
}
function write(decks, source) {
    const list = decks.map((d) => ({ c: encodeDeck(d.ids, d.powerId), k: d.cover, ja: d.ja, en: d.en }));
    fs.writeFileSync(FILE, `{"version":"${versionOf(source.rulesVersion, list)}","decks":[\n${list.map((d) => JSON.stringify(d)).join(',\n')}\n]}\n`);
    console.log(`play/dot-battle/decks.json に ${list.length} デッキ（${(fs.statSync(FILE).size / 1024).toFixed(0)}KB）`);
}
// 名前の決め方だけを変えたとき。カードは変えないので、試合はやり直さない（版は変わるので、対戦サーバーにも同じ decks.json を渡し直す）
function rename() {
    const list = JSON.parse(fs.readFileSync(FILE, 'utf8')).decks;
    write(list.map((d) => ({ ...decodeDeck(d.c), cover: d.k, ja: d.ja, en: englishName(d.ja) })), json('SOURCE.json'));
}

function check() {
    const bad = [], { version, decks } = JSON.parse(fs.readFileSync(FILE, 'utf8')), cards = new Set(json('card_battle/catalog.json').items.map((c) => c.id));
    if (version !== versionOf(json('SOURCE.json').rulesVersion, decks)) bad.push('版が app/ と合わない。app/ を書き出し直したら、デッキも node tools/build-dot-battle-decks.mjs で作り直して試す');
    decks.forEach((d, i) => {
        const deck = decodeDeck(d.c), ids = deck?.ids || [];
        if (ids.length !== 20 || new Set(ids).size !== 20 || ids.some((id) => !cards.has(id)) || encodeDeck(ids, deck.powerId) !== d.c) bad.push(`${i} 番のデッキが20種類のカードになっていない`);
        else if (!ids.includes(d.k)) bad.push(`${i} 番の表紙のカードがデッキに入っていない`);
        if (!d.ja || !d.en || /[ぁ-んァ-ヶ一-龥]/.test(d.en)) bad.push(`${i} 番の名前がおかしい`);
    });
    if (bad.length) { console.error('play/dot-battle/decks.json の問題\n  ' + bad.slice(0, 20).join('\n  ')); process.exit(1); }
    console.log(`配るデッキは問題なし（${decks.length} デッキ、版 ${version}）`);
}

if (args[0] === '--worker') {
    const make = engineFactory();
    process.on('message', async (games) => { const out = []; for (const g of games) out.push(await playGame(make, g)); process.send(out); });
    process.on('disconnect', () => process.exit(0));
} else if (args.includes('--check')) check();
else if (args.includes('--names')) rename();
else await build();
