/* 注文の多い料理店 3D脱出 - 結果データ
   ゲーム本体（esbuild でまとめる）と、結果ページ・OGP画像を作るスクリプト（Node）の両方が読む */
(function (root) {
    // door: 何枚目の扉まで通ったか（-1 = 入らなかった）
    var RESULTS = [
        { id: 'kaeru', img: 'sc01_forest', door: 'そもそも入らなかった', color: '#2DB37E',
          title: '看板で帰った人',
          lead: '山奥のレストランは、まずあやしい。',
          body: '山奥にいきなり立派な西洋料理店。あなたはその時点で「おかしい」と気づき、一歩も入らずに山を下りました。正解です。ただ、晩ごはんは宿屋の山鳥になりました。' },
        { id: 'kan', img: 'sc02_entrance', door: '1枚目の扉', color: '#3D8BFF',
          title: '勘が鋭すぎる人',
          lead: '「肥ったお方は大歓迎」で、すべてを察した。',
          body: '「ことに肥ったお方や若いお方は、大歓迎いたします」。ふつうは喜ぶところを、あなたは「なぜ太っている人を？」と考えて引き返しました。その勘、たぶん人生でも役に立っています。' },
        { id: 'chumon', img: 'sc03_hall', door: '2枚目の扉', color: '#8A6CFF',
          title: '細かい字を読む人',
          lead: '「注文の多い料理店」の意味に、早めに気づいた。',
          body: '注文が多いのは客ではなく、店のほうでは？ 規約も説明書もちゃんと読むあなたは、2枚目の扉で違和感をつかんで逃げ出しました。ネット詐欺にもまず引っかかりません。' },
        { id: 'kami', img: 'sc04_mirror', door: '3枚目の扉', color: '#FF6FA0',
          title: '髪だけ整えて帰った人',
          lead: '身だしなみは整えた。そして逃げた。',
          body: '言われるまま髪をとかし、靴の泥も落としたところで「ブラシが消えた…？」と我に返りました。きれいな髪のまま山を下りる、いちばん見た目がいい逃げ方です。' },
        { id: 'hadashi', img: 'sc05_gun', door: '4枚目の扉', color: '#FF8A3C',
          title: 'くつ下で逃げた人',
          lead: '鉄砲もコートも置いて、身ひとつで脱出。',
          body: '鉄砲を置き、帽子とコートと靴までぬいだあとで「これ、おかしくない？」。ぺたぺたとくつ下で廊下を走って逃げました。持ち物はなくしても、命は持って帰れました。' },
        { id: 'cream', img: 'sc07_cream', door: '5枚目の扉', color: '#E0A800',
          title: 'クリームまみれの人',
          lead: '顔も手足もぬりぬり。気づいたのはそのあと。',
          body: 'クリームを顔や手足にすっかり塗ってから、ようやく「下ごしらえでは？」と気づいたあなた。ぬるぬるのまま山を駆け下りました。お肌だけはつやつやです。' },
        { id: 'su', img: 'sc08_perfume', door: '香水のあと', color: '#E85D2A',
          title: '酢のにおいで気づいた人',
          lead: '香水が酢くさい。そこでやっと。',
          body: 'クリームを塗り、耳にも塗り、香水（酢）までかぶったところで限界がきました。あと一歩で塩。ギリギリのところで鼻が命を救いました。' },
        { id: 'gensaku', img: 'sc10_rescued', door: '6枚目の扉', color: '#5B6CFF',
          title: '原作どおりの紳士',
          lead: '塩の注文で気づき、泣き、犬に助けられた。',
          body: '最後まで注文にしたがい、塩の壺の前でやっと「向うがこっちへ注文してるんだ」と気づいたあなた。原作の二人とまったく同じ道をたどりました。ただし顔は、紙くずのようにくしゃくしゃのままです。' },
        { id: 'kanshoku', img: 'sc11_eaten', door: '最後の扉', color: '#E53946', rare: true,
          title: 'おいしくいただかれた人',
          lead: '塩までもみこんで、自分から皿にのった。',
          body: '注文には、最後の最後まで素直にしたがうあなた。塩をよくもみこんで、銀のナイフとフォークの扉をくぐりました。山猫の親分はたいへん喜んでいます。ごちそうさまでした。' }
    ];

    var EVIDENCE_TOTAL = 6;

    function byId(id) {
        for (var i = 0; i < RESULTS.length; i++) if (RESULTS[i].id === id) return RESULTS[i];
        return null;
    }

    var D = { RESULTS: RESULTS, EVIDENCE_TOTAL: EVIDENCE_TOTAL, byId: byId };
    if (typeof module !== 'undefined' && module.exports) module.exports = D;
    else root.CHUMON = D;
})(this);
