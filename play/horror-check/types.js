/* ホラー耐性チェック - 最後のタイプ判定（ゲーム本体と結果ページ生成の両方が読む）。名前と説明は i18n/ にある
   s = { escaped, time, freeze, deadEnds, runRatio, closeCalls, progress, panic }
   上から順に当てはまるものを採用する */
(function (root) {
    var TYPES = [
        // 逃げきった人
        { id: 'hagane', color: '#2DC47E',
          test: function (s) { return s.escaped && s.freeze < 6 && s.deadEnds <= 2 && s.panic < 4; } },
        { id: 'nigeashi', color: '#FFC82E',
          test: function (s) { return s.escaped && s.runRatio > 0.55; } },
        { id: 'reisei', color: '#3D7BFF',
          test: function (s) { return s.escaped && s.deadEnds <= 4; } },
        { id: 'kiseki', color: '#8C6BFF',
          test: function (s) { return s.escaped; } },
        // つかまった人
        { id: 'oshii', color: '#FF8A3C',
          test: function (s) { return s.progress >= 0.7; } },
        { id: 'gisei', color: '#FF3B5C',
          test: function (s) { return s.time < 40; } },
        { id: 'okimono', color: '#5D6386',
          test: function (s) { return s.freeze >= 10; } },
        { id: 'panic', color: '#FF5C93',
          test: function () { return true; } }
    ];
    function judge(s) { for (var i = 0; i < TYPES.length; i++) if (TYPES[i].test(s)) return TYPES[i]; }
    // 耐性％：逃げきれたか、どれだけ落ち着いて判断できたか
    function score(s) {
        var v = s.escaped ? 100 : 25 + s.progress * 35;
        v -= Math.min(30, s.freeze * 1.6);
        v -= Math.min(24, s.deadEnds * 4);
        v -= Math.min(16, s.panic * 2);
        if (s.escaped) v += Math.min(10, s.closeCalls * 4); // 迫られても逃げきった
        return Math.max(3, Math.min(99, Math.round(v)));
    }
    var DATA = { TYPES: TYPES, judge: judge, score: score };
    if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
    else root.HORROR_TYPES = DATA;
})(this);
