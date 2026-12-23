/* 画面の文字とボタン */
import { LINES, UI } from './text.js';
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
        const h = $('#hand'); if (!g) { h.classList.remove('on'); return; } const k = g.m + g.label;
        if (h.dataset.k !== k) { h.dataset.k = k; h.dataset.m = g.m; const b = h.querySelector('b'); b.hidden = g.m !== 'tap'; b.textContent = UI[g.label] || ''; }
        h.hidden = false; h.classList.toggle('l', g.side === 'l'); h.classList.toggle('r', g.side === 'r'); h.style.transform = `translate(${g.x.toFixed(1)}px,${g.y.toFixed(1)}px)`; h.classList.add('on');
    },
    /* やること（こすり方と、あと何回） */
    todo(label, n, of) {
        const e = $('#todo'), k = label + n; if (e.dataset.k === k) return; e.dataset.k = k; e.hidden = !label; if (!label) return;
        const b = e.querySelector('b'); if (b.textContent !== UI[label]) { b.textContent = UI[label]; ui.read(UI[label]); } e.querySelector('span').replaceChildren(...Array.from({ length: of }, (_, i) => { const d = document.createElement('i'); if (i < n) d.className = 'd'; return d; }));
    },
    ripple(x, y) { const r = document.createElement('div'); r.className = 'rip'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.append(r); setTimeout(() => r.remove(), 500); },
    say(label) { ui.read(UI[label] || ''); },
    glow(v) { $('#turn').classList.toggle('glow', v); },
    show(id, v = true) { $(id).hidden = !v; },
    read(text) { $('#live').textContent = text.split('／').join(''); }
};
