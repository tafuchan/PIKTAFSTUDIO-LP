/* ============================================
   PIKTAF STUDIO - ゲーム登録簿
   ゲームを追加するときは games の先頭に1件足すだけ。
   トップページと各ゲームの「ほかのあそび」に自動で出ます。
   ============================================ */
(function (root) {
    var PIKTAF = {
        site: {
            name: 'PIKTAF STUDIO',
            url: 'https://piktaf-studio.com',
            // X のユーザー名（@なし）。空のあいだはフォローボタンを出さない
            xHandle: 'tafu_app'
        },
        games: [
            {
                slug: 'shinobi-santa',
                title: 'しのび足サンタ',
                catch: 'バレずにプレゼントを置け。見つかったらバトルで気絶させろ。',
                type: 'バカゲー',
                time: '5分',
                url: '/play/shinobi-santa/',
                thumb: '/play/shinobi-santa/img/thumb.jpg',
                color: '#E53946',
                isNew: true,
                released: '2026-12-18'
            },
            {
                slug: 'unsei-2027',
                title: '2027年 運勢診断',
                catch: '名前を入れるだけ。あなたの2027年は「何の年」？',
                type: '診断',
                time: '30秒',
                url: '/play/unsei-2027/',
                thumb: '/play/unsei-2027/img/thumb.png',
                color: '#FF6FA0',
                isNew: true,
                released: '2026-12-18'
            }
        ],
        apps: [
            {
                name: 'ドットガチャ',
                url: '/dotgacha/',
                icon: '/dotgacha/assets/app-icon.jpg',
                desc: '8,192種類のドット絵をガチャで集めて飾るコレクションゲーム。',
                tag: 'ゲーム',
                platform: 'iPhone / Android'
            },
            {
                name: 'おくるね',
                url: '/okurune/',
                icon: '/okurune/assets/icon-256.png',
                desc: '誕生日と記念日を先に知らせて、贈り物とお返しを記録できるメモ。',
                tag: '贈り物',
                platform: 'iPhone / Android'
            },
            {
                name: 'Simple ToDo',
                url: '/simpletodo/',
                icon: '/simpletodo/assets/icon-256.png',
                desc: '繰り返しタスクの自動リセットと24色ウィジェットのToDoアプリ。',
                tag: 'ToDo',
                platform: 'Android'
            }
        ]
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = PIKTAF;
    else root.PIKTAF = PIKTAF;
})(this);
