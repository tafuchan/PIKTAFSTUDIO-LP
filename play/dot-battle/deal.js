/* ドットカードバトル 体験版：1つの数字（seed）から、20枚のデッキをその場で組む
   ゲーム（game.js）と tools/build-dot-battle-decks.mjs の両方が読む。同じ seed なら、どこで組んでも同じデッキになる
   組み方は2つ。r「ごちゃまぜ」は全部のカードからくじで引く。t「種族でまとめる」はアプリの「自動で編成」（battle_deck_ui.js の propose）に組んでもらう
   data は deal.json（リーダースキル、英語の言葉、入れないカード）。cards はアプリの全カード */
(function (root, d) { if (typeof module !== 'undefined' && module.exports) module.exports = d; else root.DotDeal = d; })(this, (function () {
    'use strict';
    var STYLES = ['fast', 'balanced', 'heavy'], RARE = { UR: 3, SR: 2, R: 1, N: 0 };
    function costOf(c) { return c.cost <= 1 ? 0 : c.cost <= 4 ? c.cost - 1 : c.cost <= 6 ? 4 : 5; }   // 重さの組（1以下・2・3・4・5と6・7以上）。「自動で編成」と同じ分け方
    function shuffle(list, random) { for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(random() * (i + 1)), x = list[i]; list[i] = list[j]; list[j] = x; } return list; }
    // 0以上1未満の乱数を順に出す。mix は、1つの seed から別の seed を作る
    function randomFrom(a) { return function () { a = a + 0x6D2B79F5 >>> 0; var t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function mix(seed, n) { return Math.floor(randomFrom((seed ^ Math.imul(n, 0x9E3779B1)) >>> 0)() * 4294967296) >>> 0; }

    // デッキコード（DG1.<リーダースキル>.<カードの番号を小さい順に、差で詰めたもの>）。アプリの __battleDeckCode.encode と同じ形
    function encode(ids, powerId) {
        var prev = 0, bytes = '';
        ids.slice().sort(function (a, b) { return a - b; }).forEach(function (id) {
            var d = id - prev;
            for (prev = id; d >= 128; d = Math.floor(d / 128)) bytes += String.fromCharCode(d % 128 + 128);
            bytes += String.fromCharCode(d);
        });
        return 'DG1.' + (powerId || 'none') + '.' + btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    // デッキ名「種族・組み方」の英語
    function english(ja, words) {
        var part = ja.split('・'), t = words.names[part[0]] || words.tribes[part[0]], w = words.themes[part[1]];
        if (!t || !w) throw Error('英語の名前が決まらない ' + ja);
        return t + ' ' + w;
    }

    function create(from) {
        var data = from.data, stops = new Set(data.stops), all = from.cards.slice().sort(function (a, b) { return a.id - b.id; });
        var pool = all.filter(function (c) { return !stops.has(c.id); }), byTribe = new Map(), byCost = [[], [], [], [], [], []], byId = new Map();
        pool.forEach(function (c) {
            byId.set(c.id, c); byCost[costOf(c)].push(c);
            c.tribes.forEach(function (t) { if (!byTribe.has(t)) byTribe.set(t, []); byTribe.get(t).push(c); });
        });
        // 主役の種族のくじ。カードの多い種族ほど、少し当たりやすい（枚数の平方根）。12枚に満たない種族は主役にしない
        var tribes = Array.from(byTribe.keys()).filter(function (t) { return byTribe.get(t).length >= 12; }).sort(), sum = 0;
        var lots = tribes.map(function (t) { return sum += Math.sqrt(byTribe.get(t).length); });
        // そのスキルが働くのに要るカード（動物、マジックなど）か
        function helps(need, c) { return (!need.tribe || c.tribes.indexOf(need.tribe) >= 0) && (!need.type || c.type === need.type) && (!need.maxCost || c.cost <= need.maxCost); }

        // ごちゃまぜ。全部のカードから1枚ずつ、くじで引く。守るのは重さの割合と、種類ごとの上限だけ。強さや、カードどうしの相性は見ない
        function mixed(seed, power) {
            var random = randomFrom(mix(seed, 2)), room = { UNIT: 20, ACTION: 8, AMULET: 3, STADIUM: 1, WEAPON: 1 }, other = 8, need = power.need, deck = [];
            function count(c, by) { room[c.type] -= by; if (c.type !== 'UNIT') other -= by; }
            // 重さ g のカードを1枚引く。test に合うカードが無ければ何も返さない
            function draw(g, test) {
                var list = byCost[g].filter(function (c) { return room[c.type] > 0 && (other > 0 || c.type === 'UNIT') && deck.indexOf(c) < 0 && (!test || test(c)); });
                return list[Math.floor(random() * list.length)];
            }
            // 重さごとの枚数は、全カードの割合のとおり（どのカードも同じくらい出る）。デッキごとに、軽めか重めへ少しだけ寄せる
            var tilt = (random() - .5) * .4, share = byCost.map(function (l, g) { return l.length * (1 + tilt * (g - 2.4)); }), total = share.reduce(function (a, b) { return a + b; }), at = random(), costs = [], upto = 0;
            share.forEach(function (n, g) { for (upto += n / total * 20; at + costs.length < upto && costs.length < 20;) costs.push(g); });
            while (costs.length < 20) costs.push(5);
            shuffle(costs, random).forEach(function (g) { var c = draw(g); deck.push(c); count(c, 1); });
            // リーダースキルに要るカード（魚など）が足りなければ、足りるまで、同じ重さのそのカードに引き直す
            for (var i = 0; need && i < 20 && deck.filter(function (c) { return helps(need, c); }).length < need.n; i++) {
                if (helps(need, deck[i])) continue;
                count(deck[i], -1); deck[i] = draw(costOf(deck[i]), function (c) { return helps(need, c); }) || deck[i]; count(deck[i], 1);
            }
            // 名前は、珍しい（同じなら重い）3枚のどれかと、もう1枚から。「マッコウクジラとピザと18枚」。長くなるときは「マッコウクジラと19枚」
            var cover = deck.slice().sort(function (a, b) { return RARE[b.rarity] - RARE[a.rarity] || b.cost - a.cost || a.id - b.id; })[Math.floor(random() * 3)];
            var pal = shuffle(deck.slice(), random).find(function (c) { return c !== cover && c.name !== cover.name && (cover.name + c.name).length <= 16 && (cover.en + c.en).length <= 32; });
            return { ids: deck.sort(function (a, b) { return a.cost - b.cost || a.id - b.id; }).map(function (c) { return c.id; }), cover: cover.id,
                ja: cover.name + (pal ? 'と' + pal.name + 'と18枚' : 'と19枚'), en: cover.en + (pal ? ', ' + pal.en + ' and 18 more' : ' and 19 more') };
        }

        // 種族でまとめる。アプリの「自動で編成」に組んでもらう。渡すのは、くじで選んだ一部のカード（種族は30枚ほど、ほかは20枚に1枚）で、うち5枚は必ず入れてもらう。いつも同じカードばかりにならないように
        function themed(seed, power) {
            var need = power.need;
            for (var n = 0; n < 60; n++) {
                var random = randomFrom(mix(seed, n + 2)), at = random() * sum, tribe = need && need.tribe || tribes[lots.findIndex(function (x) { return at < x; })];
                var style = STYLES[Math.floor(random() * 3)], own = byTribe.get(tribe), kept = [];
                if (style === 'fast' && power.slow) continue;
                var hand = pool.filter(function (c) { return random() < (c.tribes.indexOf(tribe) >= 0 ? Math.max(1 / 20, 30 / own.length) : 1 / 20); });
                for (var i = 0; i < 5; i++) {
                    var list = (i % 2 ? hand : own).filter(function (c) { return kept.indexOf(c) < 0 && (!need || helps(need, c)); });
                    if (list.length) kept.push(list[Math.floor(random() * list.length)]);
                }
                var p = from.propose(hand.concat(kept), kept.map(function (c) { return c.id; }), style, tribe, { seed: Math.floor(random() * 4294967296), powers: [], catalog: all });
                if (p.ids.length !== 20 || p.warnings.length || p.ids.indexOf(p.coverId) < 0) continue;
                if (need && p.ids.filter(function (id) { return helps(need, byId.get(id)); }).length < need.n) continue;
                return { ids: Array.from(p.ids), cover: p.coverId, ja: p.name, en: english(p.name, data) };
            }
            throw Error('デッキが決まらない ' + seed);
        }

        // kind は 'r'（ごちゃまぜ）か 't'（種族でまとめる）。リーダースキルは最初に1つ選び、組み直しても変えない（どのスキルも同じくらい出るように）
        function make(seed, kind) {
            seed >>>= 0;
            var power = data.powers[Math.floor(randomFrom(mix(seed, 1))() * data.powers.length)], deck = (kind === 't' ? themed : mixed)(seed, power);
            deck.seed = seed; deck.kind = kind; deck.powerId = power.id; deck.code = encode(deck.ids, power.id);
            return deck;
        }
        // 1戦ぶん。相手のデッキは、初めて使うときに組む
        function match(seed, kind) {
            var foe = null;
            seed >>>= 0;
            return { me: make(mix(seed, 101), kind), get foe() { return foe || (foe = make(mix(seed, 102), kind)); }, seed: mix(seed, 103) };
        }
        return { make: make, match: match };
    }
    return { create: create, encode: encode, english: english, randomFrom: randomFrom, costOf: costOf };
})());
