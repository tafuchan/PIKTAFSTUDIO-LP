/* 筋書きのない部屋（作りかけの確認用）。扉はすぐ開く */
import { V, doors } from './stage.js';
export const blank = (id) => { let app, room; const twin = /^twin/.test(id); return {
    dir: twin ? 'mirror' : id, exitX: { gun: -.4, safe: .75 }[id] ?? (twin ? .6 : 0), next: twin && id !== 'twin3' ? 'twin' + (+(id[4] || 1) + 1) : null, mark: { x: .9, y: 3.0, yaw: 200 }, probes: [[0, 1.4], [0, 3.6]], key: { x: 0, y: 2.6, h: 2.6, c: '#ffd9b0', i: 0 },
    async setup(a, r) { app = a; room = r; const N = r.node, f = N.door_next ? [{ n: 'door_next' }] : [], b = N.door_prev ? [{ n: 'door_prev' }] : []; const T = doors(a, r, { front: f, back: b, note: twin ? 'mirror_note' : id + '_note', backtext: twin ? 'mirror_backtext' : id + '_backtext', isOpen: () => true }); if (f.length) r.targets.push(T.front); if (b.length) r.targets.push(T.back); },
    enter() { room.arrive(); }, shut: () => room.shut(), start() { }, update() { room.dark(); }, goal() { return app.nextId ? { label: 'door', at: V((this.exitX || 0) + .1, room.info.len - .05, 1.05), t: room.targets[0] } : null; }
}; };
