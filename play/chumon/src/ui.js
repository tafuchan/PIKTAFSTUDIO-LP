/* 画面の文字とボタン */
import { LINES } from './text.js';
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
    turnLabel(mode) { const b = $('#turn'); b.dataset.mode = mode; b.querySelector('b').textContent = mode === 'back' ? 'はなれる' : 'ふりむく'; },
    glow(v) { $('#turn').classList.toggle('glow', v); },
    show(id, v = true) { $(id).hidden = !v; },
    read(text) { $('#live').textContent = text.split('／').join(''); }
};
