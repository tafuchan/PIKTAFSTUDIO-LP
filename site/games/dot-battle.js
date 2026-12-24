/* ドットカードバトル 体験版：一覧に出す情報と、ページの中身。
   対戦の画面そのものは play/dot-battle/app/（tools/build-dot-battle.mjs がアプリのリポジトリから書き出す） */
// 人との対戦のサーバー。空のあいだは、いつもコンピューターが相手（online.js も読み込まない）
/* アドレスを入れるときは、同時に privacy.html・privacy-en.html・privacy-fr.html の「7」の一覧へ次の2つを足す（足りないと tools/check-site.js が止める）。
   載せる前に、対戦の記録とIPアドレスをサーバーがどれだけの間持つかを確かめて書き足す（今のコードでは、対戦の期限は2時間）
   「4」の保存の項目にも足す：対戦へ戻るための一時的な番号を、ブラウザの sessionStorage に持つ（タブを閉じると消える。online.js の remember）
   日 対戦サーバー: ドットカードバトル体験版で、人と対戦するためのサーバー（Cloudflare 上で当方が運営）。始めるときと対戦中に、対戦の操作、その対戦のためだけの一時的な番号、IPアドレス等の通信情報が送信されます。名前やメールアドレスは送信しません
      Cloudflare Turnstile: 人による操作かどうかの確認。必要なときだけ読み込まれ、IPアドレスやブラウザの情報が Cloudflare に送信されます
   英 Match server: used in the Dot Card Battle trial to play against another person (run by us on Cloudflare). When you start and during the match, your moves, a temporary number for that match and connection data including your IP address are sent to it. No name or email address is sent
      Cloudflare Turnstile: checks that a person is playing. It loads only when needed and sends your IP address and browser information to Cloudflare
   仏 Serveur de combat : sert, dans la version d'essai de Dot Card Battle, à jouer contre une autre personne (serveur que nous exploitons chez Cloudflare). Au lancement et pendant le combat, vos actions, un numéro temporaire propre à ce combat et des données de connexion, dont votre adresse IP, lui sont transmis. Ni nom ni adresse e-mail ne sont transmis
      Cloudflare Turnstile : vérifie qu'une personne est bien aux commandes. Il n'est chargé qu'en cas de besoin et transmet votre adresse IP et des informations sur votre navigateur à Cloudflare */
const SERVER = '';
const DECKS = require('../../play/dot-battle/decks.json').decks.length;
const APP = require('../apps.js').find((a) => a.id === 'dotgacha');
module.exports = {
    slug: 'dot-battle', released: '2026-12-24', updated: '2026-12-24', genre: 'card', langs: ['ja', 'en'],
    color: '#1E6F86', app: 'dotgacha', schemaGenre: ['Card game', 'Strategy'], online: !!SERVER, ids: [], colors: {},
    scripts: [...(SERVER ? ['online.js'] : []), 'game.js'],
    meta: {
        ja: {
            title: 'ドットカードバトル 体験版', time: '5〜10分',
            catch: 'ランダムに配られる20枚で、すぐ対戦。毎回ちがうデッキで勝てるか。',
            seoTitle: 'ドットカードバトル 体験版｜登録なし・無料で遊べるカードゲーム - PIKTAF STUDIO',
            seoDesc: '全8,192種類のカードからランダムに配られる20枚のデッキで、すぐに1戦できる無料カードゲーム。登録もインストールもなし、スマホでもPCでもブラウザで遊べます。アプリ「ドットガチャ」の対戦の体験版です。',
            ogTitle: 'ドットカードバトル 体験版｜ランダム20枚で勝てるか', ogDesc: '配られた20枚で1回勝負。登録なし、ブラウザですぐ遊べる無料カードゲーム。',
            spoiler: false,
            about: [
                'スマホアプリ「ドットガチャ」の対戦モード「ドットカードバトル」を、ブラウザで1戦から遊べる体験版です。カードを集めていなくても、始めるたびに全8,192種類の中から20枚のデッキが配られます。',
                'カードはどれもドット絵。動物、食べ物、道具、神話の生き物まで、同じデッキにならぶ組み合わせは毎回ちがいます。虫の群れで押すデッキの次に、マジックで粘るデッキが来ることもあります。',
                '遊んだ対戦は、同じ20枚・同じ相手のまま友だちに送れます。自分が負けたデッキで、友だちは勝てるでしょうか。'
            ],
            howto: [
                '自分の番に、手札のカードを上へドラッグすると出せます。左上の数字が、使うマナの量です',
                '場のユニットを、相手のユニットかリーダーへドラッグすると攻撃します。出したばかりのユニットは、基本は次のターンから動けます',
                'カードをタップすると、能力の説明が読めます',
                '「ターン終了」で相手の番へ。先に相手のライフを0にしたら勝ちです',
                'コンピューターとの対戦では、「AUTO」を押すと自動で戦ってくれます'
            ],
            faq: [
                ['無料ですか？ 登録はいりますか？', '無料です。登録もインストールもいりません。'],
                ['どんなデッキが配られますか？', `全8,192種類のカードから組んだ${DECKS}種類のデッキの中から、ランダムに1つ配られます。`],
                ['配られたデッキはアプリでも使えますか？', 'デッキコードをコピーして、アプリのデッキ編成で読み込めます。ただし対戦に使えるのは、アプリで集めたカードだけです。'],
                ['アプリの対戦と同じルールですか？', '同じルールです。体験版は早く決着するように、ライフを30ではなく20にしています。コンピューターとの対戦では、いつもあなたが先攻で、相手はリーダースキルを使いません。']
            ]
        },
        en: {
            title: 'Dot Card Battle: Free Trial', time: '5–10 min',
            catch: 'Get 20 random cards and battle right away. A new deck every time.',
            seoTitle: 'Dot Card Battle: Free Browser Card Game with Random Decks, No Sign-Up',
            seoDesc: 'Get a random 20-card deck from a pool of 8,192 pixel art cards and play a battle right away. Free in your browser on phone or PC, no sign-up, no download. A trial of the battle mode in the Dot Gacha app.',
            ogTitle: 'Dot Card Battle: can you win with 20 random cards?', ogDesc: 'One battle with the 20 cards you are dealt. Free card game in your browser, no sign-up.',
            spoiler: false,
            about: [
                'This is a trial of Dot Card Battle, the battle mode of our app Dot Gacha. You do not need a collection: every game deals you a 20-card deck from a pool of 8,192 cards.',
                'Every card is pixel art, from animals and food to tools and creatures from myths, and the mix is different each time. One game you rush with insects, the next you hold on with magic.',
                'When you finish, you can send the same battle to a friend: the same 20 cards against the same opponent. Can they win with the deck you lost with?'
            ],
            howto: [
                'On your turn, drag a card from your hand up onto the board to play it. The number at its top left is the mana it costs',
                'Drag one of your units onto an enemy unit or the enemy leader to attack. A unit you just played can usually act from your next turn',
                'Tap a card to read what it does',
                'Press “End turn” when you are done. Bring the enemy leader to 0 life to win',
                'In computer battles, press “AUTO” to let the game play for you'
            ],
            faq: [
                ['Is it free? Do I need an account?', 'It is free, with no account and nothing to install.'],
                ['What decks can I get?', `One of ${DECKS} decks, picked at random. They are built from the full pool of 8,192 cards.`],
                ['Can I use my deck in the app?', 'You can copy the deck code and load it in the app’s deck builder. In battles you can only use cards you have collected in the app.'],
                ['Are the rules the same as in the app?', 'Yes. Both sides start with 20 life instead of 30, so a game is shorter. Against the computer you always go first, and the computer has no leader skill.']
            ]
        }
    },
    frame: (t, esc, lang) => {
        const ios = `https://apps.apple.com/${lang === 'ja' ? 'jp/' : ''}app/id${APP.storeId.ios}`;
        const android = `https://play.google.com/store/apps/details?id=${APP.storeId.android}${lang === 'ja' ? '' : '&amp;hl=' + lang}&amp;referrer=utm_source%3Dpiktaf%26utm_medium%3Dweb%26utm_campaign%3Ddot-battle`;
        return `
        <div class="game-frame" id="frame"${SERVER ? ` data-server="${SERVER}"` : ''}>
            <!-- はじめの画面 -->
            <div class="scr scr-title" id="scr-title">
                <h1 class="dcb-logo"><img src="/play/dot-battle/img/logo${lang === 'ja' ? '' : '-' + lang}.webp" alt="${esc(t.name)}" width="720" height="${lang === 'ja' ? 373 : 329}" fetchpriority="high"><span class="trial" aria-hidden="true">${t.trial}</span></h1>
                <div class="panel">
                    <p class="headline">${t.headline}</p>
                    <ul class="rules">${t.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
                    <p class="same" id="same" hidden></p>
                    <button class="btn btn-pink btn-big btn-block" id="btn-start" type="button">${t.start}</button>
                    <p class="note">${t.note}</p>
                </div>
            </div>

            <!-- 20枚を配る画面 -->
            <div class="scr scr-deal" id="scr-deal" hidden>
                <div class="deal-head"><p class="deal-kicker" id="deal-kicker"></p><h2 class="deal-name" id="deal-name"></h2></div>
                <ul class="deal-grid" id="deal-grid"></ul>
                <div class="deal-foot">
                    <p class="deal-status" id="deal-status" role="status"></p>
                    <button class="btn btn-pink btn-big btn-block" id="btn-go" type="button">${t.go}</button>
                </div>
            </div>

            <!-- 決着のあと -->
            <div class="scr scr-over" id="scr-over" hidden>
                <div class="over">
                    <h2 class="over-head" id="o-head" tabindex="-1"></h2>
                    <p class="over-sub"><span id="o-rounds"></span><span id="o-left"></span></p>
                    <ul class="over-deck" id="o-deck" aria-hidden="true"></ul>
                    <div class="app-box">
                        <img src="${APP.icon}" alt="" width="64" height="64" loading="lazy">
                        <div><h3>${t.appTitle}</h3><p>${t.appText}</p></div>
                        <div class="stores" id="stores">
                            <a class="btn" href="${ios}" target="_blank" rel="noopener" data-track="store:dotgacha-iphone">iPhone</a>
                            <a class="btn" href="${android}" target="_blank" rel="noopener" data-track="store:dotgacha-android">Android</a>
                        </div>
                    </div>
                    <button class="btn btn-pink btn-big btn-block" id="btn-again" type="button">${t.again}</button>
                    <div class="over-row">
                        <button class="btn btn-ghost" id="btn-invite" type="button">${t.invite}</button>
                        <button class="btn btn-x" id="btn-share" type="button">𝕏 ${t.share}</button>
                    </div>
                    <p class="code-row"><button class="link" id="btn-code" type="button">${t.code}</button><span>${t.codeNote}</span></p>
                </div>
            </div>
        </div>

        <!-- 対戦の画面。最初に押されたときに読み込み、対戦の間だけ全面に出す -->
        <div class="match" id="match" inert aria-hidden="true">
            <div class="match-frame" id="match-frame" data-title="${esc(t.frameTitle)}"></div>
            <div class="hint" id="hint" role="status" hidden><p class="hint-main" id="hint-main"></p><p class="hint-sub" id="hint-sub"></p><button class="hint-ok" id="hint-ok" type="button">${t.hintOk}</button></div>
            <div class="quit" id="quit" role="dialog" aria-modal="true" aria-labelledby="quit-h" hidden><div class="quit-box"><h2 id="quit-h">${t.quitTitle}</h2><button class="btn btn-pink btn-block" id="quit-no" type="button">${t.quitNo}</button><button class="btn btn-ghost btn-block" id="quit-yes" type="button">${t.quitYes}</button></div></div>
        </div>`;
    },
    result: () => null
};
