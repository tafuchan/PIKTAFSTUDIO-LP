/* 2027年 運勢診断 - ゲーム本体 */
(function () {
    'use strict';
    var SLUG = 'unsei-2027';
    var BASE = 'https://piktaf-studio.com/play/' + SLUG + '/';
    var SEEN_KEY = 'unsei2027-seen';
    var D = window.UNSEI;
    var $ = function (id) { return document.getElementById(id); };

    var state = { name: '', result: null };

    // --- 誕生日のセレクト ---
    function fillSelect(sel, n, ph) {
        var html = '<option value="">' + ph + '</option>';
        for (var i = 1; i <= n; i++) html += '<option value="' + i + '">' + i + '</option>';
        sel.innerHTML = html;
    }
    fillSelect($('month'), 12, '--');
    fillSelect($('day'), 31, '--');
    $('preview').innerHTML = D.RESULTS.map(function (r) { return PK.pixelSVG(D.ICONS[r.icon], D.palette(r), 4); }).join('');

    // --- 結果の決め方：同じ名前と誕生日なら毎回同じ結果 ---
    function normalize(s) { return s.normalize('NFKC').replace(/\s+/g, '').toLowerCase(); }
    function pick(name, m, d) {
        var h = PK.hash(normalize(name) + '|' + m + '-' + d + '|2027');
        if (h % 100 === 7) return D.RARE;
        return D.RESULTS[(h >>> 8) % D.RESULTS.length];
    }

    function icon(r, px) { return PK.pixelSVG(D.ICONS[r.icon], D.palette(r), px); }

    function show(id) {
        ['screen-input', 'screen-shake', 'screen-result'].forEach(function (s) { $(s).hidden = s !== id; });
    }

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
            var got = s.indexOf(r.id) > -1;
            var cls = (r.rare ? 'rare ' : '') + (got ? '' : 'unknown');
            return '<li class="' + cls + '" title="' + (got ? r.title : '???') + '">' +
                (got ? icon(r, 4) + '<span>' + PK.esc(r.title) + '</span>' : '?') + '</li>';
        }).join('');
    }

    // --- 結果を表示 ---
    function renderResult(r, name) {
        var card = $('result-card');
        card.style.setProperty('--rc', r.color);
        $('r-who').textContent = name + 'さんの2027年は…';
        $('r-icon').innerHTML = icon(r, 12);
        $('r-title').textContent = r.title;
        $('r-lead').textContent = r.lead;
        $('r-body').textContent = r.body;
        $('r-meters').innerHTML = D.METER_LABELS.map(function (l, i) {
            var bar = ''; for (var k = 0; k < 5; k++) bar += '<i class="' + (k < r.meters[i] ? 'on' : '') + '"></i>';
            return '<dt>' + l + '</dt><dd aria-label="5段階中' + r.meters[i] + '">' + bar + '</dd>';
        }).join('');
        $('r-lucky').innerHTML =
            '<div><dt>ラッキー<br>アイテム</dt><dd>' + PK.esc(r.luck.item) + '</dd></div>' +
            '<div><dt>ラッキー<br>カラー</dt><dd>' + PK.esc(r.luck.color) + '</dd></div>' +
            '<div><dt>運気が<br>上がる月</dt><dd>' + PK.esc(r.luck.month) + '</dd></div>';
        $('r-rare').hidden = !r.rare;
        card.classList.remove('pop-in'); void card.offsetWidth; card.classList.add('pop-in');
        renderCollection(addSeen(r.id));
    }

    // --- 抽選 ---
    $('form').addEventListener('submit', function (e) {
        e.preventDefault();
        var name = $('name').value.trim();
        var m = $('month').value, d = $('day').value;
        if (!name || !m || !d) return;
        state.name = name;
        state.result = pick(name, m, d);
        PK.track('game_start', { game: SLUG });
        show('screen-shake');
        window.scrollTo({ top: $('machine').offsetTop - 70, behavior: 'smooth' });
        var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        var titles = D.RESULTS.map(function (r) { return r.title; });
        var n = 0, delay = 60, el = $('slot-text');
        (function spin() {
            if (reduce || n > 18) {
                renderResult(state.result, name);
                show('screen-result');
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
    function shareText(r, name) {
        return '【2027年 運勢診断】\n' + name + 'さんの2027年は…\n✨' + r.title + '✨\n「' + r.lead + '」\n' +
            'ラッキーアイテム：' + r.luck.item + '\n#2027年運勢診断 #ピクタフ';
    }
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
    function drawCard(r, name) {
        var W = 1200, H = 630;
        var c = document.createElement('canvas'); c.width = W; c.height = H;
        var g = c.getContext('2d');
        var fontsReady = document.fonts ? Promise.all([
            document.fonts.load('800 80px "M PLUS Rounded 1c"'), document.fonts.load('700 30px "M PLUS Rounded 1c"')
        ]).catch(function () { }) : Promise.resolve();
        return fontsReady.then(function () {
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
            var tx = 440, ink = '#1F2440';
            g.textAlign = 'left';
            g.fillStyle = '#FF5C93'; g.font = '800 30px "M PLUS Rounded 1c"';
            g.fillText('2027年 運勢診断', tx, 140);
            g.fillStyle = '#5D6386'; g.font = '800 36px "M PLUS Rounded 1c"';
            g.fillText(clip(name, 10) + 'さんの2027年は…', tx, 232);
            g.fillStyle = r.color; g.font = '800 ' + (Array.from(r.title).length > 5 ? 96 : 116) + 'px "M PLUS Rounded 1c"';
            g.fillText(r.title, tx - 4, 360);
            g.fillStyle = ink; g.font = '800 34px "M PLUS Rounded 1c"';
            g.fillText('「' + r.lead + '」', tx, 430);
            g.fillStyle = '#5D6386'; g.font = '700 26px "M PLUS Rounded 1c"';
            g.fillText('ラッキーアイテム：' + r.luck.item + '　カラー：' + r.luck.color, tx, 488);
            if (r.rare) { round(g, tx, 160, 250, 44, 22); g.fillStyle = '#FFC82E'; g.fill(); g.fillStyle = ink; g.font = '800 24px "M PLUS Rounded 1c"'; g.fillText('確率1%のレア結果', tx + 24, 190); }
            g.fillStyle = '#5D6386'; g.font = '700 22px "M PLUS Rounded 1c"'; g.textAlign = 'right';
            g.fillText('piktaf-studio.com/play/unsei-2027', W - 80, H - 72);
            return new Promise(function (res) { c.toBlob(res, 'image/png'); });
        });
    }
    function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function clip(s, n) { var a = Array.from(s); return a.length > n ? a.slice(0, n).join('') + '…' : s; }

    // --- 「ほかのあそび」 ---
    PK.mountMore($('more'), SLUG);
})();
