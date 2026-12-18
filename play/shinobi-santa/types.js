/* しのび足サンタ - 最後のタイプ判定（ゲーム本体と結果ページ生成の両方が読む）
   上から順に当てはまるものを採用する */
(function (root) {
    var TYPES = [
        { id: 'tsuho', title: '通報されたサンタ', color: '#5D6386',
          lead: '気づいたら、パトカーの後部座席にいました。',
          test: function (s) { return s.lost; } },
        { id: 'ninja', title: '伝説の忍者サンタ', color: '#2DC47E',
          lead: '一度も見つからずに全軒配達。存在そのものが都市伝説。',
          test: function (s) { return s.spotted === 0; } },
        { id: 'buto', title: '武闘派サンタ', color: '#E53946',
          lead: '見つかったら、全員眠らせる。それがやり方。',
          test: function (s) { return s.ko >= 4; } },
        { id: 'kuishinbo', title: '食いしん坊サンタ', color: '#FF8A3C',
          lead: '配達より、置いてあるクッキーが目当て。',
          test: function (s) { return s.cookies >= 3; } },
        { id: 'dojikko', title: 'ドジっ子サンタ', color: '#FF5C93',
          lead: 'おもちゃを踏みすぎて、足の裏が限界。',
          test: function (s) { return s.toys >= 3; } },
        { id: 'gorioshi', title: 'ゴリ押しサンタ', color: '#8C6BFF',
          lead: 'こっそり？知らない言葉ですね。',
          test: function (s) { return s.spotted >= 2; } },
        { id: 'majime', title: 'まじめなサンタ', color: '#3D7BFF',
          lead: 'ちょっと見つかったけど、ちゃんと全部配った。えらい。',
          test: function () { return true; } }
    ];
    function judge(s) { for (var i = 0; i < TYPES.length; i++) if (TYPES[i].test(s)) return TYPES[i]; }
    var DATA = { TYPES: TYPES, judge: judge };
    if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
    else root.SHINOBI_TYPES = DATA;
})(this);
