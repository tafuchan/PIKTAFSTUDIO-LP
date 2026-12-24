/* 廊下: ガラス戸がしまり、裏の文字に大よろこび → お皿の絵に見とれる → 青い扉へ */
import * as THREE from 'three';
import { V, doors, him, calm, glad, invite } from './stage.js';
let F, N, app, room;
const eye = () => app.camera.position, see = (x, y, p, eyeH = 1.57) => ({ x, z: -y, eye: eyeH, ...app.me.lookAt.call({ x, z: -y, eye: eyeH }, p) });
/* 目の前にあるか（ふり向くとちゅうは、手のマークを出さない） */
const ahead = (p) => { const m = app.me, dx = p.x - m.x, dz = p.z - m.z; return (-Math.sin(m.yaw) * dx - Math.cos(m.yaw) * dz) > Math.hypot(dx, dz) * .90; };

export default {
    exitX: 0, next: 'mirror', floor: 'tile', mark: { x: .92, y: 1.20, yaw: 200 }, entry: { pos: [.05, 1.95], yaw: 0, pitch: -2 }, shutAfter: .75,
    probes: [[0, 1.2], [.6, 1.0], [0, 3], [.4, 4.4], [-.5, 5.1]], key: { x: -1.5, y: 2.4, h: 1.95, c: '#ffe6c4', i: 2.4 },
    async setup(a, r) {
        app = a; room = r; N = r.node; F = { demo: 0, back: 0, called: false, shut: false, tok: 0 };
        const T = doors(app, room, { front: [{ n: 'door_next' }], back: [{ n: 'door_prev_L' }, { n: 'door_prev_R', dir: -1 }], note: 'hall_note', backtext: ['hall_backtext_L', 'hall_backtext_R'], isOpen: () => true, openSec: 1.3, wide: 1.62, shutW: .8, onBack: backAgain });
        r.targets.push({ nodes: [N.door_next], swipe: T.front.swipe, use: () => room.push() }, { nodes: [N.hall_picture], stop: () => see(-.95, 2.45, V(.72, 4.65, 1.56)), face: true, use() { F.saw = true; app.audio.clink(.8); } }, T.back);
        N.hall_outside.visible = false; F.wall = r.root.children.find((o) => o.userData.pass && o.position.z === .55);      // うしろの暗い板は、外の絵をかくすので使わない
    },
    peek() { N.hall_outside.visible = false; },
    enter() { room.arrive(); room.sun.value = room.lamp.value = 1; const g = app.gent; g.emote({ smile: 1 }); app.audio.set('wind', .09, 420); },
    /* 戸がしまると、外の風の音がふっと消える */
    async shut() { await room.shut(); app.audio.set('wind', 0, 240); F.shut = true; },
    start() { scene(); },
    demo: () => !!F.demo, canTurn: () => F.pic,
    greet() { if (F.demo || app.gent.path) return; const g = app.gent; g.look = eye; g.faceTo(app.me.x, app.me.z); g.say(.6); app.audio.voice('C', 'ささ'); glad(app); },
    goal() { return F.called ? { label: 'door', at: V(-.02, 5.95, 1.25), t: room.targets[0] } : F.pic && !(app.me.tw && !ahead(V(1.24, 4.45, 1.78))) ? { label: 'see', at: V(1.24, 4.45, 1.78), t: room.targets[1] } : null; },
    update(a, r, dt, t) {
        room.dark(); const out = !(app.prev && app.prev.root.visible); N.hall_outside.visible = out && app.room === room; if (F.wall) F.wall.visible = false;
        const L = N.hall_lamp; L.rotation.z = Math.sin(t * .9) * .016; L.rotation.x = Math.sin(t * .7 + 1) * .013; r.lamp.value = 1 + Math.sin(t * 2.1) * .012;
    }
};
/* 閉まったガラス戸を何度も押す人は、先の青い扉のほうへ向きなおらせる（戸の前で足ぶみにならないように） */
async function backAgain(pull) {
    if (pull || F.back++ < 1) return false; app.grab(); app.audio.voice('C', 'ささ'); app.gent.say(.4); await app.me.glide(see(-.30, 2.0, V(.15, 6, 1.45)), 1.0); app.free(); return true;
}
/* 紳士の芝居。どこで進んでも（とばす・扉へ行く）こわれないよう、番号で続きをたしかめる */
async function scene() {
    const g = app.gent, my = ++F.tok, ok = () => my === F.tok && !app.passing, p = new THREE.Vector3(), text = V(0, -.05, 1.46), spot = (x, y, z) => () => g.root.localToWorld(p.set(x, y, z)); F.demo = 1; app.follow = null; if (!app.prev && !F.shut) room.script.shut();
    // ふり返ると、しまった戸の裏に金の文字
    app.grab(); g.look = text; g.speed = 1.1; const closed = async (n) => { for (let i = 0; i < n && !F.shut; i++) await app.wait(.1); }; closed(20).then(() => ok() && g.walkTo(.90, .84)).then(() => { if (ok()) g.faceTo(-.3, .2); }); await app.me.glide(see(.05, 3.50, V(.30, 0, 1.34)), 1.05); app.free(); if (!ok()) return; app.ui.read('ことに肥ったお方や若いお方は、大歓迎いたします');
    g.ik.L = { at: () => g.world('armL').lerp(text, .5 / g.world('armL', p).distanceTo(text)), down: -1 }; await app.wait(.45); if (!ok()) return;
    g.look = eye; g.faceTo(app.me.x, app.me.z); g.ik.L = null; g.jump(.05); app.ui.line('hall.back_read'); g.say(1.8); glad(app, 2.4); await app.wait(.9); if (!ok()) return;
    // おなかをぽんぽん
    g.ik.R = { at: () => spot(-.03, 1.00, .23 + Math.max(0, Math.sin(g.t * 9)) * .10)(), out: 1.1, down: -.3 }; for (let i = 0; i < 2; i++) { app.audio.puff(210, 1.2, .10, .22); await app.wait(.6); } if (!ok()) return; g.ik.R = null; app.ui.line('hall.back_read2');
    // お皿の絵の前で、足が止まる。ここからは自由に動ける（目線は先に絵のほうへ。紳士があとから入ってくる）
    F.demo = 0; F.pic = true; g.look = null; g.speed = 1.7; app.me.glide(see(-.95, 2.05, V(.75, 4.40, 1.50)), 1.25); await g.walkTo(.80, 2.3); if (!ok()) return; g.look = V(1.24, 4.45, 1.9); await g.walkTo(.28, 4.72); if (!ok()) return; await Promise.race([g.faceTo(1.24, -4.50), app.wait(.35)]); if (!ok()) return;
    calm(); g.emote({ joy: 1 }); g.extra = (add) => { add('hips', .06); add('spine', .10); add('neck', .08); add('head', 0, 0, Math.sin(g.t * 2) * .06); }; g.ik.L = g.ik.R = null; g.ik.R = { at: spot(-.05, 1.02, .22), out: 1.1, down: -.3 }; app.audio.lick(); await app.wait(1.1); for (let i = 0; i < 30 && !F.saw && ok(); i++) await app.wait(.1); if (!ok()) return;
    // われに返って、青い扉の貼り紙を読む
    F.called = true; g.extra = null; g.ik.R = null; g.emote({ smile: 1 }); app.follow = null; g.speed = 1.1; g.look = V(0, 6, 1.56); await g.walkTo(.62, 5.10); if (!ok()) return; await Promise.race([g.faceTo(.05, -6.2), app.wait(.8)]); if (!ok()) return; app.ui.line('hall.door'); g.say(1.6); g.extra = (add) => add('head', 0, 0, .12); await app.wait(1.7); if (!ok()) return; g.extra = null; invite(app, .76, 4.95);
}
