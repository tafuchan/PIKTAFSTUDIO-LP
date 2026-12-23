/* 2027年 運勢診断 - ゲーム本体（文言は i18n/<言語>.js、結果の種類は results.js） */
(function () {
    'use strict';
    var SLUG = 'unsei-2027';
    var BASE = PK.pageUrl('/play/' + SLUG + '/');
    var SEEN_KEY = 'unsei2027-seen';
    var D = window.UNSEI, L = window.PK_TEXT, t = PK.t;
    var $ = function (id) { return document.getElementById(id); };
    var state = { name: '', result: null, busy: false };

    function icon(r, px) { return PK.pixelSVG(D.ICONS[r.icon], D.palette(r), px); }
    $('preview').innerHTML = D.RESULTS.map(function (r) { return icon(r, 4); }).join('');

    // --- 結果の決め方：同じ名前と誕生日なら、どの言語でも毎回同じ結果（計算は変えない） ---
    function normalize(s) { return s.normalize('NFKC').replace(/\s+/g, '').toLowerCase(); }
    function pick(name, m, d) {
        var h = PK.hash(normalize(name) + '|' + m + '-' + d + '|2027');
        if (h % 100 === 7) return D.RARE;
        return D.RESULTS[(h >>> 8) % D.RESULTS.length];
    }

    // 画面の切り替え。直後の0.5秒は押せないようにして、ダブルクリックで次の画面のボタンや下のリンクまで押すのを防ぐ（キーボードの操作は detail が 0 なので止めない）
    var lockUntil = 0;
    function show(id) {
        ['screen-input', 'screen-shake', 'screen-result'].forEach(function (s) { $(s).hidden = s !== id; });
        lockUntil = Date.now() + 500;
    }
    ['mousedown', 'click'].forEach(function (type) {
        document.addEventListener(type, function (e) { if (e.detail && Date.now() < lockUntil) { e.preventDefault(); e.stopPropagation(); } }, true);
    });

    // --- 図鑑（見つけた結果） ---
    function seen() { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || []; } catch (e) { return []; } }
    function addSeen(id) {
        var s = seen(); if (s.indexOf(id) < 0) s.push(id);
        try { localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch (e) { }
        return s;
    }
    function renderCollection(s) {
        var all = D.all();
        $('c-count').textContent = s.length + ' / ' + all.length;
        $('c-grid').innerHTML = all.map(function (r) {
            var got = s.indexOf(r.id) > -1, title = PK.esc(L.types[r.id].title);
            var cls = (r.rare ? 'rare ' : '') + (got ? '' : 'unknown');
            return '<li class="' + cls + '" title="' + (got ? title : '???') + '">' + (got ? icon(r, 4) + '<span>' + title + '</span>' : '?') + '</li>';
        }).join('');
    }

    // --- 結果を表示 ---
    function renderResult(r, name) {
        var card = $('result-card'), x = L.types[r.id];
        card.style.setProperty('--c', r.color);
        $('r-who').textContent = t('who', { name: name });
        $('r-icon').innerHTML = icon(r, 12);
        $('r-title').textContent = x.title;
        $('r-lead').textContent = x.lead;
        $('r-body').textContent = x.body;
        $('r-meters').innerHTML = L.meters.map(function (label, i) {
            var bar = ''; for (var k = 0; k < 5; k++) bar += '<i class="' + (k < r.meters[i] ? 'on' : '') + '"></i>';
            return '<dt>' + label + '</dt><dd><span class="bar" role="img" aria-label="' + t('meterAria', { n: r.meters[i] }) + '">' + bar + '</span></dd>';
        }).join('');
        $('r-lucky').innerHTML = [['luckyItem', x.item], ['luckyColor', x.color], ['luckyMonth', x.month]].map(function (l) {
            return '<div><dt>' + t(l[0]) + '</dt><dd>' + PK.esc(l[1]) + '</dd></div>';
        }).join('');
        $('r-rare').hidden = !r.rare;
        card.classList.remove('pop-in'); void card.offsetWidth; card.classList.add('pop-in');
        renderCollection(addSeen(r.id));
    }

    // --- 抽選 ---
    $('form').addEventListener('submit', function (e) {
        e.preventDefault();
        if (state.busy) return;
        var name = $('name').value.trim();
        var m = $('month').value, d = $('day').value;
        if (!name) { $('name').value = ''; $('form').reportValidity(); return; } // 空白だけのとき
        if (!m || !d) return;
        state.busy = true;
        state.name = name;
        state.result = pick(name, m, d);
        PK.track('game_start', { game: SLUG });
        show('screen-shake');
        var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: $('machine').offsetTop - 70, behavior: reduce ? 'auto' : 'smooth' });
        var titles = D.RESULTS.map(function (r) { return L.types[r.id].title; });
        var n = 0, delay = 60, el = $('slot-text');
        (function spin() {
            if (reduce || n > 18) {
                renderResult(state.result, name);
                show('screen-result');
                $('result-card').focus({ preventScroll: true });
                state.busy = false;
                PK.track('game_result', { game: SLUG, result: state.result.id });
                return;
            }
            el.textContent = titles[n % titles.length];
            n++; delay = Math.min(delay * 1.12, 220);
            setTimeout(spin, delay);
        })();
    });

    $('btn-again').addEventListener('click', function () {
        $('name').value = '';
        show('screen-input');
        $('name').focus();
        PK.track('retry', { game: SLUG });
    });

    // --- シェア ---
    function shareText(r, name) { var x = L.types[r.id]; return t('shareText', { name: name, title: x.title, lead: x.lead, item: x.item }); }
    function shareUrl(r) { return BASE + 'r/' + r.id + '/'; }

    $('btn-share').addEventListener('click', function () {
        var r = state.result; if (!r) return;
        PK.shareX({ text: shareText(r, state.name), url: shareUrl(r), game: SLUG, result: r.id });
    });

    $('btn-image').addEventListener('click', function () {
        var r = state.result; if (!r) return;
        drawCard(r, state.name).then(function (blob) {
            return PK.shareImage({ blob: blob, filename: 'unsei2027-' + r.id + '.png', text: shareText(r, state.name), url: shareUrl(r), game: SLUG, result: r.id })
                .then(function (shared) {
                    if (!shared) { PK.download(blob, 'unsei2027-' + r.id + '.png'); PK.track('save_image', { game: SLUG, result: r.id }); }
                });
        });
    });

    // --- 結果画像（1200x630）を canvas で描く ---
    function font(weight, size) { return weight + ' ' + size + 'px "M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", sans-serif'; }
    // 幅を測って、max に収まるまで字を小さくする。決まった大きさを返す
    function fitSize(g, text, max, weight, size) {
        g.font = font(weight, size);
        while (g.measureText(text).width > max && size > 12) g.font = font(weight, --size);
        return size;
    }
    function fitText(g, text, x, y, max, weight, size) { fitSize(g, text, max, weight, size); g.fillText(text, x, y); }
    // 名前が長いときは、名前の後ろだけを「…」にして1行に収める
    function whoText(g, name, max) {
        var a = Array.from(name), s = t('who', { name: name });
        while (g.measureText(s).width > max && a.length > 1) { a.pop(); s = t('who', { name: a.join('') + '…' }); }
        return s;
    }
    function drawCard(r, name) {
        var W = 1200, H = 630, x = L.types[r.id];
        var c = document.createElement('canvas'); c.width = W; c.height = H;
        var g = c.getContext('2d');
        // 日本語のフォントは使う字の分だけ届くので、描く文字を渡して待つ
        var words = [L.name, t('who', { name: name }), x.title, t('quote', { lead: x.lead }), t('imageLucky', { item: x.item, color: x.color }), L.rareShort, BASE].join('');
        var ready = document.fonts ? Promise.all([document.fonts.load(font(800, 80), words), document.fonts.load(font(700, 30), words)]).catch(function () { }) : Promise.resolve();
        return ready.then(function () {
            var grad = g.createLinearGradient(0, 0, W, H);
            grad.addColorStop(0, '#FF5C93'); grad.addColorStop(1, '#FF8A3C');
            g.fillStyle = grad; g.fillRect(0, 0, W, H);
            round(g, 40, 40, W - 80, H - 80, 36); g.fillStyle = '#FFFFFF'; g.fill();
            // アイコン
            var rows = D.ICONS[r.icon], pal = D.palette(r), px = 24;
            var ox = 110, oy = 195;
            round(g, ox - 30, oy - 30, 300, 300, 28); g.fillStyle = '#EEF3FF'; g.fill();
            rows.forEach(function (row, yy) {
                for (var xx = 0; xx < row.length; xx++) { var col = pal[row[xx]]; if (col) { g.fillStyle = col; g.fillRect(ox + xx * px, oy + yy * px, px, px); } }
            });
            var tx = 440, max = 680, ink = '#1F2440', soft = '#5D6386';
            g.textAlign = 'left';
            g.fillStyle = '#FF5C93'; fitText(g, L.name, tx, 140, max, 800, 30);
            if (r.rare) {
                var bx = tx + g.measureText(L.name).width + 18;
                g.font = font(800, 24);
                round(g, bx, 107, g.measureText(L.rareShort).width + 44, 44, 22); g.fillStyle = '#FFC82E'; g.fill();
                g.fillStyle = ink; g.fillText(L.rareShort, bx + 22, 137);
            }
            g.fillStyle = soft; g.font = font(800, 36);
            g.fillText(whoText(g, name, max), tx, 232);
            // 題名は濃い字にして、結果の色はマーカーで見せる（黄色などは白地で読めないため）
            g.fillStyle = ink;
            var ty = 360 - (116 - fitSize(g, x.title, max, 800, 116)) * 0.36, tw = g.measureText(x.title).width; // 小さい字は少し上げる
            g.fillText(x.title, tx, ty);
            g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.55; g.fillStyle = r.color;
            g.fillRect(tx - 6, ty - 22, tw + 12, 34);
            g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
            g.fillStyle = ink; fitText(g, t('quote', { lead: x.lead }), tx, 430, max, 800, 34);
            g.fillStyle = soft; fitText(g, t('imageLucky', { item: x.item, color: x.color }), tx, 488, max, 700, 26);
            g.fillStyle = soft; g.textAlign = 'right';
            fitText(g, BASE.replace(/^https:\/\/|\/$/g, ''), W - 80, H - 72, max, 700, 22);
            return new Promise(function (res) { c.toBlob(res, 'image/png'); });
        });
    }
    function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
})();
