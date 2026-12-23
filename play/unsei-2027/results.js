/* 2027年 運勢診断 - 結果の種類と絵（文言は i18n/<言語>.js）
   ゲーム本体（ブラウザ）と、ページ・画像を作るスクリプト（Node）の両方が読む */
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

    // 並び順は判定に使うので変えない。題や本文は i18n/<言語>.js の types。meters は 金運・恋愛運・仕事運・健康運
    var RESULTS = [
        { id: 'bakunobi', icon: 'up', color: '#FF6FA0', sub: '#FFD84D', meters: [4, 3, 5, 4] },
        { id: 'nukunuku', icon: 'moon', color: '#8FA8FF', sub: '#FFD84D', meters: [3, 4, 2, 5] },
        { id: 'kinun', icon: 'coin', color: '#FFC93C', sub: '#E89A1C', meters: [5, 3, 4, 3] },
        { id: 'deai', icon: 'heart', color: '#FF5A6E', sub: '#FFB3C1', meters: [3, 5, 3, 4] },
        { id: 'kakusei', icon: 'bolt', color: '#FFD84D', sub: '#FF8A3C', meters: [3, 3, 5, 4] },
        { id: 'tabidachi', icon: 'flag', color: '#5CC8FF', sub: '#FFFFFF', meters: [3, 4, 4, 4] },
        { id: 'oshi', icon: 'star', color: '#B98CFF', sub: '#FFFFFF', meters: [2, 4, 3, 5] },
        { id: 'reset', icon: 'sparkle', color: '#7BD15B', sub: '#FFD84D', meters: [4, 3, 4, 4] },
        { id: 'gyakuten', icon: 'fire', color: '#FF8A3C', sub: '#FFD84D', meters: [4, 3, 5, 3] },
        { id: 'mypace', icon: 'cup', color: '#C9A27A', sub: '#FFFFFF', meters: [3, 3, 3, 5] },
        { id: 'challenge', icon: 'sword', color: '#00A3A3', sub: '#FFD84D', meters: [3, 3, 5, 3] },
        { id: 'genki', icon: 'sun', color: '#FFB547', sub: '#FF6FA0', meters: [3, 4, 3, 5] }
    ];
    // 1% のレア結果
    var RARE = { id: 'kami', icon: 'crown', color: '#FFD84D', sub: '#FF5A6E', rare: true, meters: [5, 5, 5, 5] };

    function palette(r) { return { a: r.color, d: r.sub, b: INK, c: '#FFFFFF' }; }

    var DATA = { ICONS: ICONS, RESULTS: RESULTS, RARE: RARE, palette: palette,
        all: function () { return RESULTS.concat([RARE]); } };

    if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
    else root.UNSEI = DATA;
})(this);
