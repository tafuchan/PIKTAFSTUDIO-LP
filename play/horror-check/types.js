/* ホラー耐性チェック - 最後のタイプ判定（ゲーム本体と結果ページ生成の両方が読む）
   s = { escaped, time, freeze, deadEnds, runRatio, closeCalls, progress, panic }
   上から順に当てはまるものを採用する */
(function (root) {
    var TYPES = [
        // 逃げきった人
        { id: 'hagane', title: '鋼の心臓', color: '#2DC47E',
          lead: '足音が近づいても、迷わず次の角を選べる人。ホラー映画の生き残り役。',
          test: function (s) { return s.escaped && s.freeze < 6 && s.deadEnds <= 2 && s.panic < 4; } },
        { id: 'nigeashi', title: '逃げ足だけは一流', color: '#FFC82E',
          lead: '考えるより先に走る。だいたい何とかなってきた人生。',
          test: function (s) { return s.escaped && s.runRatio > 0.55; } },
        { id: 'reisei', title: '震えながらも冷静', color: '#3D7BFF',
          lead: '怖いものは怖い。でも判断はまちがえない。いちばん信用できるタイプ。',
          test: function (s) { return s.escaped && s.deadEnds <= 4; } },
        { id: 'kiseki', title: '奇跡の生還者', color: '#8C6BFF',
          lead: '行き止まりに何度も入ったのに、なぜか出られた。運で生きている。',
          test: function (s) { return s.escaped; } },
        // つかまった人
        { id: 'oshii', title: 'あと一歩の人', color: '#FF8A3C',
          lead: 'オルゴールの音は、もうすぐそこだった。',
          test: function (s) { return s.progress >= 0.7; } },
        { id: 'gisei', title: '最初の犠牲者', color: '#FF3B5C',
          lead: '映画なら、タイトルが出る前にいなくなる役。',
          test: function (s) { return s.time < 40; } },
        { id: 'okimono', title: 'その場で置物', color: '#5D6386',
          lead: '怖くなると固まる。見つからない作戦…だったはず。',
          test: function (s) { return s.freeze >= 10; } },
        { id: 'panic', title: 'パニック全力疾走', color: '#FF5C93',
          lead: '叫びながら走って、足音で居場所を全部教えてしまう人。',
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
