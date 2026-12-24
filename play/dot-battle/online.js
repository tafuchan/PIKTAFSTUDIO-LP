/* ドットカードバトル 体験版: 人との対戦。window.DotOnline だけを出す。ほかの部品には頼らない。
   app/ の対戦画面は、アプリと同じ「親ページとのやりとり」（postMessage）で人との対戦を動かす。ここはその親の役で、
   体験版の対戦サーバー（base）と画面の間を取りつぐ。盤面とルールはサーバーと画面が持ち、ここでは持たない。

   DotOnline.deal({ base, frame })                → { kind: 'dealt', index, version } | { kind: 'cpu', reason }   デッキだけ先に配ってもらう（なくてもよい）
   DotOnline.find({ base, lang, frame, waitMs, onStatus }) → { kind: 'human', index, version } | { kind: 'cpu', reason, index?, version? }
       reason: 'nobody' だれもいない | 'cap' 今日の分は終わり | 'off' 休止中 | 'error' つながらない | 'cancel' cancel() でやめた
   DotOnline.cancel()    探すのをやめる（対戦が決まっていたら何もしないで false）
   DotOnline.stop()      対戦を終える。途中なら降参になる。終わった対戦では、画面を次の対戦に使える状態へ戻す
   DotOnline.pending()   読みこみ直しで離れた対戦があれば { index, version }
   DotOnline.resume({ lang, frame, onStatus })    その対戦へ戻る → find と同じ形 | null（もう終わっていた） */
(function () {
    'use strict';
    var DECKS = new URL('decks.json', document.currentScript.src).href;
    var KEY = 'dot-battle.online', PROTOCOL = 'dotgacha-trial', CHANNEL = 'dotgacha-battle-v1';
    var TIMEOUT = 10000, BEAT = 20000, RETRY = [300, 1000, 2000, 4000, 8000, 8000, 8000, 8000];
    var HIDDEN_MS = 20000;   // 対戦中にほかのタブを見ていてよい時間。過ぎたら席を外したことを相手に伝える
    var LOST = '通信が途切れました。再接続してください';   // 対戦画面が出す文（画面の言語に訳される）
    var now = null;          // 今の1回（配る → 探す → 対戦 → 決着）

    var sleep = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
    var uuid = function () { return crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return (b + 256).toString(16).slice(1); }).join(''); };
    var isOver = function (s) { return !!(s && s.view && s.view.gameOver); };
    var isPlaying = function (s) { return !!(s && s.status === 'playing' && !isOver(s) && !s.closed); };
    var fail = function (text) { return Object.assign(new Error(text), { offline: true }); };

    // phase: dealt 配った / searching 探している / paused ほかのタブにいるので待機列から抜けている / playing 対戦中 / over 決着 / ended 終わり
    function start(o) {
        return { o: Object.assign({}, o), base: String(o.base || '').replace(/\/+$/, ''), phase: '', guest: null, rules: '', snap: null, ws: null, live: false, asks: {}, asked: 0, tries: 0, timers: {}, inPage: false };
    }
    function say(run, status, more) {
        if (now !== run || !run.o.onStatus) return;
        try { run.o.onStatus(Object.assign({ status: status }, run.guest && { index: run.guest.index, version: run.guest.version }, more)); } catch (e) { console.error(e); }
    }
    function timer(run, name, fn, ms) { clearTimeout(run.timers[name]); run.timers[name] = fn ? setTimeout(function () { if (now === run) fn(); }, ms) : 0; }
    function cpu(run, reason, detail) { return Object.assign({ kind: 'cpu', reason: reason }, detail && { detail: detail }, run.guest && { index: run.guest.index, version: run.guest.version }); }
    // 探し終わり（人と始まった コンピュータと戦う）。find と resume の返事はここで1回だけ
    function settle(run, result) {
        timer(run, 'wait'); timer(run, 'enter');
        if (result.kind === 'cpu') { drop(run); run.phase = 'ended'; }
        if (run.done) { run.done(result); run.done = null; }
    }

    // --- サーバーとの通信 ---
    // 本文は text/plain のまま送る（ブラウザが先に送る確認の通信が付かず、要求の数が半分で済む）
    async function call(run, path, body) {
        var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, TIMEOUT);
        try {
            var r = await fetch(run.base + path, { method: 'POST', body: JSON.stringify(Object.assign({ rulesHash: run.rules }, body)), signal: stop.signal, cache: 'no-store', credentials: 'omit' });
            return { status: r.status, body: await r.json() };
        } catch (e) { throw fail(LOST); } finally { clearTimeout(t); }
    }
    var ranked = function (run, body) { return call(run, '/ranked', Object.assign({ guest: run.guest.token }, body)); };

    function drop(run) {
        var ws = run.ws, opening = run.opening; run.ws = run.opening = null; run.live = false; ['open', 'beat', 'steady'].forEach(function (name) { timer(run, name); });
        Object.keys(run.asks).forEach(function (id) { run.asks[id](null); }); run.asks = {};
        if (ws) { ws.onmessage = ws.onclose = ws.onerror = ws.onopen = null; ws.close(); }
        if (opening) opening(fail(LOST));
    }
    // つないだまま送る。返事が来なければ offline の失敗、サーバーが断ったときはその本文が返る
    function ask(run, message) {
        return new Promise(function (ok, ng) {
            var id = 'web-' + (++run.asked), t = setTimeout(function () { finish(null); }, TIMEOUT);
            function finish(body) { clearTimeout(t); delete run.asks[id]; body ? ok(body) : ng(fail(LOST)); }
            run.asks[id] = finish;
            try { run.ws.send(JSON.stringify(Object.assign({ id: id }, message))); } catch (e) { finish(null); }
        });
    }
    // 今の状態（待機中か対戦中か）の口へつなぐ。券は1回だけ使える
    function connect(run, ticket) {
        drop(run);
        var s = run.snap, path = s.status === 'playing' ? '/ws?match=' + s.code : '/queue?season=' + s.rank.season;
        return new Promise(function (ok, ng) {
            var ws = run.ws = new WebSocket(run.base.replace(/^http/, 'ws') + path, [PROTOCOL, ticket]);
            var lost = function (e) {
                if (run.ws !== ws) return;
                // 同じ対戦を別のタブで開いた。取り合いにならないよう、自分からはつなぎ直さない
                if (e && e.code === 4001 && /別の接続/.test(e.reason)) run.tries = RETRY.length;
                var was = run.live; drop(run); if (was) disconnected(run);
            };
            run.opening = ng; timer(run, 'open', lost, TIMEOUT);
            ws.onclose = ws.onerror = lost;
            ws.onmessage = function (e) { if (run.ws === ws) receive(run, e.data); };
            ws.onopen = function () {
                ask(run, { type: 'hello', ticket: ticket, since: s.seq, eventsSince: s.seq }).then(function (body) {
                    if (run.ws !== ws) return; if (body.error) return lost();
                    timer(run, 'open'); run.opening = null; run.live = true; timer(run, 'steady', function () { run.tries = 0; }, 10000);
                    beat(run); take(run, body); ok();
                }, function () { lost(); });
            };
        });
    }
    function beat(run) { run.pong = true; (function next() { timer(run, 'beat', function () { if (!run.pong) { run.ws.onclose(); return; } run.pong = false; try { run.ws.send('ping'); } catch (e) { } next(); }, BEAT); })(); }
    function receive(run, raw) {
        if (raw === 'pong') { run.pong = true; return; }
        var m; try { m = JSON.parse(raw); } catch (e) { return; }
        if (m.type === 'response') { if (run.asks[m.id]) run.asks[m.id](m.body); return; }
        if (m.type !== 'state' || !m.body || m.body.error) return;
        take(run, m.body);
        if (run.phase === 'searching') { if (isPlaying(run.snap)) matched(run, m.matchTicket && m.matchTicket.ticket); }
        else if (run.inPage) push(run);
    }
    // 届いた盤面を、持っている盤面に重ねる。古い知らせと、ほかの対戦の知らせは使わない
    function take(run, body) {
        var s = run.snap;
        if (body.historyOnly || body.error) return;
        if (s && s.status === 'playing' && body.status !== 'idle' && body.code !== s.code) return;
        if (body.status === 'unchanged') { if (s) run.snap = Object.assign({}, s, body, { status: s.status, events: [] }); }
        else if (!s || body.closed || body.status === 'idle' || !(s.code === body.code && s.seq > body.seq))
            run.snap = Object.assign({}, body, s && s.code === body.code && body.events && { events: body.events.filter(function (e) { return e.seq > s.seq; }) });
        if (run.phase === 'playing' && !isPlaying(run.snap)) over(run);
    }
    function disconnected(run) {
        if (run.phase === 'playing' && run.inPage) post(run, { type: 'rankedConnectionError', code: run.snap.code });
        retry(run);
    }
    function retry(run) {
        if (['searching', 'playing'].indexOf(run.phase) < 0 || run.live || document.hidden && run.phase === 'searching') return;
        if (run.tries >= RETRY.length) { if (run.phase === 'searching') settle(run, cpu(run, 'error')); return; }   // 対戦中は画面の「再接続」ボタンを待つ
        timer(run, 'retry', function () { rejoin(run).catch(function () { retry(run); }); }, RETRY[run.tries++]);
    }
    // 新しい券をもらってつなぎ直す。その間に対戦が決まっていたり、終わっていたりしたら、その状態に合わせる
    function rejoin(run) { return run.joining || (run.joining = again(run).finally(function () { run.joining = null; })); }
    async function again(run) {
        timer(run, 'retry');
        var playing = run.snap && run.snap.status === 'playing', s = run.snap || {};
        var r = await ranked(run, Object.assign({ op: 'ticket', intent: playing ? 'state' : 'status' }, playing && { code: s.code, since: s.seq, eventsSince: s.seq }));
        if (now !== run || run.phase === 'ended') return;
        if (r.status !== 200 && r.status !== 404) throw fail(r.body.error || LOST);
        take(run, r.status === 404 ? { mode: 'ranked', closed: true, expired: true, code: s.code, seq: s.seq } : r.body.state || r.body);   // 404: 対戦がもう無い
        if (run.phase === 'searching') {
            if (isPlaying(run.snap)) return matched(run, r.body.ticket);
            if (run.snap.status !== 'waiting') return enter(run);   // 切れている間に待機列から外れていた
        }
        if (r.body.ticket) await connect(run, r.body.ticket);
        if (run.inPage) push(run);
    }

    // --- 人かどうかの確認（Cloudflare Turnstile。ふつうは何も出ず、必要なときだけ箱が出る） ---
    async function human(run, siteKey) {
        if (!window.turnstile) await new Promise(function (ok, ng) {
            var s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = ok; s.onerror = function () { ng(fail('turnstile')); }; document.head.appendChild(s);
        });
        var box = document.createElement('div'), id, t; box.id = 'dot-online-check'; box.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483000';
        document.body.appendChild(box);
        try {
            return await new Promise(function (ok, ng) {
                var limit = function (ms) { clearTimeout(t); t = setTimeout(function () { ng(fail('turnstile')); }, ms); }; limit(20000);
                id = window.turnstile.render(box, { sitekey: siteKey, action: 'dot-battle', appearance: 'interaction-only', language: run.o.lang || 'auto', callback: ok, 'error-callback': function () { ng(fail('turnstile')); return true; },
                    'before-interactive-callback': function () { limit(90000); say(run, 'check'); } });
            });
        } finally { clearTimeout(t); if (id !== undefined) window.turnstile.remove(id); box.remove(); }
    }

    // --- 配る・探す ---
    async function deal(o) {
        await stop();
        var run = now = start(o), guest;
        try {
            if (!run.base) return cpu(run, 'off');
            var list = await Promise.all([rules(run), o.version || fetch(DECKS).then(function (r) { return r.json(); }).then(function (d) { return d.version; })]);
            run.rules = list[0];
            guest = await call(run, '/guest', { version: list[1] });
            if (guest.body.mode === 'check') guest = await call(run, '/guest', { version: list[1], human: await human(run, guest.body.siteKey) });
        } catch (e) { return cpu(run, 'error', e.message); }
        if (now !== run) return cpu(run, 'cancel');
        var g = guest.body;
        if (g.mode !== 'human') return cpu(run, { cap: 'cap', off: 'off', version: 'off' }[g.reason] || 'error', g.reason || g.error);
        run.guest = { token: g.token, expiresAt: g.expiresAt, index: g.index, version: g.version }; run.phase = 'dealt';
        say(run, 'dealt');
        return { kind: 'dealt', index: g.index, version: g.version };
    }
    // 対戦画面が持っているルールの版。画面の読みこみの途中でも呼べる
    async function rules(run) {
        for (var i = 0; i < 1200 && now === run; i++) { var w = run.o.frame.contentWindow; if (w && w.__battleLocal && w.__battleLocal.rulesVersion) return w.__battleLocal.rulesVersion(); await sleep(50); }
        throw fail('frame');
    }
    async function find(o) {
        var run = now;
        if (!run || run.phase !== 'dealt') { var dealt = await deal(o); if (dealt.kind === 'cpu') return dealt; run = now; }
        run.o = Object.assign({}, run.o, o);
        var result = new Promise(function (ok) { run.done = ok; });
        run.phase = 'searching'; run.waitMs = o.waitMs || 20000;
        enter(run).catch(function () { retry(run); });
        return result;
    }
    async function enter(run) {
        run.snap = null; say(run, 'searching', { waitMs: run.waitMs });
        timer(run, 'wait', function () { withdraw(run, 'nobody'); }, run.waitMs);
        var r = await ranked(run, { op: 'ticket', intent: 'rank' });
        if (now !== run || run.phase !== 'searching') { if (r.status === 200) ranked(run, { op: 'leave' }).catch(function () { }); return; }
        if (r.status !== 200 || r.body.trialFull) return settle(run, cpu(run, r.body.trialFull ? 'cap' : 'error', r.body.error));
        take(run, r.body.state);
        if (isPlaying(run.snap)) return matched(run, r.body.ticket);
        await connect(run, r.body.ticket);
        if (isPlaying(run.snap)) matched(run);
    }
    // 待機列から抜ける。決まった対戦を抜けると負けになるので、まだ待っているかを確かめてからにする
    async function withdraw(run, reason) {
        var send = function (op) { return run.live ? ask(run, { type: 'request', payload: { op: op } }) : ranked(run, { op: op }).then(function (r) { return r.body; }); };
        try {
            var s = await send('status');
            if (s.status === 'waiting') s = await send('leave');
            if (run.phase !== 'searching') return run.phase !== 'playing';   // 確かめている間に決まった
            if (isPlaying(s)) { take(run, s); matched(run); return false; }
        } catch (e) { if (run.phase !== 'searching') return run.phase !== 'playing'; }
        if (reason === 'paused') { drop(run); timer(run, 'wait'); run.phase = 'paused'; say(run, 'paused'); } else settle(run, cpu(run, reason));
        return true;
    }

    // --- 対戦 ---
    function matched(run, ticket) {
        if (run.phase !== 'searching') return;
        run.phase = 'playing'; timer(run, 'wait'); timer(run, 'retry'); run.tries = 0;
        remember(run); say(run, 'matched'); if (document.hidden) away(run);
        // 相手の紹介はサーバーの決めた時刻に始まるので、つなぐのを待たずに画面へ渡す。つなぎは裏で済ませる
        if (ticket) connect(run, ticket).catch(function () { retry(run); }); else { drop(run); retry(run); }
        show(run);
    }
    function show(run) {
        var w = run.o.frame.contentWindow;
        w.__battleRoomAvailable = true; run.inPage = false;
        timer(run, 'enter', function () { var done = run.done; run.done = null; stop().then(function () { if (done) done(cpu(run, 'error', 'frame')); }); }, 20000);
        w.__battleRoom.openRanked('casual');   // 画面が rankedRequest の status で今の対戦を取りに来る
    }
    function over(run) {
        run.phase = 'over'; forget();
        var s = run.snap, v = s.view, me = v && v[s.side], foe = v && v[s.side === 'player' ? 'cpu' : 'player'];
        var result = !isOver(s) || s.rank && s.rank.void ? 'none' : me.hp > 0 ? 'win' : foe.hp > 0 ? 'lose' : 'draw';
        // reason: victory 体力 | concede 降参 | disconnect 相手が戻らない | turn-timeout 時間切れ
        say(run, 'over', { result: result, reason: s.resultReason || '', round: v ? v.round : 0, me: me ? Math.max(0, me.hp) : 0, foe: foe ? Math.max(0, foe.hp) : 0 });
        timer(run, 'close', function () { drop(run); }, 3000);
        if (result === 'none') settle(run, cpu(run, 'error', 'closed'));
    }
    async function stop() {
        var run = now; if (!run) return;
        if (run.phase === 'searching') await withdraw(run, 'cancel');
        run.o.onStatus = null;
        if (run.phase === 'playing') {
            forget();
            try { var body = await send(run, { op: 'action', code: run.snap.code, expectedSeq: run.snap.seq, requestId: uuid(), action: { type: 'concede' } }); take(run, body); } catch (e) { }
            if (run.inPage && isOver(run.snap)) push(run);
        }
        drop(run);
        if (run.inPage) {   // 画面を対戦の外へ戻す。戻り終わると rankedStop が届く
            run.phase = 'over'; var left = new Promise(function (ok) { run.left = ok; });
            post(run, { type: 'home' }); await Promise.race([left, sleep(2000)]);
        }
        run.phase = 'ended'; Object.keys(run.timers).forEach(function (k) { clearTimeout(run.timers[k]); });
        if (now === run) now = null;
        settle(run, cpu(run, 'cancel'));
    }

    // --- 読みこみ直しても戻れるように。タブを閉じると消える ---
    function remember(run) { try { sessionStorage.setItem(KEY, JSON.stringify({ base: run.base, guest: run.guest })); } catch (e) { } }
    function forget() { try { sessionStorage.removeItem(KEY); } catch (e) { } }
    function saved() { try { var s = JSON.parse(sessionStorage.getItem(KEY)); return s && s.guest.expiresAt > Date.now() ? s : null; } catch (e) { return null; } }
    async function resume(o) {
        var s = saved(); if (!s) return null;
        await stop();
        var run = now = start(Object.assign({}, o, { base: s.base })); run.guest = s.guest;
        try {
            run.rules = await rules(run);
            var r = await ranked(run, { op: 'ticket', intent: 'status' });
            if ([200, 401, 409].indexOf(r.status) < 0) throw fail(r.body.error || LOST);
            if (!isPlaying(r.body.state)) { forget(); if (now === run) now = null; return null; }
            var result = new Promise(function (ok) { run.done = ok; });
            take(run, r.body.state); run.phase = 'searching'; matched(run, r.body.ticket);
            return result;
        } catch (e) { return cpu(run, 'error', e.message); }
    }

    // --- 対戦画面とのやりとり ---
    function post(run, m) { run.o.frame.contentWindow.postMessage(JSON.stringify(m), location.origin); }
    function dress(run, body) {
        var extra = { transport: 'websocket', rankedBackend: 'cloudflare' };
        if (body.opponent && run.o.lang && run.o.lang !== 'ja') extra.opponent = Object.assign({}, body.opponent, { title: 'Guest' });
        return Object.assign({}, body, extra);
    }
    function push(run) { post(run, { type: 'rankedSnapshot', body: dress(run, run.snap) }); }
    function since(run, seq) { var s = run.snap; return Number.isFinite(seq) && s.events ? Object.assign({}, s, { events: s.events.filter(function (e) { return e.seq > seq; }) }) : s; }
    // つながっていればそのまま、切れていれば普通の通信で送り、裏でつなぎ直す
    async function send(run, p) {
        if (run.live) { try { return await ask(run, { type: 'request', payload: p }); } catch (e) { drop(run); } }
        var r = await ranked(run, p); if (run.phase === 'playing') retry(run); return r.body;
    }
    async function answer(run, p) {
        if (p.op === 'status') return run.snap;
        if (p.op === 'leave' || p.op === 'cancel' || run.phase === 'ended') return { mode: 'ranked', matchMode: 'casual', status: 'idle', closed: true, code: 'RANKWAIT', seq: -1 };
        if (['state', 'action', 'claimTimeout'].indexOf(p.op) < 0) return { error: 'この操作はできません' };
        if (p.op === 'state' && p.historyCursor == null) {
            if (run.live && !p.force || !isPlaying(run.snap)) return since(run, p.eventsSince);
            if (p.reconnect && !run.live) { run.tries = 0; await rejoin(run); return since(run, p.eventsSince); }
        }
        var wire = {}; ['op', 'code', 'expectedSeq', 'requestId', 'action', 'since', 'eventsSince', 'historyCursor'].forEach(function (k) { if (p[k] !== undefined) wire[k] = p[k]; });
        var body = await send(run, wire); if (body.error || body.historyOnly) return body;
        take(run, body); return since(run, p.eventsSince);
    }
    window.addEventListener('message', function (e) {
        var run = now, m;
        if (!run || !run.o.frame || e.source !== run.o.frame.contentWindow || e.origin !== location.origin || typeof e.data !== 'string') return;
        try { m = JSON.parse(e.data); } catch (x) { return; }
        if (!m || m.channel !== CHANNEL || ['playing', 'over'].indexOf(run.phase) < 0) return;
        if (m.type === 'rankedRequest') {
            run.inPage = true;
            answer(run, m.payload || {}).catch(function (x) { return { error: x.message }; }).then(function (body) { post(run, { type: 'roomResponse', id: m.id, body: body.error || body.historyOnly ? body : dress(run, body) }); });
        } else if (m.type === 'view' && m.view === 'battle' && run.inPage) { settle(run, { kind: 'human', index: run.guest.index, version: run.guest.version }); say(run, 'playing'); }
        else if (m.type === 'rankedStop' && run.inPage) { run.inPage = false; if (run.left) run.left(); }
        // 体験版にはライフもコインもない
        else if (m.type === 'accountRequest') post(run, { type: 'accountResponse', id: m.id, body: { lifeFree: true, premium: true, life: 5, maxLife: 5, serverNow: Date.now(), intervalMs: 3600000 } });
        else if (m.type === 'claimMatchCoins') post(run, { type: 'matchCoins', ok: false });
    });
    function away(run) { timer(run, 'hidden', function () { if (document.hidden) drop(run); }, HIDDEN_MS); }
    document.addEventListener('visibilitychange', function () {
        var run = now; if (!run) return;
        if (document.hidden) {
            // 見ていない間に始まると、戻る前に時間切れで負ける。待っているだけなら抜けておく
            if (run.phase === 'searching') withdraw(run, 'paused');
            else if (run.phase === 'playing') away(run);
        } else {
            timer(run, 'hidden');
            if (run.phase === 'paused') { run.phase = 'searching'; run.tries = 0; enter(run).catch(function () { retry(run); }); }
            else if (run.phase === 'playing' && !run.live) { run.tries = 0; rejoin(run).catch(function () { retry(run); }); }
        }
    });

    window.DotOnline = {
        deal: deal, find: find, stop: stop, resume: resume,
        cancel: function () { var run = now; if (!run || run.phase === 'playing' || run.phase === 'over') return Promise.resolve(false); if (run.phase === 'searching') return withdraw(run, 'cancel'); return stop().then(function () { return true; }); },
        pending: function () { var s = saved(); return s && { index: s.guest.index, version: s.guest.version }; }
    };
})();
