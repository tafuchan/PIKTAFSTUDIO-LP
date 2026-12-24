/* ============================================
   PIKTAF STUDIO - ゲーム共通キット
   各ゲームから PK.xxx で使う。文言は i18n/<言語>.js（window.PK_TEXT）を先に読み込む。
   ============================================ */
(function () {
    'use strict';
    var SITE = 'https://piktaf-studio.com';

    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    // GA4 イベント（analytics.js が gtag を用意していれば送る）
    function track(name, params) {
        try { if (typeof window.gtag === 'function') window.gtag('event', name, Object.assign({ lang: document.documentElement.lang }, params)); } catch (e) { }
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

    // --- 言語 ---
    var root = document.documentElement;
    var lang = root.lang || 'ja';
    var prefix = root.getAttribute('data-prefix') || '';   // 英語ページは '/en'
    // 文言を取り出して {n} などを埋める。PK.t('shareText', { pct: 80 })
    function t(key, vars) {
        var s = key.split('.').reduce(function (o, k) { return o && o[k]; }, window.PK_TEXT || {});
        return String(s == null ? key : s).replace(/\{(\w+)\}/g, function (m, k) { return vars && k in vars ? vars[k] : m; });
    }
    function href(path) { return prefix + path; }
    function pageUrl(path) { return SITE + prefix + path; }

    // 押された場所の計測（data-track="種類:行き先"）
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('[data-track]'); if (!a) return;
        var v = a.getAttribute('data-track').split(':');
        if (v[0] === 'store') return;   // ストアのボタンは js/analytics.js が数える
        track(v[0] + '_click', { to: v[1] || a.getAttribute('href'), from: root.getAttribute('data-page') || 'top' });
    });

    // 公開から14日以内のゲームにだけ NEW を出す
    document.addEventListener('DOMContentLoaded', function () {
        document.querySelectorAll('[data-released]').forEach(function (el) {
            if (Date.now() - new Date(el.getAttribute('data-released') + 'T00:00:00+09:00') < 14 * 864e5) el.hidden = false;
        });
    });

    // 紹介ページがなくストアへ直接行くカードは、Android の人には Google Play を開く
    document.addEventListener('DOMContentLoaded', function () {
        if (/Android/i.test(navigator.userAgent)) document.querySelectorAll('[data-android]').forEach(function (a) { a.href = a.getAttribute('data-android'); });
    });

    // カードの動画。画面に入ったときだけ読み込んで動かし、出たら止める。
    // 動きを減らす設定と、通信量を抑える設定の人には絵のまま見せる
    function initClips() {
        var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
        var save = navigator.connection && navigator.connection.saveData;
        if (still || save || !('IntersectionObserver' in window)) return;
        var io = new IntersectionObserver(function (list) {
            list.forEach(function (e) {
                var v = e.target.querySelector('video');
                if (!e.isIntersecting) { if (v) v.pause(); return; }
                if (!v) {
                    v = document.createElement('video');
                    v.muted = true; v.loop = true; v.playsInline = true; v.disablePictureInPicture = true;
                    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
                    v.style.visibility = 'hidden';   // 1コマ目が出るまでは下の絵を見せておく
                    v.addEventListener('playing', function () { v.style.visibility = ''; });
                    v.src = e.target.getAttribute('data-clip');
                    e.target.appendChild(v);
                }
                var p = v.play(); if (p) p.catch(function () { });
            });
        }, { threshold: 0.15 });
        document.querySelectorAll('[data-clip]').forEach(function (el) { io.observe(el); });
    }
    document.addEventListener('DOMContentLoaded', initClips);

    // 軽く触っただけでも、ボタンが沈むのが見えるようにする
    document.addEventListener('pointerdown', function (e) {
        var el = e.target.closest && e.target.closest('.gc, .pill, .mini'); if (!el) return;
        el.classList.add('down'); setTimeout(function () { el.classList.remove('down'); }, 170);
    }, { passive: true });

    // テーマ切り替え（ボタンに class="theme-toggle" を付ける）
    function initTheme() {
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
        lang: lang, t: t, href: href, pageUrl: pageUrl, esc: esc, track: track, hash: hash,
        shareX: shareX, shareImage: shareImage, download: download,
        pixelSVG: pixelSVG
    };
})();
