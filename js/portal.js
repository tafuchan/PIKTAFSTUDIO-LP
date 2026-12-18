/* PIKTAF STUDIO - トップページの描画 */
(function () {
    'use strict';
    var R = PK.reg;
    var $ = function (id) { return document.getElementById(id); };

    // 新作（先頭のゲーム）を大きく
    var top = R.games[0];
    if (top) {
        $('featured').href = top.url;
        $('featured').innerHTML =
            '<img class="featured-thumb" src="' + PK.esc(top.thumb) + '" alt="" width="800" height="800">' +
            '<div class="featured-body"><p class="featured-label">NEW 新作</p>' +
            '<h2 class="featured-title">' + PK.esc(top.title) + '</h2>' +
            '<p class="featured-catch">' + PK.esc(top.catch) + '</p>' +
            '<p><span class="chip">' + PK.esc(top.type) + '</span> <span class="chip">' + PK.esc(top.time) + '</span></p>' +
            '<span class="btn btn-pink btn-big">▶ あそぶ</span></div>';
    } else {
        $('featured').hidden = true;
    }

    // ジャンル絞り込み
    var types = ['すべて'];
    R.games.forEach(function (g) { if (types.indexOf(g.type) < 0) types.push(g.type); });
    var current = 'すべて';
    function render() {
        var list = R.games.filter(function (g) { return current === 'すべて' || g.type === current; });
        var html = list.map(PK.gameCard).join('');
        if (current === 'すべて') {
            for (var i = list.length; i < 4; i++) {
                html += '<div class="game-card is-soon" aria-label="準備中"><div class="game-thumb soon-thumb">?</div>' +
                    '<div class="game-body"><h3 class="game-title">準備中</h3><p class="game-catch">次のゲームをつくっています。</p></div></div>';
            }
        }
        $('games-grid').innerHTML = html;
    }
    if (types.length > 2) {
        $('filters').innerHTML = types.map(function (t) {
            return '<button type="button" role="tab" aria-selected="' + (t === current) + '">' + PK.esc(t) + '</button>';
        }).join('');
        $('filters').addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b) return;
            current = b.textContent;
            $('filters').querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-selected', x === b); });
            render();
        });
    }
    render();

    // アプリ
    $('apps-grid').innerHTML = R.apps.map(function (a) {
        return '<a class="app-row" href="' + PK.esc(a.url) + '">' +
            '<img src="' + PK.esc(a.icon) + '" alt="" loading="lazy" width="64" height="64">' +
            '<div><h3>' + PK.esc(a.name) + '</h3><p>' + PK.esc(a.desc) + '</p>' +
            '<p style="margin-top:6px"><span class="chip">' + PK.esc(a.platform) + '</span></p></div></a>';
    }).join('');

    // X フォロー（ユーザー名が登録されているときだけ出す）
    var f = PK.followUrl();
    if (f) {
        document.querySelectorAll('[data-x-follow]').forEach(function (a) { a.href = f; a.hidden = false; });
        $('follow-band').hidden = false;
    }

    document.addEventListener('click', function (e) {
        var a = e.target.closest('a'); if (!a) return;
        if (a.id === 'featured') PK.track('portal_game_click', { to: a.getAttribute('href'), slot: 'featured' });
        else if (a.closest('#games-grid')) PK.track('portal_game_click', { to: a.getAttribute('href'), slot: 'grid' });
        else if (a.closest('#apps-grid')) PK.track('portal_app_click', { to: a.getAttribute('href') });
        else if (a.hasAttribute('data-x-follow')) PK.track('follow_click', { from: 'top' });
    });
})();
