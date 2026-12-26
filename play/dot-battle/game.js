/* ドットカードバトル 体験版
   20枚を配る → 対戦（app/ の中のアプリと同じ画面を iframe で動かす）→ 決着の画面。
   カードの絵・名前・ルールはすべて app/ の側が持っていて、ここでは持たない。デッキは deal.js が、始めるたびにその場で組む。
   人との対戦は online.js が受け持つ。#frame の data-server が空なら、いつもコンピューターが相手。 */
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); }, t = PK.t, G = 'dot-battle', DIR = '/play/dot-battle/';
    var LIFE = 20, SLOW_MS = 9000, WAIT_MS = 15000, SERVER = $('frame').getAttribute('data-server') || '', NET = SERVER && window.DotOnline, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var data = null, list = null, dealer = null, frame = null, win = null, loaded = null, me = null, match = null, linked = null, kind = 'r', spare = 0, playing = false, sound = false, watch = 0, hush = 0;

    function show(id) { ['scr-title', 'scr-deal', 'scr-over'].forEach(function (s) { $(s).hidden = s !== id; }); }
    function fail() { $('deal-status').textContent = t('loadError'); $('btn-go').textContent = t('reload'); $('btn-go').onclick = function () { location.reload(); }; $('btn-go').disabled = false; $('btn-redraw').hidden = $('power').hidden = true; show('scr-deal'); $('btn-go').focus({ preventScroll: true }); PK.track('trial_error', { game: G }); }

    // --- デッキを組む材料と、友だちから届いた対戦（?m=版.組み方.数字） ---
    function get(file) { return fetch(DIR + file, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
    var rules = get('deal.json').then(function (d) {
        data = d;
        var m = /^([\w-]+)\.([rt])\.([0-9a-z]+)$/.exec(new URLSearchParams(location.search).get('m') || '');
        if (!m) return;
        document.querySelectorAll('.topbar .lang, .lang-tip a').forEach(function (a) { a.search = 'm=' + m[0]; });   // 言語を替えても、同じ対戦のまま
        if (m[1] === d.version) { linked = { kind: m[2], seed: parseInt(m[3], 36) >>> 0 }; $('btn-start').textContent = t('startSame'); $('same').textContent = t('sameNote'); $('kinds').hidden = true; choose(linked.kind); }
        else $('same').textContent = t('sameOld');
        $('same').hidden = false;
        PK.track('shared_landing', { game: G, result: linked ? 'same' : 'old' });
    });
    rules.catch(function () { });
    // 人との対戦では、サーバーが番号で配るデッキの一覧（decks.json）を使う。サーバーがないときは読まない
    var lists = NET && get('decks.json').then(function (d) { list = d; });
    if (lists) lists.catch(function () { });
    function listed(i) { var d = list.decks[i], c = win.__battleDeckCode.decode(d.c); return { ids: c.ids, powerId: c.powerId, cover: d.k, ja: d.ja, en: d.en, code: d.c }; }
    function rnd() { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; }

    // --- app/ とのやりとり ---
    function post(o) { win.postMessage(JSON.stringify(o), location.origin); }
    // アプリの画面に渡すデッキ。カードの説明は全部のカードで読めるので、持っているカードはデッキの20枚だけでよい
    function hand(deck) {
        post({ type: 'collection', language: PK.lang, owned: deck.ids, deck: deck.ids, library: { selected: 0, slots: [{ name: deck.name, ids: deck.ids, coverId: deck.cover, powerId: deck.powerId }] }, offline: true, roomAvailable: false,
            tutorialCleared: true, tutorialCoachSeen: true, homeHintsSeen: ['support', 'proposal', 'deck', 'story'], profile: { name: t('you') }, reduceMotion: still });
    }
    // 音は、配り始めてから決着のあとの音が鳴り終わるまで。タブを離れている間は止める
    function setSound(on, wait) { clearTimeout(hush); hush = setTimeout(function () { sound = on; if (win) post({ type: 'audioSettings', active: sound && !document.hidden }); }, wait || 0); }
    document.addEventListener('visibilitychange', function () { if (win) post({ type: 'audioSettings', active: sound && !document.hidden }); });
    // 対戦の画面の印（攻撃中など）は CSS に日本語で書かれていて、アプリの翻訳が届かないので、英語のページではここで言いかえる
    var MARKS_EN = [['.app .unit.fx-attacking:after', 'Attack'], ['.app .unit.effect-target:after', 'Target'], ['.app .unit.effect-picked:after', 'Chosen'],
        ['.leader-power-orb.power-pending::after', 'Resolving'], ['.leader-power-orb.power-choosing::after', 'Choosing']];
    function load() {
        if (loaded) return loaded;
        loaded = new Promise(function (ok, ng) {
            var f = frame = document.createElement('iframe');
            f.title = $('match-frame').getAttribute('data-title'); f.allow = 'autoplay';
            window.addEventListener('message', function (e) {
                if (e.source !== f.contentWindow || e.origin !== location.origin) return;
                var m; try { m = JSON.parse(e.data); } catch (x) { return; }
                if (m.type === 'ready') {
                    var ids = win.__dotBattle.pool.slice(0, 20).map(function (c) { return c.id; });
                    hand({ name: t('yourDeck'), ids: ids, cover: ids[0] });   // まだ配っていないので、何でもよい
                } else if (m.type === 'loaded') ok();
                else if (m.type === 'error') ng();
                else if (m.type === 'audioReady') post({ type: 'audioSettings', enabled: true, active: sound && !document.hidden });
                else if (m.type === 'battlePlayed') over();
                else if (m.type === 'view' && m.view === 'home' && playing) leave();
            });
            f.addEventListener('error', ng);
            f.src = DIR + 'app/card_battle/index.html';
            $('match-frame').appendChild(f); win = f.contentWindow;
            // 決着の画面はこのページのものを出すので、中の結果の画面は見せない。アプリのホームへ出るボタンと「対戦をやり直す」（別のデッキ、ライフ30で始まる）も出さない。
            // やめるときは、メニューの「降参する」の場所から、このページの確認を開く
            f.addEventListener('load', function () {
                var doc = f.contentDocument, quit = doc && doc.querySelector('#backBtn'); if (!quit) { ng(); return; }   // 通信が切れたときなど、対戦の画面ではないものが開いた
                var s = doc.createElement('style');
                quit.textContent = t('quitMenu');
                win.addEventListener('click', function (e) {
                    if (!e.target.closest('#backBtn')) return;
                    e.preventDefault(); e.stopImmediatePropagation(); doc.querySelector('#panelClose').click(); ask(false);
                }, true);
                s.textContent = '#resultOverlay{visibility:hidden}#newBtn,#openingBack{display:none!important}' + (PK.lang === 'ja' ? '' : MARKS_EN.map(function (m) { return m[0] + "{content:'" + m[1] + "'!important}"; }).join(''));
                doc.head.appendChild(s);
            });
            var left = 90, clock = setInterval(function () { if (!document.hidden && --left < 0) { clearInterval(clock); ng(); } }, 1000);   // 見ている間だけ数える（裏のタブでは画面の用意が進まない）
        });
        return loaded;
    }

    // --- カードの顔 ---
    // 日本語の名前を、ことばの切れ目で分ける（カモミール｜ティー）。ふつうの字はブラウザーの辞書で分ける。1字だけのことばは前とつなげる（「の」のあとでは、たけのこ などの「こ」だけ）。名前や「の」のあとのはじめの1字は、後ろとつなげる（白ワイン）。6字までの片仮名だけの名前は、アプリと同じく1行に入るので分けない
    var cutter = window.Intl && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'word' }) : null, HEAD = /^[ぁぃぅぇぉっゃゅょァィゥェォッャュョヮンー・」』）]/;   // HEAD は、行のはじめに置かない字
    function words(name) {
        var out = [];
        if (PK.lang !== 'ja' || /^[ァ-ヶー]{1,6}$/.test(name)) return [name];
        name.match(/[ァ-ヶー]+|[^ァ-ヶー]+/g).forEach(function (part) {
            (/[ァ-ヶー]/.test(part) ? kata(part) : cutter ? Array.from(cutter.segment(part), function (s) { return s.segment; }) : [part]).forEach(function (w) {
                if (out.length && (w.length < 2 && (w === 'こ' || !/の$/.test(out[out.length - 1])) || HEAD.test(w) || /^.$|[の・][^ぁ-ん]$/.test(out[out.length - 1]))) out[out.length - 1] += w; else out.push(w);
            });
        });
        return out;
    }
    // 片仮名の続き（ブラックドッグ）は辞書では細切れになることがあるので、カードの名前どうしをくらべて分ける。前半で始まる名前と、後半で終わる名前が、いろいろある所が切れ目。辞書でも3字以上のことばにきれいに分かれた所（モンスター｜トラック）は、2つずつ多く数える
    var near = null;   // 片仮名の切れはし → すぐ後ろに来る字（'ブラック>'）、すぐ前に来る字（'<ドッグ'）。それだけでことばになるものは、3字分に数える
    function kata(run) {
        function add(k, c) { if ((near[k] = near[k] || '').indexOf(c) < 0) near[k] += c; }
        if (!near) { near = {}; win.__dotBattle.pool.forEach(function (c) { (c.name.match(/[ァ-ヶー]+/g) || []).forEach(function (r) { for (var i = 1; i <= r.length; i++) { add(r.slice(0, i) + '>', r[i] || '$$$'); add('<' + r.slice(i - 1), r[i - 2] || '^^^'); } }); }); }
        var parts = cutter ? Array.from(cutter.segment(run), function (s) { return s.segment; }) : [], more = {}, n = 0;
        if (/^(...+\|)+..+$/.test(parts.join('|')) && !parts.some(function (w) { return HEAD.test(w); })) parts.forEach(function (w) { more[n += w.length] = 2; });
        for (var i = 2, best = 7, at = 0; run.length > 5 && i < run.length - 1; i++) {
            var a = (near[run.slice(0, i) + '>'] || '').length + (more[i] || 0), b = (near['<' + run.slice(i)] || '').length + (more[i] || 0), long = i > 2 && run.length - i > 2, score = a * b * (long ? 2 : 1);
            if (score > best && !HEAD.test(run.slice(i)) && (a > 1 && b > 1 || i > 2 && a > 3 || run.length - i > 2 && b > 3)) { best = score; at = i; }
        }
        return at ? kata(run.slice(0, at)).concat(kata(run.slice(at))) : [run];
    }
    // ことばの切れ目に印（wbr）を入れた名前。style.css で、そこでだけ折る。英語は空白で折れる
    function broken(name) { return words(name).map(PK.esc).join('<wbr>'); }
    function wide(s) { s = s.replace(/f[il]/g, 'f'); return s.length - (s.match(/[\x20-\u024f]/g) || []).length / 2; }   // 全角で何字分か（半角は半分。fi と fl は、つながって1字になる）
    // カードの名前の折り方と字の大きさ（カードの幅に対する%）。1〜3行の折り方を全部くらべて、名前の札（カードの幅の56%）に入る字が大きく、ことばの途中で切れないものを選ぶ。7% より小さい字は読みにくいので、点を余分に引く
    function nameLines(name) {
        var ja = PK.lang === 'ja', units = Array.from(name), keep = [], best = null, n = 0;   // keep は、その字の前で折るときに点に掛ける数（0 なら折らない）
        units.forEach(function (c, i) {
            var a = name.slice(0, i).match(/[^\s-]*$/)[0], b = name.slice(i).match(/^[^\s-]*/)[0];
            keep[i] = ja ? (HEAD.test(c) || /[!-~]{2}/.test(units[i - 1] + c) ? 0 : units[i - 1] === 'ッ' ? 0.6 : 0.68) : !a ? 0.9 : a.length < 4 || b.length < 4 || a.length + b.length < 13 ? 0 : /^[^aeiouhlr]h?[aeiouy]/i.test(b) ? 0.77 : 0.68;   // 英語は、13字からの長いことばだけ、途中でも「-」を付けて折る（なるべく、読みの切れ目で）
        });
        if (ja) words(name).forEach(function (w) { keep[n += Array.from(w).length] = 0.9; });
        (function next(from, lines, rate) {
            var all = lines.concat(units.slice(from).join('').trim()), wides = all.map(wide), size = Math.min([16, 11.8, 7.8][lines.length], 54 / Math.max.apply(null, wides)), score = Math.min(size, 2 * size - 7) * rate * (ja && lines.length && wides[lines.length] < 2 ? 0.75 : 1);
            wides.forEach(function (w) { score -= Math.pow(w - wide(name) / all.length, 2) * 0.02; });
            if (!best || score > best.score) best = { score: score, size: size, lines: all };
            if (lines.length < 2) for (var i = from + 1; i < units.length; i++) if (keep[i]) next(i, lines.concat(units.slice(from, i).join('').trim() + (ja || /[\s-]/.test(units[i - 1]) ? '' : '-')), rate * keep[i]);
        })(0, [], 1);
        return best;
    }
    function nameOf(c) { return PK.lang === 'ja' ? c.name : c.en; }
    function typeOf(c) { return t({ UNIT: 'unit', WEAPON: 'weapon', AMULET: 'rune', STADIUM: 'stadium' }[c.type] || 'magic'); }
    function fights(c) { return c.type === 'UNIT' || c.type === 'WEAPON'; }
    function label(c) { return PK.esc(t('cardLabel', { name: nameOf(c), type: typeOf(c), cost: c.cost })); }
    // 枠の絵は、レアリティごとに2つ。数字（攻撃力と体力）のあるカードと、種類の札が付くカード（spell）
    function face(c) {
        var name = nameLines(nameOf(c)), esc = PK.esc;
        return '<span class="cf" style="background-image:url(' + DIR + 'app/card_battle/ui-card-a/frame-' + (fights(c) ? '' : 'spell-') + esc(c.rarity) + '.webp)"><img ' + (c.img ? 'data-sprite="' + esc(c.img) : 'src="' + esc(c.src)) + '" alt=""><b class="cf-cost">' + esc(c.cost) + '</b><span class="cf-name" style="font-size:' + name.size * 4 + 'cqw">' + name.lines.map(esc).join('<br>') + '</span>' +
            (fights(c) ? '<b class="cf-atk">' + esc(c.atk) + '</b><b class="cf-hp' + (c.type === 'WEAPON' ? ' cf-uses' : '') + '">' + esc(c.hp) + '</b>' : '<span class="cf-kind">' + typeOf(c) + '</span>') + '</span>';
    }
    function cards(deck) { return deck.ids.map(function (id) { return win.__battleDeckPresentation.getCard(id); }).sort(function (a, b) { return a.cost - b.cost || a.id - b.id; }); }

    // --- カードの詳細。20枚を順にめくって読める ---
    // ことばの前に付ける絵。どの絵かは、アプリのことば（data-key）を見て style.css が決める。カウントダウンのドクロには、そのカードの数を入れる
    function mark(key, c) {
        var left = key === 'カウントダウン' && /カウントダウン(\d+)/.exec(c.text);
        return '<i class="mk" aria-hidden="true" data-key="' + PK.esc(key) + '">' + (left ? left[1] : '') + '</i>';
    }
    // ことばの説明と、効果で出てくるカードは、アプリの「カードの詳細」にきく（見えない所で開き、読んだら閉じる）
    function read(c) {
        var doc = win.document, tr = win.__battleLanguageLayer.translate, had = document.activeElement, r = { words: [], made: [] };
        function all(s) { return Array.from(doc.querySelectorAll('#detail ' + s)); }
        function press(b) { b.onclick({ preventDefault: function () { }, stopPropagation: function () { } }); }
        function text(s) { var n = all(s)[0]; return n ? n.textContent : ''; }
        win.__battleInspect(c);
        all('.polish-term').forEach(function (b) {
            var key = b.dataset.keyword, word = tr(key); if (r.words.some(function (w) { return w[0] === word; })) return;
            press(b); var pop = doc.querySelector('#v11RulePopup'); if (!pop) return;
            r.words.push([word, tr(pop.querySelector('p').textContent), mark(key, c)]); pop.querySelector('button').onclick();
        });
        all('.detail-related button').forEach(function (_, i) {
            win.__battleInspect(c); var b = all('.detail-related button')[i], name = b.textContent; press(b);
            // 1文字の名前は、それだけでは訳してもらえないので「○○の詳細」で訳してもらう
            var other = tr(name) === name ? tr(name + 'の詳細').replace(/ details$/, '') : tr(name), n = all('.ability-text')[0], own = all('.polish-keyword-line')[0], say = n.dataset.abilitySource;
            var more = own ? own.textContent.trim().split('・').filter(function (w) { return say.indexOf(w) < 0; }).map(tr).join(PK.lang === 'ja' ? '・' : ', ') : '';
            var made = all('.card-face-a')[0].dataset, art = all('.face-art img')[0];
            var one = { name: name, en: other, type: made.kind, rarity: made.rarity, img: art.dataset.sprite, src: art.src, cost: text('.face-cost'), atk: text('.battle-atk'), hp: text('.battle-hp'), text: [more, tr(say)].filter(Boolean).join('\n') };
            if (!r.made.some(function (m) { return JSON.stringify(m) === JSON.stringify(one); })) r.made.push(one);   // 同じカードを2枚出すとき、アプリは2つならべる
        });
        press(all('#detailClose')[0]);
        if (had && document.activeElement !== had) had.focus();
        return r;
    }
    var at = 0;
    // 数字の前の印は、アプリの「カードの詳細」と同じ（◆ ⚔ ♥。耐久だけは、アプリでも字）。字は app/battle_ui/glyphs.woff にあるので、サイトの字の一覧（build-fonts.js）に入らないように番号で書く
    function numbers(c) { return [['cost', c.cost, '&#9670;']].concat(fights(c) ? [['attack', c.atk, '&#9876;'], c.type === 'WEAPON' ? ['uses', c.hp] : ['health', c.hp, '&#9829;']] : []); }
    function chips(c) { return '<dl class="cd-num">' + numbers(c).map(function (n) { return '<div><dt>' + (n[2] ? '<span class="sr-only">' + t(n[0]) + '</span><span aria-hidden="true">' + n[2] + '</span>' : t(n[0])) + '</dt><dd>' + PK.esc(n[1]) + '</dd></div>'; }).join('') + '</dl>'; }
    // カードの文。「＋2/＋2」のような数は、行の終わりで分かれないようにする
    function prose(text) { return PK.esc(text).replace(/[+＋\-－]?\d+\/[+＋\-－]?\d+/g, '<span class="cd-pair">$&</span>'); }
    function detail(k) {
        at = (k + me.length) % me.length;
        var c = me[at], r = read(c), esc = PK.esc;
        $('card-body').innerHTML = '<div class="cd-top"><div class="cd-face" aria-hidden="true">' + face(c) + '</div><div class="cd-main">' +
            '<p class="cd-type">' + typeOf(c) + '<span class="cd-rare" data-r="' + esc(c.rarity) + '"><span class="sr-only">' + t('rarity') + ' </span>' + esc(c.rarity) + '</span><span class="cd-at">' + (at + 1) + '/' + me.length + '</span></p>' +
            '<h2 id="card-name">' + broken(nameOf(c)) + '</h2>' + chips(c) +
            (c.tribes.length ? '<p class="cd-tribes"><span class="sr-only">' + t('tribes') + ' </span>' + c.tribes.map(function (x) { return '<span>' + esc(PK.lang === 'ja' ? x : data.tribes[x]) + '</span>'; }).join(' ') + '</p>' : '') + '</div></div>' +
            '<p class="cd-text">' + prose(win.__battleLanguageLayer.translate(c.text)) + '</p>' +
            (r.made.length ? '<h3>' + t('made') + '</h3><ul class="cd-made">' + r.made.map(function (m) { return '<li><div aria-hidden="true">' + face(m) + '</div><div><h4>' + broken(nameOf(m)) + '<small>' + typeOf(m) + '</small></h4>' + chips(m) + (m.text ? '<p>' + prose(m.text) + '</p>' : '') + '</div></li>'; }).join('') + '</ul>' : '') +
            (r.words.length ? '<h3>' + t('words') + '</h3><dl class="cd-words">' + r.words.map(function (w) { return '<div><dt>' + w[2] + esc(w[0]) + '</dt><dd>' + esc(w[1]) + '</dd></div>'; }).join('') + '</dl>' : '');
        win.__battleDeckPresentation.hydrate($('card-body'));
        if (!$('card').open) $('card').showModal();
        $('card-body').scrollTop = 0;   // 閉じている間は効かないので、開いてから
    }
    $('deal-grid').onclick = function (e) { var b = e.target.closest('button'); if (b) detail(Array.from(this.querySelectorAll('button')).indexOf(b)); };
    $('card-prev').onclick = function () { detail(at - 1); };
    $('card-next').onclick = function () { detail(at + 1); };
    $('card-close').onclick = function () { $('card').close(); };
    // カードの外を押したら閉じる（字をなぞって外で離したときは閉じない）
    var press = null;
    $('card').onpointerdown = function (e) { press = e.target; };
    $('card').onclick = function (e) { if (e.target === this && press === this) this.close(); };
    $('card').onkeydown = function (e) {
        var down = { ArrowUp: -60, ArrowDown: 60, PageUp: -300, PageDown: 300 }[e.key];
        if (e.key === 'ArrowLeft') detail(at - 1); else if (e.key === 'ArrowRight') detail(at + 1); else if (down) { e.preventDefault(); $('card-body').scrollBy(0, down); }
    };
    var swipe = null;
    $('card').addEventListener('touchstart', function (e) { swipe = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
    $('card').addEventListener('touchend', function (e) {
        if (!swipe) return;
        var x = e.changedTouches[0].clientX - swipe.clientX, y = e.changedTouches[0].clientY - swipe.clientY; swipe = null;
        if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 2) detail(at + (x < 0 ? 1 : -1));
    });

    // --- 1. 配る ---
    function choose(k) { kind = k; document.querySelectorAll('#kinds input').forEach(function (n) { n.checked = n.value === k; }); }
    $('kinds').onchange = function (e) { choose(e.target.value); };
    // 20枚を裏のまま置く
    function lay() {
        var li = '';
        for (var i = 0; i < 20; i++) li += '<li style="--i:' + i + '"><button class="card" type="button"><span class="dc"><span class="dc-back"></span><span class="dc-face"></span></span></button></li>';
        $('deal-grid').innerHTML = li; $('deal-grid').className = 'deal-grid'; browse(false);
    }
    // デッキの画面のボタン。配ったとき（引き直す、対戦開始）か、決着のあとに見るだけのとき（デッキコード、戻る）か
    function browse(on) { $('btn-go').hidden = on; $('btn-redraw').hidden = on || spare < 0; $('btn-code').hidden = $('btn-back').hidden = !on; }
    function deal() {
        spare = linked ? -1 : 2;   // 引き直せる回数。-1 は、引き直しのない対戦（友だちと同じ20枚、人との対戦）
        lay(); $('btn-go').textContent = t('go'); hold('dealing');
        show('scr-deal'); $('frame').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
        setSound(true);
        var slow = setTimeout(function () { $('deal-status').textContent = t('slow'); }, SLOW_MS);
        var put = new Promise(function (ok) { setTimeout(ok, still ? 0 : 1100); });   // 20枚を置き終わるまで
        Promise.all([rules, load(), put]).then(pick).then(function () { clearTimeout(slow); reveal($('btn-go')); }).catch(function () { clearTimeout(slow); fail(); });
        PK.track('trial_deal', { game: G });
    }
    // 20枚が決まるまで、どのボタンも押せないようにする
    function hold(status) {
        $('deal-status').textContent = t(status); $('deal-name').textContent = t('yourDeck'); $('power').classList.add('off'); $('btn-redraw').textContent = t('redraw', { n: Math.max(0, spare) });
        $('scr-deal').querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    }
    // 1つの数字から、自分のデッキ、相手のデッキ、対戦の並びが全部決まる
    function build(seed, k) {
        dealer = dealer || DotDeal.create({ propose: win.__battleDeckDraft.propose, cards: win.__dotBattle.pool, data: data });
        match = dealer.match(seed, k); match.link = [data.version, k, seed.toString(36)].join('.');
    }
    // どのデッキで、だれと。人と対戦できるときは、デッキもサーバーが配る（自分では選べない）
    function pick() {
        if (linked) { build(linked.seed, linked.kind); linked = null; spare = -1; return; }
        build(rnd(), kind);
        return NET && lists.then(function () { return NET.deal({ base: SERVER, frame: frame, lang: PK.lang, version: list.version }); }).then(function (r) {
            match.why = r.reason; match.detail = r.detail;
            if (r.kind === 'dealt' && r.version === list.version) { match.me = listed(r.index); match.human = true; match.link = ''; spare = -1; }
        });
    }
    // 決まった20枚を表にして、デッキの名前とリーダースキル（絵はアプリの関数が作る）といっしょに見せる
    function fill() {
        var grid = $('deal-grid'), p = data.powers.find(function (x) { return x.id === match.me.powerId; });
        me = cards(match.me);
        grid.querySelectorAll('.card').forEach(function (b, k) { b.querySelector('.dc-face').innerHTML = face(me[k]); b.setAttribute('aria-label', label(me[k])); });
        win.__battleDeckPresentation.hydrate(grid); grid.classList.add('open');
        $('deal-name').innerHTML = broken(match.me[PK.lang]);
        hand({ name: match.me[PK.lang], ids: match.me.ids, cover: match.me.cover, powerId: match.me.powerId });
        if (!p) return;
        $('power-art').innerHTML = win.__battleLogHost.powerArt(p.id).replace(' href="', ' href="' + DIR + 'app/card_battle/') + '<b>' + p.cost + '</b>';
        $('power-name').textContent = p[PK.lang].name; $('power-cost').textContent = t('mana', { n: p.cost }); $('power-text').textContent = p[PK.lang].text; $('power').classList.remove('off');
    }
    // 配り終えたところ。next は、このあと焦点を置くボタン
    function reveal(next) {
        var now = match;
        browse(false); fill();
        $('deal-status').textContent = t(match.human ? 'vsHuman' : match.why === 'cap' ? 'full' : 'tap');
        $('btn-go').onclick = match.human ? search : start;
        setTimeout(function () {
            $('scr-deal').querySelectorAll('button').forEach(function (b) { b.disabled = false; }); $('btn-redraw').disabled = spare < 1;
            if (document.activeElement === document.body) next.focus({ preventScroll: true });
        }, still ? 0 : 700);
        setTimeout(function () { if (now === match) void now.foe; }, 1600);   // 相手のデッキは、カードをめくり終えてから組む（めくる動きを止めないように）
    }
    // 引き直す。いまの20枚を裏にして、別の20枚を表にする
    $('btn-redraw').onclick = function () {
        if (spare < 1) return;
        spare--; hold('redrawing'); $('deal-grid').classList.remove('open');
        setTimeout(function () { build(rnd(), kind); reveal($(spare ? 'btn-redraw' : 'btn-go')); }, still ? 0 : 520);
        PK.track('trial_redraw', { game: G, kind: kind, left: spare });
    };

    // --- 2. 対戦 ---
    // 人をさがす。見つからなければ、そう伝えてからコンピューターと始める
    function search() {
        var b = $('btn-go'), end = Date.now() + WAIT_MS, mine = match, tick = setInterval(count, 500);
        function count() { $('deal-status').textContent = t('searching', { n: Math.max(0, Math.ceil((end - Date.now()) / 1000)) }); }
        count(); b.textContent = t('searchCpu'); b.classList.remove('bt-gold');
        b.onclick = null; setTimeout(function () { if (mine === match && !playing && !b.disabled) b.onclick = function () { b.disabled = true; NET.cancel(); }; }, 800);   // 「対戦をはじめる」の2度押しで、さがすのをやめないように
        NET.find({ base: SERVER, lang: PK.lang, frame: frame, waitMs: WAIT_MS, onStatus: function (e) {
            if (mine !== match) return;
            if (e.status === 'searching') end = Date.now() + e.waitMs;
            else if (e.status === 'matched') { clearInterval(tick); enter(); }
            else if (e.status === 'over') { match.over = e; setTimeout(function () { if (mine === match && match.over === e) over(); }, 6000); }   // ふだんは画面の決着（battlePlayed）が先に来る
        } }).then(function (r) {
            clearInterval(tick); b.classList.add('bt-gold');
            if (mine !== match || mine.left) return;
            if (r.kind === 'human') { PK.track('trial_start', { game: G, opponent: 'human' }); return; }
            if (playing) close();
            match.human = false; match.over = null; b.disabled = true; $('deal-status').textContent = r.reason === 'cancel' ? '' : t(r.reason === 'cap' ? 'full' : 'nobody');
            setTimeout(function () { if (mine === match) start(); }, r.reason === 'cancel' ? 0 : 1800);
        });
    }
    function enter() { playing = true; $('card').close(); win.__battleProfile.iconItemId = match.me.cover; open(true); history.scrollRestoration = 'manual'; history.pushState({ match: 1 }, ''); coach(); }
    // 読み込み直しで離れた対戦へ戻る。もう終わっていたら新しく配る
    function resume() {
        spare = -1; lay(); hold('slow'); show('scr-deal'); setSound(true);
        Promise.all([rules, lists, load()]).then(function () {
            var mine = match = { me: listed(back.index), human: true }; fill();
            return NET.resume({ lang: PK.lang, frame: frame, onStatus: function (e) {
                if (mine !== match) return;
                if (e.status === 'matched') enter(); else if (e.status === 'over') { match.over = e; setTimeout(function () { if (mine === match && match.over === e) over(); }, 6000); }
            } });
        }).then(function (r) { if (!r || r.kind !== 'human') { if (playing) close(); back = null; deal(); } }).catch(fail);
    }
    function start() {
        $('btn-go').disabled = true;
        var now = match, mine = now.me, foe = now.foe; enter(); guard();
        win.__battleLocal.start({ playerDeck: mine.ids, powerId: mine.powerId, cpuDeck: foe.ids, cpuPowerId: data.foePower === 'own' ? foe.powerId : 'none', seed: now.seed, first: 'player',
            startingHp: [LIFE, LIFE], opponent: { title: t('cpu'), leaderId: foe.cover }, intro: !still }).then(function (ok) { if (ok === false && !now.left) throw 0; }).catch(function () { if (playing) close(); setSound(false); fail(); });
        PK.track('trial_start', { game: G, opponent: 'cpu', kind: now.me.kind });
    }
    function open(on) {
        var m = $('match'); m.classList.toggle('on', on); m.inert = !on; m.setAttribute('aria-hidden', String(!on));
        document.documentElement.classList.toggle('in-match', on); $('match-frame').inert = false;
        document.querySelectorAll('.skip, .topbar, .lang-tip, #frame, .more, .about-game, .end, #consent-banner').forEach(function (n) { n.inert = on; });   // 対戦の間は、裏のページへ移れないように
        if (on) $('match-frame').firstChild.focus(); else { clearInterval(watch); $('hint').hidden = true; $('quit').hidden = true; }
    }
    function close() { playing = false; open(false); win.__battleAuto.set(false); if (history.state && history.state.match) history.back(); }
    // 途中でやめたとき（中のメニューの「対戦をやめる」や、戻る操作）
    function leave() { var s = state(); PK.track('trial_quit', { game: G, round: s ? s.round : 0, opponent: match.human ? 'human' : 'cpu' }); close(); setSound(false); if (match.human) { match.left = true; NET.stop(); } title(); }
    function title() { $('same').hidden = true; $('kinds').hidden = false; $('btn-start').textContent = t('start'); show('scr-title'); $('frame').scrollIntoView({ block: 'start' }); $('btn-start').focus({ preventScroll: true }); }
    window.addEventListener('popstate', function () { if (!playing) return; history.pushState({ match: 1 }, ''); ask(!$('quit').hidden && $('quit-no').hidden); });
    function ask(stuck) { $('hint').hidden = true; $('quit-h').textContent = t(stuck ? 'stuck' : match.human ? 'quitHuman' : 'quitTitle'); $('quit-yes').textContent = t(stuck ? 'again' : 'quitYes'); $('quit-yes').classList.toggle('bt-gold', stuck); $('quit-no').hidden = stuck; $('quit').hidden = false; $('match-frame').inert = true; $(stuck ? 'quit-yes' : 'quit-no').focus(); }
    $('quit').onkeydown = function (e) { if (e.key === 'Escape' && !$('quit-no').hidden) $('quit-no').click(); };
    $('quit-no').onclick = function () { $('quit').hidden = true; $('match-frame').inert = false; $('match-frame').firstChild.focus(); };
    $('quit-yes').onclick = function () { match.left = true; if ($('quit-no').hidden) { close(); deal(); } else leave(); };
    function state() { try { return win.__dotBattle.getState(); } catch (e) { return null; } }
    // 相手の番の処理がまれに失敗し、盤面が止まったままになる。失敗の知らせが出てから6秒進まなければ、別の20枚で始め直してもらう
    function guard() {
        var n = win.document.querySelector('#roomBattleNotice'), wait = 0; if (!n || n.dataset.guard) return;
        n.dataset.guard = '1';
        var mark = function () { var s = state(); return !s || s.gameOver || s.phase !== 'cpu' ? '' : [s.round, s.player.hp, s.cpu.hp, s.cpu.mana, s.cpu.hand.length, s.cpu.field.filter(Boolean).length].join(); };
        new MutationObserver(function () {
            var now = match, from = mark();
            if (wait || !playing || match.human || !from || !n.classList.contains('local-reconnect')) return;
            wait = setTimeout(function () {
                wait = 0; if (now !== match || !playing || mark() !== from) return;
                PK.track('trial_stuck', { game: G, round: state().round }); ask(true);
            }, 6000);
        }).observe(n, { attributes: true, attributeFilter: ['class'] });
    }

    // --- はじめての人への案内。やってみたら次へ進み、一度終えたら出さない ---
    function coach() {
        var KEY = 'dot-battle.coach', step = 0, from = null; try { step = +localStorage.getItem(KEY) || 0; } catch (e) { }
        clearInterval(watch); if (step > 2) return;
        var shown = '', closed = '', next = function () { step++; from = null; try { localStorage.setItem(KEY, step); } catch (e) { } };
        $('hint-ok').onclick = function () { var s = state(); closed = shown + (s ? s.round : ''); if (shown === ['hintPlay', 'hintAttack', 'hintEnd'][step]) next(); tick(); };   // 閉じた案内は、そのターンの間は出さない
        function tick() {
            var s = state(); if (!s || !playing) return;
            // 手番の途中で、何の窓も開いていないとき（「ターン終了」がじかに押せるとき）だけ出す
            var b = win.document.querySelector('#endBtn'), r = b && b.getBoundingClientRect(), hit = r && win.document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            var busy = s.gameOver || !$('quit').hidden || win.__battleAuto.enabled || s.phase !== 'player' || !hit || b.disabled || !b.contains(hit);
            var p = s.player, can = p.hand.some(function (c) { return c.playable; }), played = p.actionsThisTurn || 0;
            var hits = p.field.some(function (u) { return u && u.ready && !u.stun && !u.attackProhibitedUntil && u.atk > 0; });
            if (!busy && from === null) from = { played: played, round: s.round };
            if (from && step === 0 && (played > from.played || p.field.some(Boolean))) next();
            else if (from && step === 1 && !hits && from.hits) next();
            else if (from && step === 2 && s.round > from.round) next();
            if (from && step === 1 && hits) from.hits = true;
            var key = busy || step > 2 ? '' : step === 0 ? (can ? 'hintPlay' : 'hintEnd') : step === 1 ? (hits ? 'hintAttack' : can ? '' : 'hintEnd') : !can && !hits ? 'hintEnd' : '';
            if (key + s.round === closed) key = '';
            if (key) place(key, r);
            if (key === shown) return;
            shown = key; $('hint').hidden = !key;
            if (key) { $('hint').className = 'box hint ' + key; $('hint-main').textContent = t(key); $('hint-sub').textContent = t(key + 'Sub'); }
            if (step > 2) clearInterval(watch);
        }
        // 案内の置き場所。出す案内は自分の列の上（出す先）、攻撃は自分と相手の列のあいだで矢印は相手のリーダーへ、ターン終了はそのボタンのすぐ上。手札と自分のマナは隠さない
        function place(key, end) {
            var at = function (q) { return win.document.querySelector(q).getBoundingClientRect(); }, mine = at('#playerField'), foe = at('#cpuField'), h = $('hint').style;
            var x = mine.left + mine.width / 2, y = key === 'hintPlay' ? mine.top + mine.height / 2 : key === 'hintAttack' ? (foe.bottom + mine.top) / 2 : end.top - 26, icon = at('#cpuHero .leader-icon'), to = key === 'hintPlay' ? x : key === 'hintAttack' ? icon.left + icon.width / 2 : end.left + end.width / 2;
            h.setProperty('--x', x + 'px'); h.setProperty('--y', y + 'px'); h.setProperty('--a', to - x + 'px');
        }
        watch = setInterval(tick, 350);
    }

    // --- 3. 決着 ---
    function over() {
        if (!playing) return;
        // 人との対戦は、降参や時間切れもあるので online.js の知らせで決める
        var s = state(), r = match.over || { round: s.round, me: Math.max(0, s.player.hp), foe: Math.max(0, s.cpu.hp) };
        var res = { none: 'draw' }[r.result] || r.result || (r.foe > 0 ? 'lose' : r.me > 0 ? 'win' : 'draw');
        if (match.res) return;
        match.res = res;
        var now = match;
        setTimeout(function () {
            if (!playing || now !== match) return;   // 決着の直後に「やめる」を押した
            close(); setSound(false, 5000); if (match.human) NET.stop();
            $('scr-over').setAttribute('data-res', res); $('o-head').textContent = t(res);
            $('o-rounds').textContent = t(res === 'win' && /^(concede|disconnect|turn-timeout)$/.test(r.reason || '') ? 'overLeft' : res === 'draw' ? 'roundsDraw' : 'rounds', { n: r.round }); $('o-rounds').hidden = !r.round;
            $('btn-invite').hidden = !match.link;
            show('scr-over'); $('frame').scrollIntoView({ block: 'start' }); $('o-head').focus({ preventScroll: true });
        }, still ? 300 : 900);
        PK.track('trial_end', { game: G, result: res, round: r.round, opponent: match.human ? 'human' : 'cpu' });
    }
    // サーバーが配ったデッキの対戦はもう一度用意できないので、ページだけを送る
    function matchUrl() { return PK.pageUrl(DIR) + (match.link ? '?m=' + match.link : ''); }
    function copy(text, btn, label) { navigator.clipboard.writeText(text).then(function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = label; }, 1800); }, function () { window.prompt('', text); }); }

    if (history.state && history.state.match) history.replaceState(null, '');   // 対戦の途中で読み込み直したときの残り
    var back = NET && NET.pending();
    if (back) { $('btn-start').textContent = t('resume'); $('same').textContent = t('resumeNote'); $('same').hidden = false; }
    $('btn-start').onclick = function () { if (back) resume(); else deal(); };
    $('btn-again').onclick = deal;
    $('btn-title').onclick = title;
    $('btn-deck').onclick = function () { browse(true); $('deal-status').textContent = t('codeNote'); show('scr-deal'); $('btn-back').focus({ preventScroll: true }); };
    $('btn-back').onclick = function () { show('scr-over'); $('btn-deck').focus({ preventScroll: true }); };
    $('btn-share').onclick = function () {
        var text = t({ win: 'shareWin', lose: 'shareLose', draw: 'shareDraw' }[match.res] + (match.human ? 'Human' : ''), { deck: match.me[PK.lang] });
        PK.shareX({ game: G, result: match.res, url: matchUrl(), text: match.link || match.human ? text : text.replace(/\n.*\n/, '\n') });   // 同じ対戦を送れないときは「同じ20枚…」の行を抜く
    };
    $('btn-invite').onclick = function () {
        PK.track('share', { method: 'invite', game: G, result: match.res });
        if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: t('inviteText'), url: matchUrl() }).catch(function () { });
        else copy(t('inviteText') + '\n' + matchUrl(), $('btn-invite'), t('invite'));
    };
    $('btn-code').onclick = function () { PK.track('deck_code', { game: G }); copy(match.me.code, $('btn-code'), t('code')); };
    // スマホでは、その端末のストアだけを出す
    var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1, android = /Android/.test(navigator.userAgent);
    if (ios || android) $(ios ? 'store-android' : 'store-ios').hidden = true;
    if (new URLSearchParams(location.search).has('t')) window.__trial = { get match() { return match; }, get playing() { return playing; }, read: read };   // 検査用（?t）
})();
