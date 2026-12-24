/* サイト全体の設定。言語を増やすときは locales に1行足し、ui.js と各ゲームの文言を用意する */
module.exports = {
    name: 'PIKTAF STUDIO',
    altNames: ['ピクタフスタジオ', 'piktaf-studio.com'],
    url: 'https://piktaf-studio.com',
    xHandle: 'tafu_app',
    email: 'piktafstudio@gmail.com',
    year: 2026,
    defaultLang: 'ja',      // いまのURL（/ と /play/…）を使う言語
    xDefault: 'en',         // どの言語にも当てはまらない人に出す言語
    locales: [
        { code: 'ja', prefix: '', og: 'ja_JP', name: '日本語', privacy: '/privacy.html' },
        { code: 'en', prefix: '/en', og: 'en_US', name: 'English', privacy: '/privacy-en.html' }
    ],
    // ゲームの並び順（新しいものを先頭に）
    games: ['dot-battle', 'horror-check', 'unsei-2027']
};
