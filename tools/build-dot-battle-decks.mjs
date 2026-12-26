#!/usr/bin/env node
/* ドットカードバトル体験版の、デッキの材料を作って試す。作るものは2つ
   play/dot-battle/deal.json  体験版がその場でデッキを組むとき（play/dot-battle/deal.js）に読む言葉とリーダースキルの表。app/ か deal.js を変えたら --deal で作り直す（すぐ終わる）
                              作り直すと版が変わり、前に送った友だちへのリンクは「新しい20枚を配ります」になる。動画と共有の絵のデッキ（build-clips.js・build-dot-battle-og.js の数字）も選び直す
   play/dot-battle/decks.json 人との対戦のサーバーが番号で配る、作り置きのデッキ。コンピューターとの対戦では使わない

   deal.json の使い方: node tools/build-dot-battle-decks.mjs --deal    作る
           node tools/build-dot-battle-decks.mjs --try=200 [--jobs=2] [--kind=r|t] [--foe=own|none] [--seed=1] [--report=<ファイル>]
                                                    体験版と同じ組み方で1つの種類につき200戦し、止まった対戦・勝率・ラウンド数を出す（半分は AUTO、半分ははじめての人に似せた動き。--jobs=3 で1分に約200戦）

   decks.json の作り方
   デッキの組み方はアプリの「自動で編成」（battle_deck_ui.js の __battleDeckDraft）そのまま。2段で作る
   1段目は、8,192枚から --decks の数だけ自由に組む。2段目は、そこに出てこなかったカードを固定して組んだデッキを後ろに足し、全部のカードがどれかのデッキに入るようにする（入れると対戦が止まるカードは STOPS）
   能力に要る仲間がほとんど無いカードは、最後の手段として1つのデッキに1枚だけ、仲間が足りないまま入れる（結果の「仲間が足りないまま入れたカード」）
   ふだんは --extend で後ろに足す（番号と中身の組が変わらない。STOPS のカードを増やしたときは、それが入ったデッキを外してから足す）
   作ったデッキは全部、体験版と同じ対戦の処理で何度も戦わせ、止まる・必ず勝つ・必ず負けるデッキは作り直す
   材料は書き出し済みの play/dot-battle/app/ だけ（先に node tools/build-dot-battle.mjs）
   decks.json の使い方: node tools/build-dot-battle-decks.mjs [--decks=500] [--jobs=2] [--seed=20261223] [--report=<ファイル>]   2段とも作って試す（--jobs=3 で約55分）
           node tools/build-dot-battle-decks.mjs --extend [--jobs=2] [--report=<ファイル>]   2段目だけ。今の decks.json のデッキは並びもそのままで（STOPS のカードが入ったものは外す）、後ろに足す
           node tools/build-dot-battle-decks.mjs --names    英語の名前だけを付け直す（カードは変えない。すぐ終わる）
           node tools/build-dot-battle-decks.mjs --check    deal.json と decks.json が今の app/ と合っているか調べる */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(import.meta.dirname, '../play/dot-battle'), APP = path.join(DIR, 'app'), FILE = path.join(DIR, 'decks.json'), DEAL = path.join(DIR, 'deal.json');
const DotDeal = createRequire(import.meta.url)(path.join(DIR, 'deal.js'));
const args = process.argv.slice(2), num = (name, fallback) => +(args.find((a) => a.startsWith(name + '=')) || '').split('=')[1] || fallback;
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8'), json = (f) => JSON.parse(read(f));
const HP = 20, GAMES = 6, ROUND_LIMIT = 60; // 体験版の体力、1つの役（先攻の客・相手のコンピューター）で戦う回数、これを過ぎたら決着しないとみなすラウンド
// 入れると対戦が止まるカード（アプリ側の不具合）。コインは「にんにく」を元に作られていて野菜として数えられるので、後攻がコインを使ったあと、
// 墓地の野菜「カード」を戻す効果がコインを選ぶと V05_MISSING_DINOSAUR_CORPSE で相手の番が進まなくなる。アプリを直して書き出し直したら、ここから消す
// この4枚（ビゴスからバブルアンドスクイークまで）は、「ランダムな料理カードを手札に加える」カードや、スキル「魔法の帽子」で対戦中に手に入ることもある。それで止まるのは約1,000試合に1回で、デッキを選んでも防げない
// ツキノワグマは、敵リーダーへのダメージの数が決まらないまま処理される。ふだんは0ダメージになり、相手に装甲があると INVALID_AMOUNT で止まる
// 綿棒・ワゴン・シンビジウムは、「ほかの味方のトリガー能力を発動する」どうし（写しが増えて同じカードが2枚になったときも）で選び合って終わらなくなり、ブラウザーごと固まる。ページの配り直しも出せないので入れない
// ほかに2つ、入れたままのものがある。どちらも止まるのは約10万試合に1回で、止まったらページが配り直しを出す
// プロジェクターの投影像が手札に戻り、もう一度使われると止まる。バンクシアと濡れ女が敵どうしで場にいると、芽が出ては倒れるのが終わらない
const STOPS = new Map([[300129, 'ツキノワグマ'], [3100364, 'ビゴス'], [3100425, 'ぶり大根鍋'], [3100632, 'パンツァネッラ'], [3100656, 'バブルアンドスクイーク'], [2400045, '綿棒'], [2000060, 'ワゴン'], [900086, 'シンビジウム']]);
const versionOf = (rules, decks) => createHash('sha256').update(rules + JSON.stringify(decks)).digest('hex').slice(0, 10);
const { randomFrom, costOf } = DotDeal;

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

// AUTO が、攻撃できないユニットに攻撃を命じることがある（「攻撃できない」と書かれたカードなど）。体験版では AUTO の印が消えるだけで対戦は続くので、refused に印を付けて次の手へ進む
// 1試合。客（player）が先攻で、体力はどちらも20。simple は「はじめての人」に似せた単純な動き。foe は相手（cpu）のリーダースキル
async function playGame(make, { a, b, seed, simple, foe = 'none' }) {
    const { engine, host, inside } = make(seed), choose = host.testBattle.chooseTargets;
    let asks = 0; // 1手の中の対象選びの数。互いに選び合って終わらない能力を、ここで止める
    host.testBattle.chooseTargets = (req) => { if (++asks > 1000) throw Error('対象選びが終わらない'); return req.who === 'player' ? Promise.resolve(inside.best(req.options, req.selector)) : choose(req); }; // 客の対象選びも、AUTO と同じ点数で決める
    engine.initialize([a.ids, b.ids], 'player', [a.powerId, foe], [HP, HP]);
    const heavy = (who) => engine.state[who].hand.flatMap((c, i) => (c.cost >= 4 ? [i] : []));
    const tired = new Set();
    let steps = 0, turn = 0, refused = false;
    try {
        await engine.command('cpu', { type: 'mulligan', indices: heavy('cpu') });
        await engine.command('player', { type: 'mulligan', indices: simple ? [] : heavy('player') });
        while (!engine.state.gameOver) {
            asks = 0;
            if (engine.state.round > ROUND_LIMIT || ++steps > 4000) throw Error('決着しない');
            if (engine.state.phase === 'cpu') { await engine.command('cpu', { type: 'autoCpu' }); continue; }
            // 0コストのカードを戻し合うデッキ（書き初めと七夕飾りなど）では、単純な動きだと番が終わらないので、40手で番を終える
            const m = simple ? (++turn > 40 ? { kind: 'end' } : simpleMove(engine.state, inside, tired)) : inside.plan('player'), at = m.face ? { face: true } : { target: m.t?.instance };
            const move = engine.command('player', m.kind === 'attack' ? { type: 'attack', attacker: m.a.instance, ...at } : m.kind === 'leader' ? { type: 'leaderAttack', ...at }
                : m.kind === 'play' ? { type: 'play', index: m.i } : m.kind === 'power' ? { type: 'leaderPower' } : { type: 'end' });
            await (m.kind !== 'attack' ? move : move.catch((e) => { if (e.message !== '攻撃できない対象です') throw e; refused = true; tired.add(m.a.instance); }));
            if (m.kind === 'end') { tired.clear(); turn = 0; }
        }
    } catch (e) { return { error: String(e.message || e).slice(0, 200), round: engine.state.round }; }
    return { win: engine.state.cpu.hp <= 0 && engine.state.player.hp > 0, round: engine.state.round, refused };
}
// 出せる中でいちばん重いカードを出し、余ったマナでスキルを使い、攻撃はいつも相手のリーダーへ（止められたら、いちばん左へ）
function simpleMove(state, inside, tired) {
    const me = state.player, card = me.hand.map((c, i) => ({ c, i })).filter((x) => inside.canPlay('player', x.c)).sort((x, y) => inside.cost('player', y.c) - inside.cost('player', x.c))[0];
    if (card) return { kind: 'play', i: card.i };
    if (inside.power('player').ok) return { kind: 'power' };
    for (const a of me.field) {
        if (tired.has(a.instance) || !a.ready || a.stun || !a.atk || a.attackProhibitedUntil || a.v05Dormant) continue;
        if (inside.face(a)) return { kind: 'attack', a, face: true };
        const t = inside.targets(a, state.cpu)[0];
        if (t) return { kind: 'attack', a, t };
    }
    return { kind: 'end' };
}

/* ---------- 配る材料（deal.json） ---------- */
const planner = () => { const ui = read('battle_deck_ui.js'), at = ui.indexOf('// Owned-card deck planner.'); if (at < 0) throw Error('「自動で編成」が見つからない（app/ の作りが変わった）'); return ui.slice(at); };
// 英語のデッキ名は、日本語の名前「種族・組み方」から決める（Bird Rush など）。種族はアプリの英語表示の言葉
// 組み方はカードの文の言葉（Last Call・Trigger）か、カードゲームでふつうに使う短い言葉。アプリの言葉をつなぐと Dog Death Synergy のように読みにくい
const THEME_EN = { 横展開: 'Swarm', 破壊時連携: 'Last Call', 登場時連携: 'Triggers', マジック連携: 'Magic', 大型展開: 'Giants', 回復連携: 'Healing', 種族連携: 'Tribe',
    速攻連携: 'Rush', スキル連携: 'Skills', 除去コントロール: 'Control', 守り: 'Defense', 墓地連携: 'Graveyard', バランス: 'Mix' };
const TRIBE_EN = { 混成: 'Mixed', トップス: 'Tops', 靴: 'Shoe', ズボン: 'Trouser', コスメ: 'Cosmetics', 菓子: 'Sweets', 焼き菓子: 'Baked Sweets', チョコレート菓子: 'Chocolate' }; // 名前の先頭に置くと別の意味に読める言葉だけ
// 決まったカードが無いと働かないリーダースキルと、デッキに要る枚数
const POWER_NEEDS = { cpu2: { tribe: '果物', n: 4 }, cpu4: { type: 'ACTION', n: 5 }, cpu10: { tribe: '動物', type: 'UNIT', n: 5 }, cpu12: { tribe: '魚', type: 'UNIT', n: 4 }, cpu23: { type: 'ACTION', n: 5 }, cpu34: { type: 'UNIT', maxCost: 2, n: 3 } };
const SLOW_POWERS = ['cpu33', 'cpu40']; // 最大マナを増やすスキル。軽いカードを並べるデッキには付けない（「自動で編成」と同じ）
// 相手（コンピューター）も、自分のデッキのリーダースキルを使うか（own か none）。ごちゃまぜの客の勝率は、own（1,000戦）が AUTO 52%・はじめての人に似せた動き 36%、none（800戦）が 61%・43%
const FOE_POWER = 'own';
const nameWords = () => ({ tribes: json('assets/assets/l10n/battle_text_en.json').tribes, names: TRIBE_EN, themes: THEME_EN }); // deal.js の english が読む。tribes はカードの詳細にも出す

// deal.json の中身。リーダースキルの言葉は、対戦の画面に出るものと同じ（日本語は index.html、英語は battle_language.js の表）
function dealData(POWERS) {
    const page = read('card_battle/index.html'), layer = read('battle_language.js'), cut = (s, from, to) => { const a = s.indexOf(from), b = s.indexOf(to, a); if (a < 0 || b < 0) throw Error('app/ の作りが変わった ' + from); return s.slice(a + from.length, b); };
    const words = new Map(vm.runInNewContext(`[${cut(layer, 'const WORDS = [', '\n  ];')}]`).map((r) => [r[0], r[1]])), basic = vm.runInNewContext(`(${cut(page, 'const LEADER_POWER_TEXT=', ';')})`);
    const en = (ja) => { if (!words.get(ja)) throw Error('英語が無い ' + ja); return words.get(ja); };
    // はじめから使えるものと、ストーリーで手に入るもの、62種類すべて
    const powers = Object.values(POWERS).filter((p) => p.selectable && !p.hidden).map((p) => {
        const text = p.description || basic[p.id].split('：')[1];
        return { id: p.id, cost: p.cost, ja: { name: p.name, text }, en: { name: en(p.name), text: en(text) }, ...(POWER_NEEDS[p.id] && { need: POWER_NEEDS[p.id] }), ...(SLOW_POWERS.includes(p.id) && { slow: true }) };
    });
    const data = { foePower: FOE_POWER, stops: [...STOPS.keys()], ...nameWords(), powers };
    // 版は、同じ seed から同じ対戦になるかどうかを決めるもの全部から作る（ルール、カード、「自動で編成」、deal.js、この中身）
    const version = createHash('sha256').update([json('SOURCE.json').rulesVersion, ...['card_battle/catalog.json', 'card_battle/dg3-card-designs.json'].map(read), planner(), fs.readFileSync(path.join(DIR, 'deal.js'), 'utf8'), JSON.stringify(data)].join('\n')).digest('hex').slice(0, 8);
    return { version, ...data };
}
function writeDeal(POWERS) {
    const { powers, ...rest } = dealData(POWERS), line = (o) => JSON.stringify(o).slice(1, -1);
    fs.writeFileSync(DEAL, `{${line(rest)},"powers":[\n${powers.map((p) => JSON.stringify(p)).join(',\n')}\n]}\n`);
    console.log(`play/dot-battle/deal.json に、リーダースキル ${powers.length}種類（${(fs.statSync(DEAL).size / 1024).toFixed(0)}KB、版 ${rest.version}）`);
}

/* ---------- デッキを作る ---------- */
// アプリの全カードと、リーダースキルの表と、「自動で編成」
function appParts(make) {
    const { engine, inside } = make(1), context = vm.createContext({});
    vm.runInContext(planner(), context);
    return { catalog: [...engine.cards.values()], POWERS: inside.POWERS, draft: context.__battleDeckDraft };
}
// ページと同じ配り手。data は deal.json
function dealer(make, data = JSON.parse(fs.readFileSync(DEAL, 'utf8'))) {
    const { catalog, draft } = appParts(make);
    return DotDeal.create({ propose: draft.propose, cards: catalog, data });
}
const STYLES = ['fast', 'balanced', 'heavy'];
// 2段目で1つのデッキに固定する枚数と、そのうちの種類ごとの上限。残りの7枚ほどは「自動で編成」が、足りない重さと役割を見て選ぶ
const LOCK = 13, LOCK_MAX = { UNIT: 13, ACTION: 5, PERMANENT: 3, WEAPON: 1 };
const CURVE = { fast: [3, 6, 5, 4, 2, 0], balanced: [2, 4, 5, 5, 3, 1], heavy: [1, 4, 4, 5, 3, 3] }; // 「自動で編成」の重さの目安（1以下・2・3・4・5と6・7以上）
const CURVE_MEAN = CURVE.fast.map((n, i) => (n + CURVE.balanced[i] + CURVE.heavy[i]) / 3);
const kindOf = (c) => (['AMULET', 'STADIUM'].includes(c.type) ? 'PERMANENT' : c.type);

function drafter(make, seed, skip) {
    const { catalog, POWERS, draft: { propose, features, matches } } = appParts(make), pool = catalog.filter((c) => !skip.has(c.id)), words = nameWords();
    // はじめから使えるリーダースキル（ストーリーを進めて増えるものは入れない）
    const powers = Object.values(POWERS).filter((p) => p.selectable && !p.hidden && !p.storyStage);
    propose(pool, [], 'balanced', '', { seed, powers, catalog }); // カードの文から仲間を読むための種族の言葉は propose が全カードから覚える。features を使う前に1回組んでおく
    // 種族ごとのデッキの数は、カードの多い種族ほど多く（枚数の平方根）。12枚に満たない種族は主役にしない
    const size = new Map(), random = randomFrom(seed), used = new Map(), names = new Map(), themes = new Map(), troubles = new Map();
    for (const c of pool) for (const t of c.tribes) size.set(t, (size.get(t) || 0) + 1);
    const tribeList = [...size].filter(([, n]) => n >= 12), slots = [];
    let serial = 0, made = 0;
    const fill = () => {
        const next = tribeList.flatMap(([t, n]) => Array(Math.max(1, Math.round(Math.sqrt(n) / 3))).fill(t));
        for (let i = next.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [next[i], next[j]] = [next[j], next[i]]; }
        slots.push(...next);
    };
    const add = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by), failed = (c) => troubles.get(c.id)?.length || 0;
    const fits = (c, tribe) => c.tribes.includes(tribe) && !troubles.get(c.id)?.some((t) => t.tribe === tribe); // その種族のデッキでだめだったカードは、次は別の種族のデッキに混ぜる
    // まだどのデッキにも入っていないカード。固定する枚数を1枚まで減らしてもだめだったカードは、もう試さない
    const unused = () => pool.filter((c) => !used.get(c.id)), rest = () => unused().filter((c) => LOCK >> failed(c));
    // r の仲間になるカード（出すトークンが仲間になるものも）。まだ使っていないカードと、主役の種族のカードを先に
    const friends = (r, tribe) => pool.filter((c) => !features(c).requirements.length && (matches(c, r) || features(c).tokens.some((t) => matches(t, r))))
        .map((c) => [c, (used.get(c.id) ? 0 : 1) + (c.tribes.includes(tribe) ? 1 : 0) + random()]).sort((a, b) => b[1] - a[1]).map(([c]) => c);
    // 2段目で固定するカードを選ぶ。残りの多い種族を主役にして、種類と重さは、残りをこれから作るデッキの数で割った分ずつ（場に残るアミュレットなどを1つのデッキに集めない）
    function lock(style, tries) {
        const left = rest(), kinds = new Map(), costs = new Map(), tribes = new Map(), kept = [], curve = [...CURVE[style]];
        for (const c of left) { add(kinds, kindOf(c)); add(costs, costOf(c)); c.tribes.forEach((t) => { if (fits(c, t)) add(tribes, t); }); }
        const coming = Math.max(1, left.length / LOCK, (kinds.get('PERMANENT') || 0) / 2.5), room = new Map([...kinds].map(([k, n]) => [k, Math.min(LOCK_MAX[k], Math.floor(n / coming + random()))]));
        // 組み直すたびに、残りの少ない種族も選ばれやすくする（同じ名前が続かないように）
        const [tribe] = tribeList.map(([t]) => [t, ((tribes.get(t) || 0) + .1) * (1 - random() * Math.min(1, .4 + tries * .1))]).sort((a, b) => b[1] - a[1])[0];
        const need = (c) => Math.min(2, costs.get(costOf(c)) / coming / CURVE_MEAN[costOf(c)]), put = (c) => { kept.push(c); curve[costOf(c)]--; add(room, kindOf(c), -1); };
        const second = (c) => c.type === 'STADIUM' && kept.some((k) => k.type === 'STADIUM'), full = (c) => kept.filter((k) => kindOf(k) === kindOf(c)).length >= LOCK_MAX[kindOf(c)];
        // 主役の種族のカードと、残りの多い重さのカードを先に
        const list = left.map((c) => [c, (fits(c, tribe) ? 1 : 0) + need(c) + random() * .5]).sort((a, b) => b[1] - a[1]).map(([c]) => c);
        let most = LOCK;
        for (const c of list) {
            const limit = Math.min(most, LOCK >> failed(c)); // 作り直しになったカードは、一緒に固定する枚数を半分ずつ減らす
            if (kept.length >= limit || kept.includes(c) || !room.get(kindOf(c)) || curve[costOf(c)] < 1 || second(c)) continue;
            put(c); most = limit;
            // 仲間のいるカードは、仲間も固定する。場所と武器は1枚、ほかは4枚まで。種類ごとの上限と固定する枚数は、仲間も入れて守る
            for (const r of features(c).requirements) {
                let more = ['STADIUM', 'WEAPON'].includes(r.type) ? 1 : 4;
                for (const f of friends(r, tribe)) {
                    if (!more || kept.length >= most) break;
                    if (!kept.includes(f) && curve[costOf(f)] > 0 && !full(f) && !second(f)) { put(f); more--; }
                }
            }
        }
        if (!kept.length && list.length) kept.push(list[0]);
        return { tribe, kept: kept.map((c) => c.id) };
    }
    // 最後の手段。固定する枚数を1枚まで減らしてもだめだったカードは、1つのデッキに1枚だけ、能力の仲間が足りないままでも入れる。デッキが決まらなければ、あと3回まで
    const last = () => unused().filter((c) => !(LOCK >> failed(c)) && LOCK >> (failed(c) - 3));
    function lone(tries) {
        const c = last()[0], all = tribeList.map(([t]) => t), own = all.filter((t) => c.tribes.includes(t)), list = own.length && tries < 5 ? own : all;
        return { tribe: list[Math.floor(random() * list.length)], kept: [c.id], allow: c.id };
    }
    const free = () => { if (!slots.length) fill(); return { tribe: slots.shift(), kept: [] }; };
    const remaining = (style, tries) => (rest().length ? lock(style, tries) : last().length ? lone(tries) : free()); // 2段目
    return {
        pool, powers, unused, rest, last, troubles,
        // choose は主役の種族と固定するカードの決め方。same は同じ名前のデッキの数、share は同じ組み方のデッキの割合の目安で、patience 回までは組み直して守る
        next({ share, same = 3, patience = 6, choose = free }) {
            for (let tries = 0; ; tries++) {
                const n = serial++, style = STYLES[n % 3], { tribe, kept, allow } = choose(style, tries);
                // 前のデッキで使ったカードほど、材料に入りにくくする（配るデッキ全体で、いろいろなカードに出会えるように）
                const cards = pool.filter((c) => { const u = used.get(c.id) || 0; return !u || kept.includes(c.id) || random() < [0, .5, .25, .1][Math.min(u, 3)]; });
                const p = propose(cards, kept, style, tribe, { seed: seed + n * 7, powers, catalog }), en = DotDeal.english(p.name, words);
                // 組み方の偏りと同じ名前の重なりを抑える
                if (p.warnings.length) kept.filter((id) => id !== allow && p.diagnostics.unsupported.some((r) => r.id === id)).forEach((id) => this.trouble(id, '仲間になるカードが足りない', tribe));
                const lonely = p.warnings.length === 1 && p.diagnostics.unsupported.length > 0 && p.diagnostics.unsupported.every((r) => r.id === allow);
                if (p.ids.length !== 20 || new Set(p.ids).size !== 20 || (p.warnings.length && !lonely) || !p.ids.includes(p.coverId)) continue;
                if (tries < patience && ((names.get(p.name) || 0) >= same || (themes.get(p.title) || 0) >= Math.max(3, made * share))) continue;
                const deck = { ids: [...p.ids], powerId: p.powerId, cover: p.coverId, ja: p.name, en, style, tribe, ...(lonely && { lonely: allow }) };
                this.count(deck, 1);
                return deck;
            }
        },
        remaining,
        count(deck, by) { made += by; deck.ids.forEach((id) => add(used, id, by)); add(names, deck.ja, by); add(themes, themeOf(deck), by); },
        trouble(id, why, tribe) { troubles.set(id, [...(troubles.get(id) || []), { why, tribe }]); },
        // だめだったデッキをやめる。ほかのデッキに入っていないカードは、もう一度 rest に戻る
        drop(deck, why) { this.count(deck, -1); deck.ids.forEach((id) => { if (!used.get(id)) this.trouble(id, why, deck.tribe); }); },
    };
}
const themeOf = (deck) => deck.ja.split('・')[1];

/* ---------- 試す ---------- */
function pool(jobs) {
    const idle = [], waiting = [], all = Array.from({ length: jobs }, () => fork(fileURLToPath(import.meta.url), ['--worker']));
    const next = (w) => { const job = waiting.shift(); if (!job) { idle.push(w); return; } w.once('message', (r) => { job.done(r); next(w); }); w.send(job.games); };
    all.forEach((w) => { w.on('exit', (code, signal) => { if (code || signal) { console.error('試合を流す処理が止まった'); process.exit(1); } }); next(w); });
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

// デッキを試す。each[i] はデッキ i の成績（visitor 客として、cpu 相手として）。どちらの役でも6試合ずつ
function tester(decks, workers, seed) {
    const each = [], dropped = [], stopped = [], empty = () => ({ visitor: [], cpu: [] });
    decks.forEach(() => each.push(empty()));
    let random;
    const other = (i) => { let j; do j = Math.floor(random() * decks.length); while (j === i); return j; };
    const game = (a, b, simple = false) => ({ i: a, j: b, a: decks[a], b: decks[b], seed: Math.floor(random() * 4294967295) || 1, simple });
    const bothRoles = (list) => list.flatMap((i) => Array.from({ length: GAMES }, () => [game(i, other(i)), game(other(i), i)]).flat());
    const record = (games, results, only) => games.forEach((g, n) => {
        if (only.has(g.i)) each[g.i].visitor.push(results[n]);
        if (only.has(g.j)) each[g.j].cpu.push(results[n].error ? results[n] : { ...results[n], win: !results[n].win });
    });
    let strict;
    const failed = (i) => decks[i].ids.some((id) => STOPS.has(id)) || [...each[i].visitor, ...each[i].cpu].some((r) => r.error || (strict && r.refused)), extreme = (r) => r.length > 0 && (r.every((x) => x.win) || r.every((x) => !x.win));
    return {
        each, dropped, stopped,
        // start 番から後ろのデッキを試し、だめなデッキは redraw で作り直す。見直しても決まらなかったデッキの番号を返す
        // careful は、対戦は続いても AUTO が止まることのあるデッキも作り直す（カードに余裕のある1段目だけ。2段目はそういうカードも入れる）
        async run(start, careful, redraw) {
            strict = careful; random = randomFrom(seed + 1 + start);
            for (let i = start; i < decks.length; i++) each[i] = empty();
            const count = decks.length, mine = decks.map((d, i) => i).slice(start);
            // 1段目は全部のデッキを輪に並べて当てる。2段目は前からあるデッキも相手にする
            let games = start ? bothRoles(mine) : Array.from({ length: GAMES }, () => { const shift = 1 + Math.floor(random() * (count - 1)); return decks.map((d, i) => game(i, (i + shift) % count)); }).flat();
            const first = await workers.run(games, `${count - start} デッキの試合`);
            record(games, first, new Set(mine)); stopped.push(...first.filter((r) => r.error || (strict && r.refused)));
            for (let pass = 1; pass <= 12; pass++) {
                // 止まったデッキは作り直す。どちらかの役で全勝・全敗のデッキは、6試合ずつ足してから決める（まぐれと区別する）
                const doubt = mine.filter((i) => failed(i) || extreme(each[i].visitor) || extreme(each[i].cpu));
                if (!doubt.length) break;
                const redo = doubt.filter((i) => failed(i) || each[i].visitor.length >= GAMES * 3);
                for (const i of redo) {
                    const errors = [...new Set([...each[i].visitor, ...each[i].cpu].map((r) => r.error).filter(Boolean))], result = { name: decks[i].ja, visitor: rate(each[i].visitor), cpu: rate(each[i].cpu), errors };
                    dropped.push(result);
                    decks[i] = redraw(decks[i], errors[0] || `客の勝率 ${result.visitor}、相手としての勝率 ${result.cpu}`); each[i] = empty();
                }
                games = bothRoles(doubt);
                console.log(`  ${pass}回目の見直し  全勝か全敗 ${doubt.length - redo.length} デッキは試合を足す、${redo.length} デッキは作り直す`);
                record(games, await workers.run(games, '見直しの試合'), new Set(doubt));
            }
            return mine.filter((i) => { const e = each[i]; return failed(i) || [e.visitor, e.cpu].some((r) => r.length < GAMES || extreme(r)); });
        },
        simple(list) { random = randomFrom(seed); return workers.run([0, 1].flatMap(() => list.map((i) => game(i, other(i), true))), 'はじめての人に似せた試合'); },
    };
}

// その場で配るデッキを、体験版と同じ配り方で組んで戦わせる。強さをそろえるためではなく、止まる対戦と、終わらない対戦を見つけるため
async function tryDeals() {
    const count = num('--try', 200), text = (name, fallback) => (args.find((a) => a.startsWith(name + '=')) || '').split('=')[1] || fallback, data = JSON.parse(fs.readFileSync(DEAL, 'utf8'));
    const kinds = text('--kind', 'rt').split(''), own = text('--foe', data.foePower) === 'own', deal = dealer(engineFactory(), data), random = randomFrom(num('--seed', 1)), report = [];
    const workers = pool(num('--jobs', 2));
    for (const kind of kinds) {
        const games = Array.from({ length: count }, (_, i) => {
            const seed = Math.floor(random() * 4294967296), { me, foe, seed: battle } = deal.match(seed, kind);
            return { a: me, b: foe, seed: battle, simple: i % 2 === 1, foe: own ? foe.powerId : 'none', link: `?m=${data.version}.${kind}.${seed.toString(36)}` };
        });
        const results = await workers.run(games, `${kind} の試合`);
        for (const simple of [false, true]) {
            const list = games.map((g, i) => ({ ...g, ...results[i] })).filter((g) => g.simple === simple), done = list.filter((g) => !g.error);
            const row = { 組み方: kind, 相手のスキル: own ? 'own' : 'none', 動き: simple ? 'はじめての人' : 'AUTO', 数: list.length, 客の勝率: rate(done), ラウンド: spread(done.map((g) => g.round)), AUTOが止まった: list.filter((g) => g.refused).length, 止まった: list.filter((g) => g.error).map((g) => `${g.link} ${g.error}（${g.round}ラウンド）`) };
            console.log(JSON.stringify(row)); report.push({ ...row, 一覧: list.map((g) => ({ link: g.link, me: g.a.code, foe: g.b.code, win: g.win, round: g.round, error: g.error, refused: g.refused })) });
        }
    }
    workers.close();
    const file = text('--report');
    if (file) fs.writeFileSync(file, JSON.stringify(report, null, 1));
}

// 1段目。8,192枚から自由に組む。同じ組み方がデッキの9%を超えそうなら組み直し、出やすい守りや除去ばかりにせず、めったに出ない破壊時連携やスキル連携も混ぜる
async function buildFirst(decks, test, make, seed) {
    const count = num('--decks', 500), draft = drafter(make, seed, STOPS), limits = { share: .09, patience: 30 }, from = Date.now();
    console.log(`カード ${draft.pool.length}枚から ${count} デッキを組む（使うリーダースキル ${draft.powers.map((p) => p.name).join('・')}）`);
    for (let i = 0; i < count; i++) { decks.push(draft.next(limits)); if ((i + 1) % 100 === 0) console.log(`  ${i + 1}/${count}  ${Math.round((Date.now() - from) / 1000)}秒`); }
    const left = await test.run(0, true, (deck, why) => { draft.drop(deck, why); return draft.next(limits); });
    if (left.length) throw Error(`見直しても決まらないデッキが ${left.length} 個残った`);
}

// 2段目。どのデッキにも入っていないカードを固定して組み、後ろに足す。どうしても入らなかったカードと、最後の手段で入れたカードを、わけと一緒に返す
async function buildRest(decks, test, make, seed) {
    const draft = drafter(make, seed + 2, STOPS), base = decks.length;
    decks.forEach((d) => draft.count(d, 1));
    const next = () => draft.next({ share: .15, same: 5, patience: 30, choose: draft.remaining });
    for (let round = 1; round <= 6 && draft.rest().length + draft.last().length; round++) {
        const start = decks.length;
        console.log(`どのデッキにも入っていないカード ${draft.unused().length}枚を、デッキに入れる（${round}回目）`);
        while (draft.rest().length + draft.last().length) { decks.push(next()); if ((decks.length - start) % 50 === 0) console.log(`  ${decks.length - start} デッキ  残り ${draft.rest().length}枚`); }
        console.log(`  ${decks.length - start} デッキを足した（全部で ${decks.length}）`);
        const left = await test.run(start, false, (deck, why) => { draft.drop(deck, why); return next(); });
        for (const i of left.reverse()) { draft.drop(decks[i], '見直しても勝率が決まらない'); decks.splice(i, 1); test.each.splice(i, 1); }
    }
    const list = (cards) => cards.map((c) => ({ id: c.id, name: c.name, why: draft.troubles.get(c.id) || [] }));
    return { added: decks.length - base, unplaced: list(draft.unused()), lonely: list(draft.pool.filter((c) => decks.some((d) => d.lonely === c.id))) };
}

async function build() {
    const seed = num('--seed', 20261223), make = engineFactory(), extend = args.includes('--extend'), from = Date.now();
    if (extend && current().stale) throw Error('decks.json の版が app/ と合わない。前からあるデッキも試し直すので、--extend を付けずに作り直す');
    const source = json('SOURCE.json'), decks = extend ? current().decks.filter((d) => !d.ids.some((id) => STOPS.has(id))) : [], known = decks.length, workers = pool(num('--jobs', 2)), test = tester(decks, workers, seed);
    if (!extend) await buildFirst(decks, test, make, seed);
    const { added, unplaced, lonely } = await buildRest(decks, test, make, seed);

    // ここからは今回作ったデッキの成績
    const made = decks.map((d, i) => i).slice(known), each = made.map((i) => test.each[i]), simple = await test.simple(made);
    workers.close();
    write(decks, source);

    const visitor = each.flatMap((e) => e.visitor), tally = (of, list = decks) => Object.fromEntries([...list.reduce((m, d) => m.set(of(d), (m.get(of(d)) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]));
    const used = tally((id) => id, decks.flatMap((d) => d.ids)), names = tally((d) => d.ja), wins = (role) => spread(each.map((e) => rate(e[role])));
    const result = {
        デッキ: decks.length, 今回作ったデッキ: made.length, 後ろに足したデッキ: added, 作り直した数: test.dropped.length, 作り直したデッキ: test.dropped, 使ったカードの種類: Object.keys(used).length, 入れないカード: [...STOPS.values()], 入らなかったカード: unplaced,
        仲間が足りないまま入れたカード: lonely, 同じカードの最多: Math.max(...Object.values(used)),
        名前の種類: Object.keys(names).length, 同じ名前の最多: Math.max(...Object.values(names)), 速さ: tally((d) => d.style, made.map((i) => decks[i])), 組み方: tally(themeOf), リーダースキル: tally((d) => d.powerId),
        客がAUTOの試合: { 数: visitor.length, 勝率: rate(visitor), ラウンド: spread(visitor.map((r) => r.round)), デッキごとの勝率: wins('visitor'), 相手役のデッキごとの勝率: wins('cpu') },
        速さごとの客の勝率: Object.fromEntries(STYLES.map((s) => [s, rate(each.filter((e, n) => decks[made[n]].style === s).flatMap((e) => e.visitor))])),
        はじめての人に似せた試合: { 数: simple.length, 止まった数: simple.filter((r) => r.error).length, 止まったわけ: simple.flatMap((r, n) => (r.error ? [`${decks[made[n % made.length]].ja} ${r.error}`] : [])), 勝率: rate(simple.filter((r) => !r.error)), ラウンド: spread(simple.filter((r) => !r.error).map((r) => r.round)) },
        AUTOが止まった試合: visitor.filter((r) => r.refused).length, 初回で止まった試合: test.stopped.length, かかった秒数: Math.round((Date.now() - from) / 1000),
    };
    console.log(JSON.stringify(result, null, 1));
    const file = args.find((a) => a.startsWith('--report='));
    if (file) fs.writeFileSync(file.slice(9), JSON.stringify({ ...result, 一覧: made.map((i, n) => ({ ...decks[i], visitor: rate(each[n].visitor), cpu: rate(each[n].cpu), games: each[n].visitor.length + each[n].cpu.length })) }, null, 1));
}
// デッキコードを読む（アプリの __battleDeckCode.decode と同じ形。作る方は deal.js の encode）
function decode(code) {
    const [, powerId, body] = code.split('.'), ids = [];
    let id = 0, d = 0, scale = 1;
    for (const b of Buffer.from(body || '', 'base64url')) { d += b % 128 * scale; scale *= 128; if (b < 128) { ids.push(id += d); d = 0; scale = 1; } }
    return { ids, powerId };
}
// 今の decks.json。stale は、作ったときの app/ と今の app/ が違うとき
function current() {
    const { version, decks } = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return { version, list: decks, stale: version !== versionOf(json('SOURCE.json').rulesVersion, decks), decks: decks.map((d) => ({ ...decode(d.c), cover: d.k, ja: d.ja, en: d.en })) };
}
function write(decks, source) {
    const list = decks.map((d) => ({ c: DotDeal.encode(d.ids, d.powerId), k: d.cover, ja: d.ja, en: d.en }));
    fs.writeFileSync(FILE, `{"version":"${versionOf(source.rulesVersion, list)}","decks":[\n${list.map((d) => JSON.stringify(d)).join(',\n')}\n]}\n`);
    console.log(`play/dot-battle/decks.json に ${list.length} デッキ（${(fs.statSync(FILE).size / 1024).toFixed(0)}KB）`);
}
// 名前の決め方だけを変えたとき。カードは変えないので、試合はやり直さない（版は変わるので、対戦サーバーにも同じ decks.json を渡し直す）
function rename() {
    write(current().decks.map((d) => ({ ...d, en: DotDeal.english(d.ja, nameWords()) })), json('SOURCE.json'));
}

function check() {
    const make = engineFactory(), data = dealData(make(1).inside.POWERS), have = fs.existsSync(DEAL) ? JSON.stringify(JSON.parse(fs.readFileSync(DEAL, 'utf8'))) : '';
    if (JSON.stringify(data) !== have) { console.error('play/dot-battle/deal.json が今の app/ や deal.js と合わない。node tools/build-dot-battle-decks.mjs --deal で作り直す'); process.exit(1); }
    const bad = [], { version, list, stale } = current(), cards = new Set(json('card_battle/catalog.json').items.map((c) => c.id)), dealt = new Set();
    if (stale) bad.push('版が app/ と合わない。カードの働きが変わったら node tools/build-dot-battle-decks.mjs で作り直して試す。対戦が止まる不具合を直しただけなら --names で版だけを付け直す');
    list.forEach((d, i) => {
        const { ids, powerId } = decode(d.c);
        ids.forEach((id) => dealt.add(id));
        if (ids.length !== 20 || new Set(ids).size !== 20 || ids.some((id) => !cards.has(id)) || DotDeal.encode(ids, powerId) !== d.c) bad.push(`${i} 番のデッキが20種類のカードになっていない`);
        else if (!ids.includes(d.k)) bad.push(`${i} 番の表紙のカードがデッキに入っていない`);
        if (!d.ja || !d.en || /[ぁ-んァ-ヶ一-龥]/.test(d.en)) bad.push(`${i} 番の名前がおかしい`);
    });
    const deal = dealer(make, data);
    for (const kind of ['r', 't']) for (let seed = 1; seed <= 20; seed++) {
        const d = deal.make(seed, kind);
        if (new Set(d.ids).size !== 20 || d.ids.some((id) => !cards.has(id) || STOPS.has(id)) || !d.ids.includes(d.cover) || !d.ja || /[ぁ-んァ-ヶ一-龥]/.test(d.en) || decode(d.code).ids.length !== 20) bad.push(`その場で組んだデッキがおかしい ${kind} ${seed}`);
    }
    const never = [...cards].filter((id) => !dealt.has(id) && !STOPS.has(id)), stops = [...STOPS].filter(([id]) => dealt.has(id));
    if (stops.length) bad.push(`対戦が止まるカードがデッキに入っている ${stops.map(([, name]) => name).join(' ')}`);
    if (never.length) bad.push(`どのデッキにも入っていないカードが ${never.length}枚ある（--extend で足せる） ${never.slice(0, 10).join(' ')}`);
    if (bad.length) { console.error('配るデッキの問題\n  ' + bad.slice(0, 20).join('\n  ')); process.exit(1); }
    console.log(`その場で配るデッキは問題なし（リーダースキル ${data.powers.length}種類、版 ${data.version}）\n作り置きのデッキは問題なし（${list.length} デッキ、カード ${dealt.size}種類、入れないカード ${STOPS.size}枚、版 ${version}）`);
}

if (args[0] === '--worker') {
    const make = engineFactory();
    process.on('message', async (games) => { const out = []; for (const g of games) out.push(await playGame(make, g)); process.send(out); });
    process.on('disconnect', () => process.exit(0));
} else if (args.includes('--check')) check();
else if (args.includes('--names')) rename();
else if (args.includes('--deal')) writeDeal(engineFactory()(1).inside.POWERS);
else if (args.some((a) => a.startsWith('--try='))) await tryDeals();
else await build();
