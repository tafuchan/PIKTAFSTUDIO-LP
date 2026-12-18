/* ============================================
   PIKTAF STUDIO - ゲーム共通キット
   各ゲームから PK.xxx で使う。games.js を先に読み込むこと。
   ============================================ */
(function () {
    'use strict';
    var REG = window.PIKTAF || { site: {}, games: [], apps: [] };

    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    // GA4 イベント（analytics.js が gtag を用意していれば送る）
    function track(name, params) {
        try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) { }
    }

    // 文字列から安定した32bitハッシュ（同じ入力なら毎回同じ結果）
    function hash(str) {
        var h = 2166136261 >>> 0;
        for (var i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0;
        h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0;
        h ^= h >>> 16;
        return h >>> 0;
    }

    // X に投稿する画面を開く
    function shareX(opts) {
        var p = new URLSearchParams();
        p.set('text', opts.text || '');
        if (opts.url) p.set('url', opts.url);
        window.open('https://x.com/intent/tweet?' + p.toString(), '_blank', 'noopener');
        track('share', { method: 'x', game: opts.game || '', result: opts.result || '' });
    }

    // 画像つきで共有（スマホの共有シート）。使えなければ false
    function shareImage(opts) {
        if (!navigator.canShare || !opts.blob) return Promise.resolve(false);
        var file = new File([opts.blob], opts.filename || 'piktaf.png', { type: 'image/png' });
        var data = { files: [file], text: (opts.text || '') + (opts.url ? '\n' + opts.url : '') };
        if (!navigator.canShare(data)) return Promise.resolve(false);
        return navigator.share(data).then(function () {
            track('share', { method: 'image', game: opts.game || '', result: opts.result || '' });
            return true;
        }, function () { return true; });
    }

    function download(blob, filename) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    }

    function gameCard(g) {
        return '<a class="game-card" href="' + esc(g.url) + '">' +
            (g.isNew ? '<span class="badge-new">NEW</span>' : '') +
            '<div class="game-thumb"><img src="' + esc(g.thumb) + '" alt="" loading="lazy" decoding="async" width="400" height="400"></div>' +
            '<div class="game-body">' +
            '<h3 class="game-title">' + esc(g.title) + '</h3>' +
            '<p class="game-catch">' + esc(g.catch) + '</p>' +
            '<div class="game-meta"><span class="chip">' + esc(g.type) + '</span><span class="chip">' + esc(g.time) + '</span></div>' +
            '</div></a>';
    }

    function followUrl() {
        return REG.site.xHandle ? 'https://x.com/intent/follow?screen_name=' + encodeURIComponent(REG.site.xHandle) : '';
    }

    // 結果画面の下に「ほかのあそび」「アプリ」「フォロー」をまとめて出す
    function mountMore(el, currentSlug) {
        if (!el) return;
        var others = REG.games.filter(function (g) { return g.slug !== currentSlug; });
        var html = '';
        var f = followUrl();
        if (f) {
            html += '<div class="follow-box"><div><h2>新作はXでいちばん先にお知らせ</h2><p>新しいゲームの公開情報を投稿しています。</p></div>' +
                '<a class="btn btn-x" href="' + f + '" target="_blank" rel="noopener" data-track="follow">𝕏 フォローする</a></div>';
        }
        if (others.length) {
            html += '<h2 class="section-title">ほかのゲーム・診断</h2>' +
                '<div class="games-grid">' + others.slice(0, 6).map(gameCard).join('') + '</div>';
        }
        html += '<h2 class="section-title">スマホアプリ</h2><div class="apps-grid">' +
            REG.apps.map(function (a) {
                return '<a class="app-row" href="' + esc(a.url) + '" data-track="app:' + esc(a.name) + '">' +
                    '<img src="' + esc(a.icon) + '" alt="" loading="lazy" width="64" height="64">' +
                    '<div><h3>' + esc(a.name) + '</h3><p>' + esc(a.desc) + '</p></div></a>';
            }).join('') + '</div>' +
            '<p style="text-align:center;margin-top:18px"><a class="btn btn-ghost" href="/">トップへ戻る</a></p>';
        el.innerHTML = html;
        el.addEventListener('click', function (e) {
            var t = e.target.closest('[data-track], .game-card');
            if (!t) return;
            track('more_click', { from: currentSlug || 'top', to: t.getAttribute('data-track') || t.getAttribute('href') });
        });
    }

    // テーマ切り替え（ボタンに class="theme-toggle" を付ける）
    function initTheme() {
        var root = document.documentElement;
        document.querySelectorAll('.theme-toggle').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
                root.setAttribute('data-theme', next);
                try { localStorage.setItem('theme', next); } catch (e) { }
            });
        });
    }
    document.addEventListener('DOMContentLoaded', initTheme);

    // ドット絵（文字の配列）を SVG にする。'.' は透明
    function pixelSVG(rows, palette, px) {
        px = px || 10;
        var h = rows.length, w = 0, rects = '';
        rows.forEach(function (r, y) {
            w = Math.max(w, r.length);
            for (var x = 0; x < r.length; x++) {
                var c = palette[r[x]];
                if (c) rects += '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02" fill="' + c + '"/>';
            }
        });
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w * px + '" height="' + h * px + '" shape-rendering="crispEdges" aria-hidden="true">' + rects + '</svg>';
    }

    window.PK = {
        reg: REG, esc: esc, track: track, hash: hash,
        shareX: shareX, shareImage: shareImage, download: download,
        gameCard: gameCard, followUrl: followUrl, mountMore: mountMore, pixelSVG: pixelSVG
    };
})();
