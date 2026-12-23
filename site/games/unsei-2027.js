/* 2027年 運勢診断：一覧に出す情報と、ページの中身 */
const D = require('../../play/unsei-2027/results.js');
const options = (list, ph) => `<option value="">${ph}</option>` + list.map((x, i) => `<option value="${i + 1}">${x}</option>`).join('');
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
module.exports = {
    slug: 'unsei-2027', released: '2026-12-18', updated: '2026-12-23', genre: 'quiz', langs: ['ja', 'en'],
    color: '#FF6FA0', app: 'okurune', typesName: true, // 入力した名前を画面と画像に描く
    scripts: ['results.js', 'game.js'],
    ids: D.all().map((r) => r.id), colors: Object.fromEntries(D.all().map((r) => [r.id, r.color])),
    meta: {
        ja: {
            title: '2027年 運勢診断', time: '30秒',
            catch: '名前と誕生日を入れるだけ。あなたの2027年は「何の年」？',
            seoTitle: '2027年の運勢診断【無料】あなたの2027年は何の年？ - PIKTAF STUDIO',
            seoDesc: '名前と誕生日を入れるだけ、30秒でわかる無料の2027年運勢診断。爆伸び年、金運ドカン年、1%の神引き年まで全13種類。登録なし、スマホ・PCのブラウザで遊べます。',
            ogTitle: '2027年 運勢診断｜あなたの2027年は何の年？', ogDesc: '名前と誕生日を入れるだけ。爆伸び年、金運ドカン年、1%の神引き年まで全13種類。',
            resultTitle: '2027年は「{type}」でした｜2027年 運勢診断', resultDesc: '{lead} あなたの2027年は何の年？名前と誕生日を入れるだけ、30秒でわかる運勢診断。',
            about: [
                '名前と誕生日を入れると、あなたの2027年が「何の年」になるかがわかる診断です。爆伸び年、ぬくぬく年、金運ドカン年など、全13種類あります。',
                '結果といっしょに、金運・恋愛運・仕事運・健康運の4つのメーターと、ラッキーアイテム、ラッキーカラー、運気が上がる月も出ます。',
                '13種類のうち「神引き年」だけは、出る確率1%のレア結果です。友だちや家族の名前でも診断すると、見つけた結果が集まっていきます。'
            ],
            howto: [
                '名前（ニックネームでOK）と誕生日を入れる',
                '「診断する」を押すと、2027年が「何の年」かが出る',
                '結果はXにポストしたり、画像で保存したりできる'
            ],
            faq: [
                ['無料ですか？', 'はい。登録もインストールもいりません。'],
                ['何でわかるのですか？', '名前と誕生日から結果が決まる遊びです。同じ名前と誕生日なら、いつ診断しても同じ結果になります。'],
                ['当たりますか？', 'ちょっとした楽しみのための娯楽です。いい結果が出たら信じて、そうでなければ軽く流してください。'],
                ['入力した内容はどうなりますか？', '名前と誕生日は当スタジオには送信されません。診断はお使いのブラウザの中だけで行います。入力した内容は端末にも保存せず、残すのは「見つけた結果」の一覧だけです。シェアすると、名前は投稿文に入ります。保存した画像にも名前が入ります。']
            ],
            credit: 'この診断は、ちょっとした楽しみのための占いです。'
        },
        en: {
            title: '2027 Fortune Quiz', time: '30 sec',
            catch: 'Enter your name and birthday to find out what kind of year your 2027 will be.',
            seoTitle: '2027 Fortune Quiz: What Kind of Year Will You Have? (Free)',
            seoDesc: 'Enter your name and birthday and find out what kind of year 2027 will be for you. 13 results, including one with a 1% chance. Free, takes 30 seconds, no sign-up.',
            ogTitle: 'What kind of year will your 2027 be?', ogDesc: 'Just enter your name and birthday. 13 results, from Skyrocket Year to Blanket Burrito Year, and one with a 1% chance.',
            resultTitle: '“{type}” | 2027 Fortune Quiz', resultDesc: '{lead} What kind of year will your 2027 be? Enter your name and birthday to find out in 30 seconds.',
            about: [
                'Enter a name and a birthday, and this quiz tells you what kind of year 2027 will be. There are 13 results, including Skyrocket Year, Blanket Burrito Year and Cha-Ching Year.',
                'Each one comes with four scores (money, love, work and health), a lucky item, a lucky color and a lucky month.',
                'Main Character Year is the rare one, with only a 1% chance. The results you find are kept in a collection, so try your friends, your family and your cat.'
            ],
            howto: [
                'Type your name (a nickname is fine) and pick your birthday',
                'Press “See my 2027” to get your year',
                'Post your result on X or save it as an image'
            ],
            faq: [
                ['Is it free?', 'Yes. There is nothing to install and no sign-up.'],
                ['How does it decide my result?', 'It uses your name and birthday. The same name and birthday always give the same result, whenever you play.'],
                ['Is it accurate?', 'It’s just for fun. If you get a good one, believe it. If not, it’s only a quiz.'],
                ['What happens to my name and birthday?', 'We never receive your name or birthday. The result is worked out in your browser, and the only thing this quiz saves on your device is the list of results you’ve found. If you share, your name appears in the post. It also appears in the image if you save one.']
            ],
            credit: 'This quiz is for entertainment only.'
        }
    },
    frame: (t, esc) => `
        <section class="game-panel" id="machine">
            <div class="game-head">
                <p class="game-kicker">${t.kicker}</p>
                <h1 class="game-h1">${t.nameHTML}</h1>
                <p class="game-sub">${t.headline}</p>
            </div>

            <!-- 1. 入力 -->
            <div class="screen" id="screen-input">
                <form id="form" class="game-form" autocomplete="off">
                    <label class="field">
                        <span>${t.nameLabel}</span>
                        <input id="name" type="text" maxlength="24" required placeholder="${esc(t.namePh)}" enterkeyhint="done">
                    </label>
                    <div class="field">
                        <span>${t.bdayLabel}</span>
                        <div class="bday">
                            <select id="month" aria-label="${esc(t.month)}" required>${options(t.months, t.monthPh)}</select>${t.monthUnit ? `<span>${t.monthUnit}</span>` : ''}
                            <select id="day" aria-label="${esc(t.day)}" required>${options(DAYS, t.dayPh)}</select>${t.dayUnit ? `<span>${t.dayUnit}</span>` : ''}
                        </div>
                    </div>
                    <button class="btn btn-pink btn-big btn-block" type="submit">${t.start}</button>
                    <p class="fineprint">${t.privacy}</p>
                </form>
                <div class="preview" id="preview" aria-hidden="true"></div>
            </div>

            <!-- 2. 抽選中 -->
            <div class="screen" id="screen-shake" hidden>
                <div class="slot">
                    <p class="slot-label">${t.slot}</p>
                    <p class="slot-window" aria-hidden="true"><span id="slot-text">${t.slotWait}</span></p>
                </div>
            </div>

            <!-- 3. 結果 -->
            <div class="screen" id="screen-result" hidden>
                <article class="result-card pop-in" id="result-card" tabindex="-1">
                    <p class="result-who" id="r-who"></p>
                    <div class="result-icon" id="r-icon"></div>
                    <h2 class="result-title" id="r-title"></h2>
                    <p class="result-lead" id="r-lead"></p>
                    <p class="rare-badge" id="r-rare" hidden>${t.rare}</p>
                    <p class="result-body" id="r-body"></p>
                    <dl class="meters" id="r-meters"></dl>
                    <dl class="lucky" id="r-lucky"></dl>
                </article>

                <div class="result-actions">
                    <button class="btn btn-x btn-big btn-block" id="btn-share" type="button">𝕏 ${t.share}</button>
                    <div class="row2">
                        <button class="btn btn-ghost" id="btn-image" type="button">${t.saveImage}</button>
                        <button class="btn btn-ghost" id="btn-again" type="button">${t.retry}</button>
                    </div>
                </div>

                <section class="collection">
                    <h3>${t.found} <span id="c-count"></span></h3>
                    <p class="section-note">${t.foundNote}</p>
                    <ul class="c-grid" id="c-grid"></ul>
                </section>
            </div>
        </section>`,
    result: (t, id) => ({ title: t.types[id].title, lead: t.types[id].lead })
};
