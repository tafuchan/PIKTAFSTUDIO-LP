/* 画面の文字とボタン */
import { LINES, UI, ENDS } from './text.js';
import { audio } from './audio.js';
const $ = (s) => document.querySelector(s);
let capTimer = 0, capToken = 0;
export const ui = {
    /* せりふ。valid() が false になったら捨てる */
    async line(id, { valid = () => true, wait = 0 } = {}) {
        const my = ++capToken; if (wait) await new Promise((r) => setTimeout(r, wait)); if (my !== capToken || !valid()) return;
        const [who, text] = LINES[id], el = $('#cap'), rows = text.split('／'), plain = rows.join('');
        el.className = 'cap ' + who; el.textContent = ''; rows.forEach((r) => { const s = document.createElement('span'); s.textContent = r; el.append(s); });
        el.hidden = false; void el.offsetWidth; el.classList.add('on'); audio.voice(who, plain);
        clearTimeout(capTimer); const ms = 1200 + 70 * plain.length;
        return new Promise((r) => { capTimer = setTimeout(() => { if (my === capToken) { el.classList.remove('on'); setTimeout(() => { if (my === capToken) el.hidden = true; }, 260); } r(); }, ms); });
    },
    hush() { capToken++; $('#cap').classList.remove('on'); },
    /* 右下のボタン: turn / back / skip / none */
    button(mode) { const b = $('#turn'); if (b.dataset.mode === mode) return; b.dataset.mode = mode; if (UI[mode]) b.querySelector('b').textContent = UI[mode]; },
    /* 手のマーク。g = { m: 'tap'|'down'|'side', x, y, side: 'l'|'r'|'', label } */
    hand(g) {
        const h = $('#hand'); if (!g) { h.classList.remove('on'); return; } const k = g.m + g.label; h.hidden = false;
        if (h.dataset.k !== k) { h.dataset.k = k; h.dataset.m = g.m; const b = h.querySelector('b'); b.hidden = g.m !== 'tap'; b.textContent = UI[g.label] || ''; h.bw = b.offsetWidth; }
        const bl = h.querySelector('b'); if (g.side || g.m !== 'tap') bl.style.left = ''; else bl.style.left = Math.max(10 + h.bw / 2, Math.min(innerWidth - 10 - h.bw / 2, g.x + 8)) - g.x + 'px';
        const c = $('#cap'); if (g.m === 'tap' && c.classList.contains('on') && !c.classList.contains('up')) { const r = c.getBoundingClientRect(), l = g.x + 8 - h.bw / 2; if (r.top < g.y + 106 && r.bottom > g.y - 4 && r.left < Math.max(g.x + 40, l + h.bw) && r.right > Math.min(g.x - 20, l)) c.classList.add('up'); }
        h.classList.toggle('l', g.side === 'l'); h.classList.toggle('r', g.side === 'r'); h.style.transform = `translate(${g.x.toFixed(1)}px,${g.y.toFixed(1)}px)`; h.classList.add('on');
    },
    /* やること（こすり方と、あと何回） */
    todo(label, n, of) {
        const e = $('#todo'), k = label + n; if (e.dataset.k === k) return; e.dataset.k = k; e.hidden = !label; if (!label) return;
        const b = e.querySelector('b'); if (b.textContent !== UI[label]) { b.textContent = UI[label]; ui.read(UI[label]); } e.querySelector('span').replaceChildren(...Array.from({ length: of }, (_, i) => { const d = document.createElement('i'); if (i < n) d.className = 'd'; return d; }));
    },
    ripple(x, y) { const r = document.createElement('div'); r.className = 'rip'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.append(r); setTimeout(() => r.remove(), 500); },
    /* 結果の紙。場面はうしろで動きつづける */
    result(id, doors, again) {
        const f = $('#fin'), [t, one] = ENDS[id]; let seen = [id]; try { seen = [...new Set([...JSON.parse(localStorage.getItem('chumon.ends') || '[]'), id])]; localStorage.setItem('chumon.ends', JSON.stringify(seen)); } catch (e) { /* 保存できない環境 */ }
        f.querySelector('h2').textContent = t; f.querySelector('.one').textContent = one; f.querySelector('.n').textContent = `${UI.found} ${seen.filter((k) => ENDS[k]).length} / ${Object.keys(ENDS).length}`;
        f.querySelector('.doors').replaceChildren(...Array.from({ length: 7 }, (_, i) => { const d = document.createElement('li'); if (i < doors) d.className = 'd'; return d; }));
        const url = 'https://piktaf-studio.com/play/chumon/', a = $('#post'); a.textContent = UI.post; a.href = 'https://x.com/intent/post?text=' + encodeURIComponent(`山奥の西洋料理店に入った。\n結果は「${t}」\n\n#注文の多い料理店`) + '&url=' + encodeURIComponent(url);
        const b = $('#again'); b.textContent = UI.again; b.onclick = () => { f.classList.remove('on'); document.body.classList.remove('fin'); setTimeout(() => { f.hidden = true; }, 900); again(); };
        f.hidden = false; void f.offsetWidth; f.classList.add('on'); document.body.classList.add('fin'); setTimeout(() => a.focus({ preventScroll: true }), 950);
        window.gtag && window.gtag('event', 'game_result', { game: 'chumon', result: id });
    },
    say(label) { ui.read(UI[label] || ''); },
    glow(v) { $('#turn').classList.toggle('glow', v); },
    show(id, v = true) { $(id).hidden = !v; },
    read(text) { $('#live').textContent = text.split('／').join(''); }
};
