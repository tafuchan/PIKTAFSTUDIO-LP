/* スマホアプリ。url は言語ごとの行き先。English のアプリページができるまでは日本語ページへ */
module.exports = [
    { id: 'dotgacha', icon: '/dotgacha/assets/icon-256.webp', os: ['iPhone', 'Android'], url: { ja: '/dotgacha/' }, storeId: { ios: '6791782195', android: 'com.piktaf.dotgacha' },
      ja: { name: 'ドットガチャ', desc: '8,192種類のドット絵をガチャで集めて、かざる。' },
      en: { name: 'Dot Gacha', desc: 'Collect 8,192 pixel art pieces from the gacha and decorate your own boards.' } },
    { id: 'okurune', icon: '/okurune/assets/icon-256.png', os: ['iPhone', 'Android'], url: { ja: '/okurune/' }, storeId: { ios: '6781582366', android: 'jp.okaeshinote.app' },
      ja: { name: 'おくるね', desc: '誕生日・記念日・お返しを忘れない、ギフトの手帳。' },
      en: { name: 'Okurune', desc: 'Never forget birthdays, anniversaries and gifts to return.' } },
    { id: 'simpletodo', icon: '/simpletodo/assets/icon-256.png', os: ['Android'], url: { ja: '/simpletodo/' }, storeId: { android: 'com.piktaf.simpletodo' },
      ja: { name: 'Simple ToDo', desc: 'くり返しタスクが自動で戻る、シンプルなToDo。' },
      en: { name: 'Simple ToDo', desc: 'A simple to-do list whose repeating tasks reset themselves.' } }
];
