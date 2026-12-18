/* 2027年 運勢診断 - 結果データ
   ゲーム本体（ブラウザ）と、結果ページ・OGP画像を作るスクリプト（Node）の両方が読む */
(function (root) {
    var INK = '#2B1D14';
    // ドット絵アイコン：a=メイン色 d=サブ色 b=ふち c=白
    var ICONS = {
        up: ['....bb....', '...baab...', '..baaaab..', '.baaaaaab.', 'bbbbaabbbb', '...baab...', '...baab...', '...baab...', '...baab...', '...bbbb...'],
        moon: ['..bbbb....', '.baaab....', 'baab......', 'bab.......', 'bab....d..', 'bab...ddd.', 'bab....d..', 'baab....b.', '.baaabbab.', '..bbbbbb..'],
        coin: ['..bbbbbb..', '.bcaaaaab.', 'baaddddaab', 'badaaaadab', 'badaaaadab', 'badaaaadab', 'badaaaadab', 'baaddddaab', '.baaaaaab.', '..bbbbbb..'],
        heart: ['..........', '.bbb..bbb.', 'bcaabbaaab', 'baaaaaaaab', 'baaaaaaaab', '.baaaaaab.', '..baaaab..', '...baab...', '....bb....', '..........'],
        bolt: ['.....bbb..', '....baab..', '...baab...', '..baaabbb.', '.baaaaaab.', '.bbbaaab..', '...baab...', '..baab....', '..bab.....', '..bb......'],
        flag: ['.b........', '.bbbbbbb..', '.baaaaaab.', '.baaddaab.', '.baaaaaab.', '.bbbbbbb..', '.b........', '.b........', '.b........', 'bbb.......'],
        star: ['....bb....', '...baab...', '...baab...', 'bbbbaabbbb', '.baaaaaab.', '..baaaab..', '..baaaab..', '.baabbaab.', '.bab..bab.', '.bb....bb.'],
        sparkle: ['....b.....', '....b.....', '...bab....', 'bbbacabbb.', '...bab....', '....b...d.', '....b..ddd', '........d.', '..d.......', '.ddd......'],
        fire: ['....b.....', '...bab....', '..baab.b..', '..baabbab.', '.baadaaab.', '.badddaab.', 'baaddddaab', 'baaddddaab', '.baaddaab.', '..bbbbbb..'],
        cup: ['..d..d....', '...d..d...', '..........', 'bbbbbbbb..', 'baaaaaabbb', 'baddddab.b', 'baaaaaabbb', '.baaaab...', '..bbbb....', 'bbbbbbbb..'],
        sword: ['........bb', '.......bcb', '......bab.', '.....bab..', 'b...bab...', 'bb.bab....', '.bbab.....', '..bb......', '.bdbb.....', 'bd..bb....'],
        sun: ['....d.....', '.d..d..d..', '..bbbbb...', '.baaaaab..', 'dbacaaabd.', '.baaaaab..', '..bbbbb...', '.d..d..d..', '....d.....'],
        crown: ['b...b...b.', 'bb.bbb.bb.', 'babaaabab.', 'baaaaaaab.', 'baadaadab.', 'baaaaaaab.', 'bbbbbbbbb.']
    };

    var RESULTS = [
        { id: 'bakunobi', title: '爆伸び年', icon: 'up', color: '#FF6FA0', sub: '#FFD84D',
          lead: '始めたことが、ぜんぶ化ける。',
          body: '2027年のあなたは、何をやっても右肩上がり。去年「ちょっと気になってた」ことは、今年こそ手を出す価値あり。小さく始めて、春には周りがざわつくほど伸びていそう。',
          luck: { item: 'メモ帳', color: 'ピンク', month: '4月' }, meters: [4, 3, 5, 4] },
        { id: 'nukunuku', title: 'ぬくぬく年', icon: 'moon', color: '#8FA8FF', sub: '#FFD84D',
          lead: 'がんばらないほど、運が来る。',
          body: '無理をやめた瞬間に、いい知らせが届くタイプの一年。布団とこたつはあなたの味方。休むのも立派な作戦です。ゆるっと過ごすほど、人も運も寄ってきます。',
          luck: { item: '毛布', color: 'ラベンダー', month: '1月' }, meters: [3, 4, 2, 5] },
        { id: 'kinun', title: '金運ドカン年', icon: 'coin', color: '#FFC93C', sub: '#E89A1C',
          lead: 'お財布が、ちょっと重くなる。',
          body: '思わぬところからお金の話が舞い込む予感。ポイントの存在を思い出したり、昔の貯金箱が見つかったり。使い道を先に決めておくと、さらに増えるかも。',
          luck: { item: '長財布', color: '金色', month: '8月' }, meters: [5, 3, 4, 3] },
        { id: 'deai', title: '出会いラッシュ年', icon: 'heart', color: '#FF5A6E', sub: '#FFB3C1',
          lead: '人生のキーパーソンに会える。',
          body: '新しい人との出会いが次々やってくる一年。何気なく参加した集まりや、なんとなく送ったリプが大きな縁に。今年は「とりあえず行ってみる」が正解です。',
          luck: { item: 'お気に入りの靴', color: '赤', month: '5月' }, meters: [3, 5, 3, 4] },
        { id: 'kakusei', title: '覚醒年', icon: 'bolt', color: '#FFD84D', sub: '#FF8A3C',
          lead: '眠っていた才能が、起きる。',
          body: '自分でも知らなかった得意が見つかる一年。「え、これできるの？」と周りに驚かれる場面が増えそう。新しい道具やアプリを試すのがきっかけになるかも。',
          luck: { item: 'イヤホン', color: '黄色', month: '6月' }, meters: [3, 3, 5, 4] },
        { id: 'tabidachi', title: '旅立ち年', icon: 'flag', color: '#5CC8FF', sub: '#FFFFFF',
          lead: '新しい場所が、あなたを呼んでる。',
          body: '引っ越し、旅行、転職、新しいコミュニティ。とにかく「場所を変える」と運が開ける一年です。知らない駅で降りてみるだけでも、いい流れが来ます。',
          luck: { item: 'リュック', color: '空色', month: '3月' }, meters: [3, 4, 4, 4] },
        { id: 'oshi', title: '推し活大成功年', icon: 'star', color: '#B98CFF', sub: '#FFFFFF',
          lead: '好きなものが、あなたを救う。',
          body: '推しにまつわる幸運が続く一年。チケットが当たる、グッズが手に入る、同じ推しの仲間が増える。好きなものに素直でいるほど、運気が上がります。',
          luck: { item: 'ペンライト', color: '紫', month: '7月' }, meters: [2, 4, 3, 5] },
        { id: 'reset', title: '断捨離リセット年', icon: 'sparkle', color: '#7BD15B', sub: '#FFD84D',
          lead: '手放すほど、軽くなる。',
          body: 'いらないものを手放すと、空いた場所にいいものが入ってくる一年。部屋の片付け、スマホのアプリ整理、なんとなく続けていた習慣の見直しから始めてみて。',
          luck: { item: 'ゴミ袋', color: '若草色', month: '2月' }, meters: [4, 3, 4, 4] },
        { id: 'gyakuten', title: '大逆転年', icon: 'fire', color: '#FF8A3C', sub: '#FFD84D',
          lead: '去年のモヤモヤ、ぜんぶ回収。',
          body: 'うまくいかなかったことが、今年まとめてひっくり返る一年。前半は助走、後半に一気に来ます。諦めかけていたことほど、もう一回だけやってみて。',
          luck: { item: 'スニーカー', color: 'オレンジ', month: '10月' }, meters: [4, 3, 5, 3] },
        { id: 'mypace', title: 'マイペース最強年', icon: 'cup', color: '#C9A27A', sub: '#FFFFFF',
          lead: '自分のペースが、いちばん強い。',
          body: '人に合わせなくても、ちゃんとうまくいく一年。周りが焦っていても、あなたは温かいお茶でも飲んでいれば大丈夫。自分の機嫌を自分でとれる人が勝ちます。',
          luck: { item: 'マグカップ', color: 'ベージュ', month: '11月' }, meters: [3, 3, 3, 5] },
        { id: 'challenge', title: '挑戦しまくり年', icon: 'sword', color: '#00A3A3', sub: '#FFD84D',
          lead: '打った数だけ、当たる。',
          body: '新しいことに挑むほど、ツキが味方する一年。失敗してもダメージが少なく、成功したときのリターンが大きい。今年は「迷ったらやる」でいきましょう。',
          luck: { item: '手帳', color: '青緑', month: '9月' }, meters: [3, 3, 5, 3] },
        { id: 'genki', title: '健康ピカピカ年', icon: 'sun', color: '#FFB547', sub: '#FF6FA0',
          lead: '体が軽いと、運も軽くなる。',
          body: 'よく寝て、よく食べて、よく歩く人に運が向く一年。朝の散歩や、ちょっといい枕が幸運の入り口に。元気なあなたの周りには、自然と人が集まります。',
          luck: { item: '枕', color: '山吹色', month: '12月' }, meters: [3, 4, 3, 5] }
    ];

    // 1% のレア結果
    var RARE = { id: 'kami', title: '神引き年', icon: 'crown', color: '#FFD84D', sub: '#FF5A6E', rare: true,
        lead: '2027年の主人公は、あなた。',
        body: '出る確率1%の「神引き年」。運・縁・タイミングのすべてがそろう、めったにない一年です。今年やりたいことは、遠慮せず全部やってOK。この結果、ぜひ自慢してください。',
        luck: { item: 'なんでも', color: '金色', month: '毎月' }, meters: [5, 5, 5, 5] };

    var METER_LABELS = ['金運', '恋愛運', '仕事運', '健康運'];

    function palette(r) { return { a: r.color, d: r.sub, b: INK, c: '#FFFFFF' }; }

    var DATA = { ICONS: ICONS, RESULTS: RESULTS, RARE: RARE, METER_LABELS: METER_LABELS, palette: palette,
        all: function () { return RESULTS.concat([RARE]); },
        byId: function (id) { return id === RARE.id ? RARE : RESULTS.filter(function (r) { return r.id === id; })[0]; } };

    if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
    else root.UNSEI = DATA;
})(this);
