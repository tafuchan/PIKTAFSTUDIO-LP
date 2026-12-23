/* 日本語を文節の切れ目だけで折り返させる。切ってよい所に <wbr> を入れ、CSS の .ph（keep-all）と組で使う。
   iPhone の Safari には自動で文節を見分ける指定がないので、書き出すときに済ませておく */
const M = require('./vendor/budoux-ja.js');
const KEEP = ['したがうか', '何の年', 'すぐ遊べる無料ゲーム', '運勢診断'];   // 途中で切りたくない言葉
const CUT = ['スマホ|アプリ', 'ホラー耐性|チェック'];   // 長くて1行に入らないときに切ってよい所
const W = [['UW1', -3, 1], ['UW2', -2, 1], ['UW3', -1, 1], ['UW4', 0, 1], ['UW5', 1, 1], ['UW6', 2, 1], ['BW1', -2, 2], ['BW2', -1, 2], ['BW3', 0, 2], ['TW1', -3, 3], ['TW2', -2, 3], ['TW3', -1, 3], ['TW4', 0, 3]];
const BASE = -Object.values(M).reduce((s, g) => s + Object.values(g).reduce((a, b) => a + b, 0), 0) / 2;

function split(text) {
    const cut = [];
    for (let i = 1; i < text.length; i++) {
        const score = W.reduce((s, [k, at, n]) => { const a = i + at, w = text.slice(a, a + n); return s + (a >= 0 && w.length === n && M[k] && M[k][w] || 0); }, BASE);
        if (score > 0) cut.push(i);
    }
    CUT.forEach((w) => { const [a, b] = w.split('|'); for (const m of text.matchAll(new RegExp(a + b, 'g'))) cut.push(m.index + a.length); });
    const no = KEEP.flatMap((w) => [...text.matchAll(new RegExp(w, 'g'))].map((m) => [m.index, m.index + w.length]));
    const ok = cut.filter((i) => !no.some(([a, b]) => i > a && i < b) && !/[「『（【]/.test(text[i - 1]) && !/[」』）】、。？！?!]/.test(text[i]));
    return [0, ...new Set(ok)].sort((a, b) => a - b).map((a, i, all) => text.slice(a, all[i + 1]));
}
/* 文ごとに箱を分け、文の途中より先に文の切れ目で折る。ja 以外は文の区切りだけ */
function phrase(text, lang, esc) {
    const sentences = text.match(/.+?(?:[。？！?!.](?=\s|$|[^\d」）])\s*|$)/g).filter(Boolean).map((s) => s.trim());
    const mark = (s) => (lang === 'ja' ? split(s).map(esc).join('<wbr>').replace(/）(?!<|$)/g, '）\u2060') : esc(s));
    return sentences.length < 2 ? mark(text) : sentences.map((s) => `<span class="st">${mark(s)}</span>`).join(lang === 'ja' ? '' : ' ');
}
module.exports = { split, phrase };
