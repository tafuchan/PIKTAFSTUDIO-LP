#!/usr/bin/env node
/* フォント「M PLUS Rounded 1c」を、サイトで使う字だけの小さなファイルに切り分ける（fonts/ と css/fonts.css、css/fonts-names.css を書き出す）
   ドットカードバトル体験版の枠は、アプリと同じドット文字「DotGothic16」で描く。その決まった文言の字だけのファイルも作る（fonts/dotgothic16-ui.woff2。読むのは play/dot-battle/style.css）
   css の中身が変わるとページに書く版（?v=）も変わるので、最後に build-site.js も動かす
   使い方: 文言やゲームを足したら、build-site.js のあとに  node tools/build-fonts.js（初回だけ tools で npm install）
           node tools/build-fonts.js --check   足りない字がないかだけ調べる（npm install はいらない） */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), C = require('../site/config.js');
const BASE = '基本の字';
const FAMILY = 'M PLUS Rounded 1c', FILE = 'mplus-rounded-1c', CSS = 'css/fonts.css', NAME_CSS = 'css/fonts-names.css', GLYPHS = 'fonts/glyphs.txt';
const WEIGHTS = { 400: '400Regular', 700: '700Bold', 800: '800ExtraBold', 900: '900Black' };
const NAME_WEIGHT = 800;        // 運勢診断で入力された名前を描く太さ。この太さだけ、残りの漢字も用意する（NAME_CSS。site/games の names が true のページだけが読む）
const BATTLE = 'play/dot-battle/app'; // 書き出したバトルの画面。サイトの文言としては数えない
const DOT = 'fonts/dotgothic16-ui.woff2', DOT_TTF = BATTLE + '/card_battle/DotGothic16-Regular.ttf'; // 元のファイル（約2MB）は対戦の画面が読む。カードの名前など、DOT に無い字はそれで出る
const at = (f) => path.join(ROOT, f), read = (f) => fs.readFileSync(at(f), 'utf8');

/* ---------- サイトで使っている字を集める ---------- */
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i));
const isJa = (c) => /[\u3000-\u30ff\u31f0-\u31ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef\u{20000}-\u{3ffff}]/u.test(c);
const code = (h) => String.fromCodePoint(parseInt(h, 16));
const ENTITY = { rarr: '→', larr: '←', hearts: '♥', star: '☆', starf: '★', check: '✓' };

// <head> とコメント以外。属性（alt や placeholder）の字も含む
const htmlText = (s) => s.slice(Math.max(0, s.indexOf('<body'))).replace(/<!--[\s\S]*?-->/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => code(h)).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, n) => ENTITY[n] || m);
const noComment = (s) => s.replace(/('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\[^]|[^`\\])*`)|\/\*[^]*?\*\/|(?<=^|\s)\/\/.*/gm, (m, quoted) => quoted || ''); // 引用符の中の // や /* は残す
const jsText = (s) => noComment(s).replace(/\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})/gi, (m, a, b) => code(a || b));
const cssText = (s) => (noComment(s).match(/content:[^;}]+/g) || []).join('').replace(/\\([0-9a-f]{4,6})\s?/gi, (m, h) => code(h));
const strings = (o) => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : []);
const walk = (d, re) => (d !== BATTLE && fs.existsSync(at(d)) ? fs.readdirSync(at(d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`, re) : re.test(e.name) ? [`${d}/${e.name}`] : [])) : []);

const top = (l) => l.prefix.slice(1) + (l.prefix && '/') + 'index.html';
const sitePages = () => C.locales.map((l) => ({ lang: l.code, files: [top(l), ...walk((l.prefix + '/play').slice(1), /\.html$/)].filter((f) => fs.existsSync(at(f))) }));

/* { latin, core, text } をそれぞれ「字 → 最初に見つけたファイル」の表で返す。同じ字は先の組にだけ入る */
function collect() {
    const set = { latin: new Map(), core: new Map(), text: new Map() }, done = new Set();
    const add = (to, chars, from) => { for (const c of chars) if (c >= ' ' && c !== '\x7f' && !done.has(c)) { done.add(c); set[to].set(c, from); } };
    const main = C.defaultLang, pages = sitePages();
    // ページが読み込む js と css の文字列も画面に出る
    const parts = (files) => files.flatMap((f) => {
        const h = read(f), refs = [...h.matchAll(/(?:src|href)="\/([^"?]+\.(?:js|css))["?]/g)].map((m) => m[1]).filter((r) => r !== CSS && r !== NAME_CSS && fs.existsSync(at(r)));
        return [[f, htmlText(h)], ...refs.map((r) => [r, null])];
    });
    const seen = {}, load = ([f, s]) => [f, s || (seen[f] = seen[f] || (f.endsWith('.css') ? cssText : jsText)(read(f)))];

    // 1. latin：英数字とよく使う記号、英語のページに出る記号（css の content は言語に関係なく出る）、言語の切り替えに出る「日本語」
    add('latin', [...span(0x20, 0x7e), ...span(0xa0, 0xff), ...'‐‑‒–—―‘’‚“”„†‡•…‰′″‹›€™←↑→↓−'], BASE);
    add('latin', C.locales.map((l) => l.name).join(''), 'site/config.js');
    pages.filter((p) => p.lang !== main).forEach((p) => parts(p.files).map(load).forEach(([f, s]) => add('latin', f.endsWith('.css') ? s : [...s].filter((c) => !isJa(c)), f)));

    // 2. core：かなと約物、トップ・404（読み込む js の、Cookie の確認などの文も）・ヘッダー・フッター・ゲームのカード・アプリの一覧
    add('core', [...span(0x3000, 0x303f), ...span(0x3041, 0x3096), ...span(0x3099, 0x30ff), ...span(0xff01, 0xff0f), ...span(0xff1a, 0xff20), ...span(0xff3b, 0xff40), ...span(0xff5b, 0xff5e)], BASE);
    [top(C.locales.find((l) => l.code === main)), '404.html'].filter((f) => fs.existsSync(at(f))).forEach((f) => parts([f]).map(load).forEach(([g, s]) => add('core', s, g)));
    const ui = Object.entries(require('../site/ui.js')[main]).filter(([k]) => !k.startsWith('seo')).map(([, v]) => v);
    add('core', strings(ui).join(''), 'site/ui.js');
    add('core', strings(require('../site/apps.js').map((a) => a[main])).join(''), 'site/apps.js');
    C.games.forEach((s) => { const m = require(`../site/games/${s}.js`).meta[main] || {}; add('core', strings([m.title, m.catch, m.time]).join(''), `site/games/${s}.js`); });

    // 3. text：ほかのページとゲームの中の字
    pages.forEach((p) => parts(p.files).map(load).forEach(([f, s]) => add('text', s, f)));
    walk('play', /\.js$/).filter((f) => /\/i18n\/[\w-]+\.js$|\/results\.js$/.test(f)).forEach((f) => add('text', jsText(read(f)), f));
    return set;
}

/* 体験版の枠に出る、決まった文言の字（DOT に入れる）。「字 → 最初に見つけたファイル」の表 */
function collectDot() {
    const g = require('../site/games/dot-battle.js'), dir = `play/${g.slug}`, set = new Map();
    const add = (chars, from) => { for (const c of chars) if (c >= ' ' && c !== '\x7f' && !set.has(c)) set.set(c, from); };
    add(span(0x20, 0x7e), BASE);
    g.langs.forEach((l) => add(htmlText(g.frame(require(`../${dir}/i18n/${l}.js`), String, l)), `site/games/${g.slug}.js`));
    walk(dir, /\.(js|css)$/).forEach((f) => add((f.endsWith('.css') ? cssText : jsText)(read(f)), f));
    return set;
}

/* ---------- 字の一覧 ⇔ unicode-range ---------- */
function toRange(chars) {
    const n = [...chars].map((c) => c.codePointAt(0)).sort((a, b) => a - b), out = [];
    for (let i = 0, j; i < n.length; i = j + 1) { for (j = i; n[j + 1] === n[j] + 1;) j++; out.push('U+' + n[i].toString(16) + (j > i ? '-' + n[j].toString(16) : '')); }
    return out.join(',');
}
const fromRange = (s) => new Set([...s.matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/gi)].flatMap((m) => span(parseInt(m[1], 16), parseInt(m[2] || m[1], 16))));

/* GLYPHS に書いてある字。順に、M PLUS が持っている字、DotGothic16 が持っている字、DOT に入れた字 */
const glyphLists = () => read(GLYPHS).split('\n').filter((l) => l.startsWith('U+')).map(fromRange);

/* css に書いてある切り分けを読む */
const faces = () => [...(read(CSS) + read(NAME_CSS)).matchAll(/@font-face\s*\{([^}]+)\}/g)].map(([, b]) => ({
    weight: +b.match(/font-weight:\s*(\d+)/)[1], url: b.match(/url\(([^)]+)\)/)[1], chars: fromRange(b.match(/unicode-range:([^;}]+)/)[1])
}));
/* preload に書くURL。例 url('core', 900) → /fonts/mplus-rounded-1c-900-core.woff2?v=… */
const url = (slice, weight) => { const f = faces().find((x) => x.url.includes(`-${weight}-${slice}.`)); if (!f) throw new Error(`フォントがない ${slice} ${weight}`); return f.url; };

/* ---------- 点検 ---------- */
function check() {
    const errors = [], notes = [], again = '→ node tools/build-fonts.js で作り直す';
    if ([CSS, NAME_CSS, GLYPHS, DOT].some((f) => !fs.existsSync(at(f)))) return { errors: [`${CSS}、${NAME_CSS}、${GLYPHS}、${DOT} のどれかがない ${again}`], notes };
    const list = faces(), [has, dotHas, dotIn] = glyphLists(), use = collect(), dot = [...collectDot()];
    list.forEach((f) => { if (!fs.existsSync(at(f.url.slice(1).split('?')[0]))) errors.push(`${CSS}: ファイルがない ${f.url}`); });
    // preload は css と同じURLでないと2回読み込んでしまう
    sitePages().flatMap((p) => p.files).forEach((p) => { for (const [, u] of read(p).matchAll(/href="(\/fonts\/[^"]+\.woff2[^"]*)"/g)) if (!list.some((f) => f.url === u)) errors.push(`${p}: preload のURLが ${CSS} と違う ${u} → node tools/build-site.js で書き出し直す`); });
    const used = [...use.latin, ...use.core, ...use.text], miss = {};
    for (const w of Object.keys(WEIGHTS)) {
        const cover = new Set(list.filter((f) => f.weight === +w).flatMap((f) => [...f.chars]));
        used.forEach(([c, from]) => { if (has.has(c) && !cover.has(c)) (miss[c] = miss[c] || { from, w: [] }).w.push(w); });
    }
    const lack = (name, rows) => { if (rows.length) errors.push(`${name}に入れていない字が ${rows.length} 字ある ${again}\n` + rows.slice(0, 60).map(([c, x]) => `    ${c} U+${c.codePointAt(0).toString(16)}  ${x}`).join('\n')); };
    const none = (name, rows, h) => { const c = rows.filter(([c, from]) => from !== BASE && !h.has(c) && !/[\p{C}\p{Z}\p{M}]/u.test(c)).map(([c]) => c); if (c.length) notes.push(`${name}に無い字（端末のフォントで出る）: ` + c.join(' ')); };
    lack(FAMILY, Object.entries(miss).map(([c, x]) => [c, `太さ ${x.w.join('・')}  ${x.from}`]));
    lack(DOT, dot.filter(([c]) => dotHas.has(c) && !dotIn.has(c)));
    none(FAMILY, used, has);
    none('DotGothic16', dot, dotHas);
    const late = list.filter((f) => f.url.includes('-text.')).flatMap((f) => [...f.chars]).filter((c) => use.core.has(c));
    if (late.length) notes.push(`トップページの字が text に入っている（作り直すと軽くなる）: ${[...new Set(late)].join('')}`);
    return { errors, notes };
}

/* ---------- 名前に使う漢字（NAME_WEIGHT だけ） ----------
   切れ目は動かさない。ゲームを足しても、変わるのは新しく使った字を抜いたファイルだけになる */
const NAMES = [ // 日本の名字と名前に多い順。1行が1ファイル
    '美子奈紬橘昊絆恵香夏里菜真花太実佳彩一和音優田乃加未絵千紗由葉野咲智水江理衣華愛三鈴麻樹海佐小生那南希穂友枝明幸梨歩沙有清星貴弥望紀知桜光結珠帆莉大羽依世保川伊山藤井果早郎原高本村吉杏麗心志雅月李永春文木安松波玲中秋青夕島良口岡祐聖萌悠歌璃利季崎輝陽西谷森茉石織上成英亜映晴下弓翔長史央福七妃部佑林裕人坂来橋池渡金奏阿夢浦緒久前斉葵辺近遠風後斎綾平広琴桃之瑠笑純深礼見治也司百静柚羅仁代斗栄瑛可弘瑞朱秀喜瀬芳虹藍采正郁圭唯好怜眞矢絢舞雪宏朝澄砂詩昌泉直紅凛姫沢湖空楓泰馬二己昭蘭嘉新朋慧河渚耶芽介十惠武稀雄初章遥宮洋聡孝巳祈重颯内尚康敏浩琉叶晶稲隆万五元博恭涼茂亮今温架留紫都俊児哉晃碧健竹菊堀塚夫尾岩根相磨黒古地彦彰杉浅義翠苗蒼信冬土柴浜賀公勝戸晏朗東横汐淳片瞳笠篠荒菅関響飯丸場市庄栗滝紋胡萩詠須典垣堤',
    '塩増宅寧屋嵐工摩暖服柏桂桑榎樋沼溝熊玉窪笹細荻越辻酒鎌鬼柊流淑睦頭峰憂薫誠伸充妙寿紘誉霞冴敦澪登龍侑吾啓園天宇拓男行巴次汰繭輔靖京政楽穏遼令克寛廣甫吏基岐思惟樺祥諒伶則名律徳恩扇旭梓竜透逸飛魅乙以倖将幹憲緋若規鶴勇忠慎摘景潮賢來凌宙悦日暁櫻津玖稚耀蓮慶敬牧達馨修吹士布悟抄瑳凜剛哲崇征恋想愉潤照航郷順享八國宥嶋左彗慈於榮比洸澤濱瑶神維芙芹蛍豊邊雛駿髙鼓齊齋﨑亨善守富更朔潔皓立糸絹緑遙作力功卯向呼在尋弦徹楠槙矩範納耕茜蒔観謙道隼雫零六凪卓合嗣岬房梢汀琳白総蓉記逢陸雨霧円冷北匡壮斐暉暢榛殊毅民穗草虎起倫倭励厚呂宗宣微教昂昇柳椎歓法渓湧満球琢環稔至苺誌誓連邦魔黛丈似匠君周多奥妹始岳岸嵯幾快恒晋桐槇槻欣渉珂琥甲研禾篤縁繁色芸菓菖蔵衿要辰進鎮鐘顕仙倉出助右垂',
    '城寺巧年揮操数榊櫂淡珀畔盛瞬禎稜種窓素緩翼蝶詞誇雲靜魁鴻麿丹乘亀伯伴伽位余偉僚入兼准創吟国均塁壽夜奨孔学宜展建強忍息摂時曉末栖桧梅梶椋欧氷湊然煌爽畑畠癒益等米群育能脩臣苑茅藻親訓謡豪趣造遊醇銀間鮎鳩麟与且丘亘亞仲伍伎佃俵倹傑傳儀兄先兒具冨凱刀刈努勉動勘務勢勲匂升協及双叡句后呉味唱喬四圓坪埜埼堰堺塙壬壱奔妥婦學完家容實尊就峻嵩巌巨差已巽干庸廉延弾彌彪往徒悲愁憩手承把拙拳持掲描支整敵方昴曾會杜柿栃栞條植椛椰椿楢槌樫毎気求泳活浄添渋渕湘湯源準滋漣瀧火灯炎無燕爾牛猛猪率珊瑚申町疾皆皐省瞭示禅禮秦稗究竣童端筒節築粋紙紳紹経統継緯練考肇肖臼與舘舜舟芦茨菫萬落葛董蓬蔦薄藪衛覚角証誕諭譲貫資賜足路軍輪迅邪釜鉄鋭鋼錫錬録鍋鍬鎭鏡鑑開阪陵霊頼類駆駈駒騎魚鯨鱒鳥鳴鴨鵜麦黎齒𠮷',
    '絃穣笙碩磯祇祷禄竪竿筑箕簾粟紐戊戎捷撰播斯旦旺昏晄晟晦晨橙柑樟檀欅欄曙曝曳杖杭杵枇柘柾桔桶梁梛梧梯楊楚楯槍樽橿檎櫛暮燈珈皇猿燿燦爛牡犀璧瓜畝疋盟眸熙燎牙牟獅廻嶺巫帖幌庇庚庵廟弛彬徠忽恢恕悌惣愈蕾莱茄萠蕗薮蛭蟹蓑苫葭蕨莞蒲蕉薙薩裟袴蒙翡綸羚舷綜綴綺縞繋纏臥舵艶縄凰侃俣俥偲傭兎凧詢諄讃赳跳諏訪誼豹趙辿逞邑醍錦鎧閃隅鉢鎗鑓釘釣釈迦酉醐釉錘鍵阜鞍馳駕鳳鵬麒飼鷲鷺鮫鞆雁雀雉鞠韓頌饗鴎鶯鷹鹿麓鼎沫洵浬滉濤汝沃沓洲淀湛澗灸焔沖潟唄堯壕夙奎姪娃孟宋宕寅寓寵尭尖峨崚媛玟璇璨脇芝綱轟磐隈淵灘瓦砥萱薗迫貝郡霜餅鈎門兵曲漆畦紺翁蔭陶頓諸粕妻我床籠篭茸蜂羊苔鋳閑鴫鶉蘆芋葦葺薪藁尻'
];
const GROUP = 285;              // それ以外の第1・第2水準は、文字コード順にこの字数くらいで分ける（続きの字が多く、css が小さくなる）
const kuten = (a, b) => { const d = new TextDecoder('euc-jp'); return span(a, b).flatMap((k) => span(1, 94).map((t) => d.decode(Uint8Array.of(k.charCodeAt(0) + 160, t.charCodeAt(0) + 160)))).filter((c) => [...c].length === 1 && c !== '\ufffd').sort(); };
const split = (a, size) => { const k = Math.round(a.length / size), n = Math.ceil(a.length / k); return Array.from({ length: k }, (_, i) => a.slice(i * n, i * n + n)); };

function nameSlices(has, used) {
    const taken = new Set(used), pick = (list) => [...list].filter((c) => has.has(c) && !taken.has(c) && taken.add(c)), out = {};
    const inNames = new Set(NAMES.join('')), rest = kuten(16, 84).filter((c) => has.has(c) && !inNames.has(c)); // 16〜47区が第1水準、48〜84区が第2水準
    [...NAMES, ...split(rest, GROUP)].forEach((g, i) => { out['name' + String(i + 1).padStart(2, '0')] = pick(g); });
    out['name-latin'] = pick([...span(0x100, 0x24f), ...span(0x300, 0x52f), ...span(0x1e00, 0x1eff)]);       // Łukasz、Николай など
    out['name-symbol'] = pick([...span(0x2000, 0x2bff), ...span(0x31f0, 0x31ff), ...span(0x3400, 0x9fff), ...span(0xff00, 0xffef)]); // ☆♡、小さい「ㇱ」、水準の外の漢字、全角英数、半角カナ
    return out;
}

/* ---------- 書き出し ---------- */
function glyphs(ttf) { // フォントが持っている字（cmap の format 12）
    const n = ttf.readUInt16BE(4), rec = Array.from({ length: n }, (_, i) => 12 + i * 16).find((p) => ttf.toString('latin1', p, p + 4) === 'cmap');
    const cm = ttf.readUInt32BE(rec + 8), subs = Array.from({ length: ttf.readUInt16BE(cm + 2) }, (_, i) => cm + ttf.readUInt32BE(cm + 4 + i * 8 + 4));
    const t = subs.find((p) => ttf.readUInt16BE(p) === 12), out = new Set();
    for (let i = 0; i < ttf.readUInt32BE(t + 12); i++) { const p = t + 16 + i * 12; span(ttf.readUInt32BE(p), ttf.readUInt32BE(p + 4)).forEach((c) => out.add(c)); }
    return out;
}
async function build() {
    let subset, dir;
    if (!fs.existsSync(at(DOT_TTF))) { console.error(`${DOT_TTF} がない。先に  node tools/build-dot-battle.mjs  を実行してください`); process.exit(1); }
    try { subset = require('subset-font'); dir = path.dirname(require.resolve('@expo-google-fonts/m-plus-rounded-1c/package.json')); } catch (e) { console.error('先に  cd tools && npm install  を実行してください\n' + e.message); process.exit(1); }
    const ttf = Object.fromEntries(Object.entries(WEIGHTS).map(([w, n]) => [w, fs.readFileSync(path.join(dir, n, `MPLUSRounded1c_${n}.ttf`))]));
    const all = Object.values(ttf).map(glyphs), has = new Set([...all[0]].filter((c) => all.every((s) => s.has(c))));
    const use = collect(), base = Object.fromEntries(Object.entries(use).map(([k, m]) => [k, [...m.keys()].filter((c) => has.has(c))]));
    const names = nameSlices(has, Object.values(base).flat());
    fs.mkdirSync(at('fonts'), { recursive: true });
    const css = { [CSS]: [], [NAME_CSS]: [] }, keep = new Set([path.basename(DOT)]);
    const cut = (font, chars) => subset(font, chars.join(''), { targetFormat: 'woff2', keepFeatures: ['ccmp', 'liga', 'kern', 'mark', 'mkmk'], dropTables: ['vhea', 'vmtx'] });
    for (const w of Object.keys(WEIGHTS)) {
        let sum = 0;
        for (const [slice, chars] of Object.entries(+w === NAME_WEIGHT ? { ...base, ...names } : base)) {
            if (!chars.length) continue;
            const data = await cut(ttf[w], chars);
            const name = `${FILE}-${w}-${slice}.woff2`, v = require('crypto').createHash('sha256').update(data).digest('hex').slice(0, 8);
            fs.writeFileSync(at('fonts/' + name), data); keep.add(name); sum += data.length;
            css[slice in names ? NAME_CSS : CSS].push(`@font-face{font-family:'${FAMILY}';font-style:normal;font-weight:${w};font-display:swap;src:url(/fonts/${name}?v=${v}) format('woff2');unicode-range:${toRange(chars)}}`);
            console.log(`${name}  ${chars.length}字  ${(data.length / 1024).toFixed(1)}KB`);
        }
        console.log(`  太さ ${w} の合計 ${(sum / 1024).toFixed(0)}KB`);
    }
    const dotTtf = fs.readFileSync(at(DOT_TTF)), dotHas = glyphs(dotTtf), dotIn = [...collectDot().keys()].filter((c) => dotHas.has(c)), dotData = await cut(dotTtf, dotIn);
    fs.writeFileSync(at(DOT), dotData);
    console.log(`${path.basename(DOT)}  ${dotIn.length}字  ${(dotData.length / 1024).toFixed(1)}KB`);
    fs.readdirSync(at('fonts')).filter((f) => f.endsWith('.woff2') && !keep.has(f)).forEach((f) => fs.unlinkSync(at('fonts/' + f)));
    for (const [f, rules] of Object.entries(css)) fs.writeFileSync(at(f), `/* node tools/build-fonts.js が書き出したもの（直接編集しない）。フォントのライセンスは /fonts/OFL.txt */\n${rules.join('\n')}\n`);
    fs.writeFileSync(at(GLYPHS), ['# build-fonts.js --check が使う字の一覧。ページからは読まない', `# ${FAMILY} が持っている字`, toRange(has), '# DotGothic16 が持っている字', toRange(dotHas), `# そのうち ${path.basename(DOT)} に入れた字`, toRange(dotIn), ''].join('\n'));
    require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'build-site.js')], { stdio: 'inherit' });
}

function report() {
    const { errors, notes } = check();
    notes.forEach((n) => console.log('メモ: ' + n));
    if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
    console.log('フォントの字は足りています');
}
module.exports = { check, url };
if (require.main === module) (process.argv.includes('--check') ? Promise.resolve() : build()).then(report);
