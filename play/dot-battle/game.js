/* ドットカードバトル 体験版
   20枚を配る → 対戦（app/ の中のアプリと同じ画面を iframe で動かす）→ 決着の画面。
   カードの絵・名前・ルールはすべて app/ の側が持っていて、ここでは持たない。
   人との対戦は online.js が受け持つ。#frame の data-server が空なら、いつもコンピューターが相手。 */
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); }, t = PK.t, G = 'dot-battle', DIR = '/play/dot-battle/';
    var LIFE = 20, SLOW_MS = 9000, WAIT_MS = 15000, SERVER = $('frame').getAttribute('data-server') || '', NET = SERVER && window.DotOnline, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var data = null, frame = null, win = null, loaded = null, me = null, match = null, linked = null, playing = false, sound = false, watch = 0, hush = 0;

    function show(id) { ['scr-title', 'scr-deal', 'scr-over'].forEach(function (s) { $(s).hidden = s !== id; }); }
    function fail() { $('deal-status').textContent = t('loadError'); $('btn-go').textContent = t('reload'); $('btn-go').onclick = function () { location.reload(); }; $('btn-go').disabled = false; show('scr-deal'); PK.track('trial_error', { game: G }); }

    // --- デッキの一覧と、友だちから届いた対戦（?m=版.自分.相手.並び） ---
    var decks = fetch(DIR + 'decks.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
        data = d;
        var m = /^([\w-]+)\.(\d+)\.(\d+)\.([0-9a-z]+)$/.exec(new URLSearchParams(location.search).get('m') || '');
        if (!m) return;
        if (m[1] === d.version && d.decks[m[2]] && d.decks[m[3]]) { linked = { me: +m[2], foe: +m[3], seed: parseInt(m[4], 36) >>> 0 }; $('btn-start').textContent = t('startSame'); $('same').textContent = t('sameNote'); }
        else $('same').textContent = t('sameOld');
        $('same').hidden = false;
        PK.track('shared_landing', { game: G, result: linked ? 'same' : 'old' });
    });
    decks.catch(function () { });
    var rnd = function (n) { var a = new Uint32Array(1); crypto.getRandomValues(a); return n ? a[0] % n : a[0]; };
    var code = function (i) { return data.decks[i].c; };
    var deckName = function (i) { return data.decks[i][PK.lang] || data.decks[i].en; };

    // --- app/ とのやりとり ---
    function post(o) { win.postMessage(JSON.stringify(o), location.origin); }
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
                    var ids = win.__battleDeckCode.decode(code(0)).ids;   // 対戦のデッキは始めるときに渡すので、ここは何でもよい
                    post({ type: 'collection', language: PK.lang, owned: ids, deck: ids, offline: true, roomAvailable: false, tutorialCleared: true, tutorialCoachSeen: true,
                        homeHintsSeen: ['support', 'proposal', 'deck', 'story'], profile: { name: t('you'), iconItemId: data.decks[0].k }, reduceMotion: still });
                } else if (m.type === 'loaded') ok();
                else if (m.type === 'error') ng();
                else if (m.type === 'audioReady') post({ type: 'audioSettings', enabled: true, active: sound && !document.hidden });
                else if (m.type === 'battlePlayed') over();
                else if (m.type === 'view' && m.view === 'home' && playing) leave();
            });
            f.addEventListener('error', ng);
            f.src = DIR + 'app/card_battle/index.html';
            $('match-frame').appendChild(f); win = f.contentWindow;
            // 決着の画面はこのページのものを出すので、中の結果の画面は見せない。「対戦をやり直す」はアプリの対戦（別のデッキ、ライフ30）を始めてしまうので出さない
            f.addEventListener('load', function () {
                var s = f.contentDocument.createElement('style');
                s.textContent = '#resultOverlay{visibility:hidden}#newBtn{display:none}' + (PK.lang === 'ja' ? '' : MARKS_EN.map(function (m) { return m[0] + "{content:'" + m[1] + "'!important}"; }).join(''));
                f.contentDocument.head.appendChild(s);
            });
            var left = 90, clock = setInterval(function () { if (!document.hidden && --left < 0) { clearInterval(clock); ng(); } }, 1000);   // 見ている間だけ数える（裏のタブでは画面の用意が進まない）
        });
        return loaded;
    }

    // --- カードの顔 ---
    // 名前の字の大きさ（カードの幅に対する%）。2〜4行に折って枠に収まる、いちばん大きいもの
    function nameSize(name) {
        var words = name.match(/[\x21-\u024f]+|[^\x00-\u024f]/g) || [], size = 13.5;
        for (; size > 6.5; size -= 0.5) {
            var room = 86 / size, lines = 1, x = 0, ok = true;
            words.forEach(function (w) {
                var wide = w.charCodeAt(0) < 0x250 ? w.length * 0.66 : 1;
                if (wide > room) ok = false;
                if (x + wide > (wide === 1 ? Math.floor(room) : room)) { lines++; x = 0; }
                x += wide + (wide === 1 ? 0 : 0.3);
            });
            if (ok && lines * size * 1.12 <= 31) break;
        }
        return size;
    }
    function face(c) {
        var unit = c.type === 'UNIT' || c.type === 'WEAPON', kind = { AMULET: 'rune', STADIUM: 'stadium' }[c.type] || 'magic', name = PK.lang === 'ja' ? c.name : c.en;
        return '<span class="cf" data-r="' + PK.esc(c.rarity) + '"><img data-sprite="' + PK.esc(c.img) + '" alt=""><b class="cf-cost">' + PK.esc(c.cost) + '</b><span class="cf-name" style="font-size:' + nameSize(name) + 'cqw">' + PK.esc(name) + '</span>' +
            (unit ? '<b class="cf-atk">' + PK.esc(c.atk) + '</b><b class="cf-hp">' + PK.esc(c.hp) + '</b>' : '<span class="cf-kind">' + t(kind) + '</span>') + '</span>';
    }
    function cards(i) { return win.__battleDeckCode.decode(code(i)).ids.map(function (id) { return win.__battleDeckPresentation.getCard(id); }).sort(function (a, b) { return a.cost - b.cost || a.id - b.id; }); }

    // --- 1. 配る ---
    function deal() {
        var grid = $('deal-grid'), li = '';
        for (var i = 0; i < 20; i++) li += '<li style="--i:' + i + '"><span class="dc"><span class="dc-back"></span><span class="dc-face"></span></span></li>';
        grid.innerHTML = li; grid.className = 'deal-grid';
        $('deal-kicker').textContent = t('yourDeck'); $('deal-name').textContent = '';
        $('deal-status').textContent = t('dealing'); $('btn-go').disabled = true; $('btn-go').textContent = t('go');
        show('scr-deal'); $('frame').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
        setSound(true);
        var slow = setTimeout(function () { $('deal-status').textContent = t('slow'); }, SLOW_MS);
        var put = new Promise(function (ok) { setTimeout(ok, still ? 0 : 1100); });   // 20枚を置き終わるまで
        decks.then(function () { return Promise.all([pick(), load(), put]); }).then(function () {
            clearTimeout(slow); me = cards(match.me);
            grid.querySelectorAll('.dc-face').forEach(function (n, k) { n.innerHTML = face(me[k]); });
            win.__battleDeckPresentation.hydrate(grid);
            grid.classList.add('open'); $('deal-name').textContent = deckName(match.me); $('deal-status').textContent = t(match.human ? 'vsHuman' : match.why === 'cap' ? 'full' : 'vsCpu');
            $('btn-go').onclick = match.human ? search : start;
            setTimeout(function () { $('btn-go').disabled = false; if (document.activeElement === document.body) $('btn-go').focus({ preventScroll: true }); }, still ? 0 : 700);
        }).catch(function () { clearTimeout(slow); fail(); });
        PK.track('trial_deal', { game: G });
    }
    // どのデッキで、だれと。人と対戦できるときは、デッキもサーバーが配る（自分では選べない）
    function pick() {
        var cpu = function (i) {
            match = { me: i == null ? rnd(data.decks.length) : i, foe: rnd(data.decks.length), seed: rnd() };
            while (match.foe === match.me) match.foe = rnd(data.decks.length);
        };
        if (linked) { match = linked; linked = null; return; }
        if (!NET) return cpu();
        load().catch(function () { });   // 先に画面を作っておく（deal がルールの版をたずねる）
        return NET.deal({ base: SERVER, frame: frame, lang: PK.lang, version: data.version }).then(function (r) {
            var ok = r.kind === 'dealt' && r.version === data.version;
            cpu(ok ? r.index : null); match.human = ok; match.why = r.reason; match.detail = r.detail;
        });
    }

    // --- 2. 対戦 ---
    // 人をさがす。見つからなければ、そう伝えてからコンピューターと始める
    function search() {
        var b = $('btn-go'), end = Date.now() + WAIT_MS, mine = match, tick = setInterval(count, 500);
        function count() { $('deal-status').textContent = t('searching', { n: Math.max(0, Math.ceil((end - Date.now()) / 1000)) }); }
        count(); b.textContent = t('searchCpu'); b.classList.add('btn-ghost'); b.classList.remove('btn-pink');
        b.onclick = null; setTimeout(function () { if (mine === match && !playing && !b.disabled) b.onclick = function () { b.disabled = true; NET.cancel(); }; }, 800);   // 「対戦をはじめる」の2度押しで、さがすのをやめないように
        NET.find({ base: SERVER, lang: PK.lang, frame: frame, waitMs: WAIT_MS, onStatus: function (e) {
            if (mine !== match) return;
            if (e.status === 'searching') end = Date.now() + e.waitMs;
            else if (e.status === 'matched') { clearInterval(tick); enter(); }
            else if (e.status === 'over') { match.over = e; setTimeout(function () { if (mine === match && match.over === e) over(); }, 6000); }   // ふだんは画面の決着（battlePlayed）が先に来る
        } }).then(function (r) {
            clearInterval(tick); b.classList.add('btn-pink'); b.classList.remove('btn-ghost');
            if (mine !== match || mine.left) return;
            if (r.kind === 'human') { PK.track('trial_start', { game: G, opponent: 'human' }); return; }
            if (playing) close();
            match.human = false; match.over = null; b.disabled = true; $('deal-status').textContent = t(r.reason === 'cancel' ? 'vsCpu' : r.reason === 'cap' ? 'full' : 'nobody');
            setTimeout(function () { if (mine === match) start(); }, r.reason === 'cancel' ? 0 : 1800);
        });
    }
    function enter() { playing = true; open(true); history.scrollRestoration = 'manual'; history.pushState({ match: 1 }, ''); coach(); }
    // 読み込み直しで離れた対戦へ戻る。もう終わっていたら新しく配る
    function resume() {
        show('scr-deal'); $('deal-grid').innerHTML = ''; $('deal-kicker').textContent = ''; $('deal-name').textContent = ''; $('deal-status').textContent = t('slow'); $('btn-go').disabled = true; setSound(true);
        decks.then(load).then(function () {
            var mine = match = { me: back.index, foe: 0, seed: 0, human: true }; me = cards(match.me);
            return NET.resume({ lang: PK.lang, frame: frame, onStatus: function (e) {
                if (mine !== match) return;
                if (e.status === 'matched') enter(); else if (e.status === 'over') { match.over = e; setTimeout(function () { if (mine === match && match.over === e) over(); }, 6000); }
            } });
        }).then(function (r) { if (!r || r.kind !== 'human') { if (playing) close(); back = null; deal(); } }).catch(fail);
    }
    function start() {
        $('btn-go').disabled = true;
        var mine = win.__battleDeckCode.decode(code(match.me)), foe = win.__battleDeckCode.decode(code(match.foe));
        var now = match; enter(); guard();
        win.__battleLocal.start({ playerDeck: mine.ids, powerId: mine.powerId, cpuDeck: foe.ids, cpuPowerId: 'none', seed: match.seed, first: 'player',
            startingHp: [LIFE, LIFE], opponent: { title: t('cpu'), leaderId: data.decks[match.foe].k }, intro: !still }).then(function (ok) { if (ok === false && !now.left) throw 0; }).catch(function () { if (playing) close(); setSound(false); fail(); });
        PK.track('trial_start', { game: G, opponent: 'cpu' });
    }
    function open(on) {
        var m = $('match'); m.classList.toggle('on', on); m.inert = !on; m.setAttribute('aria-hidden', String(!on));
        document.documentElement.classList.toggle('in-match', on); $('match-frame').inert = false;
        document.querySelectorAll('.skip, .topbar, .lang-tip, #frame, .more, .about-game, .end, #consent-banner').forEach(function (n) { n.inert = on; });   // 対戦の間は、裏のページへ移れないように
        if (on) $('match-frame').firstChild.focus(); else { clearInterval(watch); $('hint').hidden = true; $('quit').hidden = true; }
    }
    function close() { playing = false; open(false); win.__battleAuto.set(false); if (history.state && history.state.match) history.back(); }
    // 途中でやめたとき（中のメニューの「ホームへ」や、戻る操作）
    function leave() { var s = state(); PK.track('trial_quit', { game: G, round: s ? s.round : 0, opponent: match.human ? 'human' : 'cpu' }); close(); setSound(false); if (match.human) { match.left = true; NET.stop(); } show('scr-title'); $('same').hidden = true; $('btn-start').textContent = t('start'); $('btn-start').focus({ preventScroll: true }); }
    window.addEventListener('popstate', function () { if (!playing) return; history.pushState({ match: 1 }, ''); ask(!$('quit').hidden && $('quit-no').hidden); });
    function ask(stuck) { $('quit-h').textContent = t(stuck ? 'stuck' : match.human ? 'quitHuman' : 'quitTitle'); $('quit-yes').textContent = t(stuck ? 'again' : 'quitYes'); $('quit-no').hidden = stuck; $('quit').hidden = false; $('match-frame').inert = true; $(stuck ? 'quit-yes' : 'quit-no').focus(); }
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
            var busy = s.gameOver || win.__battleAuto.enabled || s.phase !== 'player' || !hit || b.disabled || !b.contains(hit);
            var p = s.player, can = p.hand.some(function (c) { return c.playable; }), played = p.actionsThisTurn || 0;
            var hits = p.field.some(function (u) { return u && u.ready && !u.stun && !u.attackProhibitedUntil && u.atk > 0; });
            if (!busy && from === null) from = { played: played, round: s.round };
            if (from && step === 0 && (played > from.played || p.field.some(Boolean))) next();
            else if (from && step === 1 && !hits && from.hits) next();
            else if (from && step === 2 && s.round > from.round) next();
            if (from && step === 1 && hits) from.hits = true;
            var key = busy || step > 2 ? '' : step === 0 ? (can ? 'hintPlay' : 'hintEnd') : step === 1 ? (hits ? 'hintAttack' : can ? '' : 'hintEnd') : !can && !hits ? 'hintEnd' : '';
            if (key + s.round === closed) key = '';
            if (key === shown) return;
            shown = key; $('hint').hidden = !key;
            if (key) { $('hint').className = 'hint ' + key; $('hint-main').textContent = t(key); $('hint-sub').textContent = t(key + 'Sub'); }
            if (step > 2) clearInterval(watch);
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
        setTimeout(function () {
            close(); setSound(false, 5000); if (match.human) NET.stop();
            $('scr-over').setAttribute('data-res', res); $('o-head').textContent = t(res);
            $('o-rounds').textContent = t(res === 'win' && /^(concede|disconnect|turn-timeout)$/.test(r.reason || '') ? 'overLeft' : 'rounds', { n: r.round }); $('o-left').textContent = t('left', r); $('o-rounds').hidden = $('o-left').hidden = !r.round;
            $('btn-invite').hidden = !!match.human;
            $('o-deck').innerHTML = me.map(function (c) { return '<li>' + face(c) + '</li>'; }).join(''); win.__battleDeckPresentation.hydrate($('o-deck'));
            show('scr-over'); $('scr-over').scrollTop = 0; $('frame').scrollIntoView({ block: 'start' }); $('o-head').focus({ preventScroll: true });
        }, still ? 300 : 900);
        PK.track('trial_end', { game: G, result: res, round: r.round, opponent: match.human ? 'human' : 'cpu' });
    }
    // 人との対戦は同じ相手をもう一度用意できないので、ページだけを送る
    function matchUrl() { return match.human ? PK.pageUrl(DIR) : PK.pageUrl(DIR) + '?m=' + [data.version, match.me, match.foe, match.seed.toString(36)].join('.'); }
    function copy(text, btn, label) { navigator.clipboard.writeText(text).then(function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = label; }, 1800); }, function () { window.prompt('', text); }); }

    if (history.state && history.state.match) history.replaceState(null, '');   // 対戦の途中で読み込み直したときの残り
    var back = NET && NET.pending();
    if (back) { $('btn-start').textContent = t('resume'); $('same').textContent = t('resumeNote'); $('same').hidden = false; }
    $('btn-start').onclick = function () { if (back) resume(); else deal(); };
    $('btn-again').onclick = deal;
    $('btn-share').onclick = function () { PK.shareX({ game: G, result: match.res, url: matchUrl(), text: t({ win: 'shareWin', lose: 'shareLose', draw: 'shareDraw' }[match.res] + (match.human ? 'Human' : ''), { deck: deckName(match.me) }) }); };
    $('btn-invite').onclick = function () {
        PK.track('share', { method: 'invite', game: G, result: match.res });
        if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: t('inviteText'), url: matchUrl() }).catch(function () { });
        else copy(t('inviteText') + '\n' + matchUrl(), $('btn-invite'), t('invite'));
    };
    $('btn-code').onclick = function () { PK.track('deck_code', { game: G }); copy(code(match.me), $('btn-code'), t('code')); };
    // その端末のストアを先に
    if (/Android/i.test(navigator.userAgent)) $('stores').insertBefore($('stores').lastElementChild, $('stores').firstElementChild);
    if (new URLSearchParams(location.search).has('t')) window.__trial = { get match() { return match; }, get playing() { return playing; } };   // 検査用（?t）
})();
