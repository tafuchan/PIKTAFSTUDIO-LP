/* デッキコード（DG1.<リーダースキル>.<カードの番号を小さい順に、差で詰めたもの>）。アプリの __battleDeckCode.encode / decode と同じ形
   ゲーム側（play/dot-battle/game.js）で読むのは decodeDeck だけ */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function encodeDeck(ids, powerId) {
    const bytes = [];
    let prev = 0, acc = 0, bits = 0, out = '';
    for (const id of [...ids].sort((a, b) => a - b)) {
        let d = id - prev;
        for (prev = id; d >= 128; d = Math.floor(d / 128)) bytes.push(d % 128 + 128);
        bytes.push(d);
    }
    for (const b of bytes) {
        acc = acc << 8 | b; bits += 8;
        while (bits >= 6) { bits -= 6; out += B64[acc >> bits & 63]; }
        acc &= (1 << bits) - 1;
    }
    return `DG1.${powerId || 'none'}.${out}${bits ? B64[acc << (6 - bits) & 63] : ''}`;
}

export function decodeDeck(code) {
    const [head, powerId, body] = String(code).split('.'), ids = [];
    if (head !== 'DG1' || !body) return null;
    let acc = 0, bits = 0, d = 0, scale = 1, id = 0;
    for (const ch of body) {
        const v = B64.indexOf(ch);
        if (v < 0) return null;
        acc = (acc << 6 | v) & 0xffff; bits += 6;
        if (bits < 8) continue;
        bits -= 8;
        const b = acc >> bits & 255;
        d += b % 128 * scale; scale *= 128;
        if (b < 128) { ids.push(id += d); d = 0; scale = 1; }
    }
    return { ids, powerId };
}
