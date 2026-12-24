/* 音。すべてその場で合成する（物の響き = 減衰する倍音の束、布・風 = 形を変えたノイズ） */
let C = null, out, bus, rev, revIn, noiseB, live = {}, muted = false, music = null;
const rnd = (a, b) => a + Math.random() * (b - a);
export const audio = {
    start() {
        if (C) { C.resume(); return; }
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
        C = new A(); out = C.createGain(); out.gain.value = muted ? 0 : .9;
        const lim = C.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 5; out.connect(lim); lim.connect(C.destination);
        bus = C.createGain(); bus.connect(out);
        rev = C.createConvolver(); revIn = C.createGain(); revIn.gain.value = .22; revIn.connect(rev); rev.connect(out); this.space(.35, .3);
        noiseB = C.createBuffer(1, C.sampleRate * 4, C.sampleRate); const d = noiseB.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .0299; b1 = .985 * b1 + w * .0325; b2 = .95 * b2 + w * .0489; d[i] = (b0 + b1 + b2 + w * .05) * 1.6; }
        // 続く音
        live.wind = this.loop(260, .8, 'bandpass'); live.brush = this.loop(3400, .7, 'bandpass'); live.scrub = this.loop(900, .8, 'bandpass'); live.cream = this.loop(420, 3.2, 'bandpass');
        live.purr = this.purr(); live.lace = this.loop(1900, .5, 'bandpass');
    },
    pause(v) { if (C) (v ? C.suspend() : C.resume()).catch(() => { }); },
    mute(v) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : .9, C.currentTime, .05); },
    space(sec, wet) { if (!C) return; const n = Math.max(1, C.sampleRate * sec | 0), b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const w = (Math.random() * 2 - 1) * Math.exp(-5.5 * i / n); l += (w - l) * .45; d[i] = l; } } rev.buffer = b; revIn.gain.value = wet; },
    loop(f, q, type) { const s = C.createBufferSource(); s.buffer = noiseB; s.loop = true; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(bus); s.start(0, Math.random() * 3); return { b, g, f }; },
    set(n, vol, f) { const l = live[n]; if (!l) return; l.g.gain.setTargetAtTime(vol, C.currentTime, .04); if (f && l.b) l.b.frequency.setTargetAtTime(f, C.currentTime, .05); },
    purr() { // 25Hz で開いて閉じる、息つきの低いゴロゴロ
        const s = C.createBufferSource(); s.buffer = noiseB; s.loop = true; const b = C.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 210; const am = C.createGain(); am.gain.value = .45;
        const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 24.5; const og = C.createGain(); og.gain.value = .5; const os = C.createBiquadFilter(); os.type = 'lowpass'; os.frequency.value = 90; o.connect(os); os.connect(og); og.connect(am.gain);
        const br = C.createOscillator(); br.frequency.value = .36; const bg = C.createGain(); bg.gain.value = .28; const v = C.createGain(); v.gain.value = .72; br.connect(bg); bg.connect(v.gain);
        const g = C.createGain(); g.gain.value = 0; s.connect(b); b.connect(am); am.connect(v); v.connect(g); g.connect(bus); s.start(); o.start(); br.start(); return { g };
    },
    dest(pan = 0, wet = .5, at = 0) { const p = C.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(bus); const w = C.createGain(); w.gain.value = wet; p.connect(w); w.connect(revIn); return p; },
    /* 物をたたいた響き: partials=[[周波数,強さ,秒]...] */
    hit(partials, { vol = .3, pan = 0, wet = .5, click = .3, cf = 2500, when = 0, bend = 1 } = {}) {
        if (!C) return; const t = C.currentTime + when, d = this.dest(pan, wet);
        for (const [f, a, s] of partials) { const o = C.createOscillator(), g = C.createGain(); const ff = f * rnd(.985, 1.015); o.frequency.setValueAtTime(ff * bend, t); o.frequency.exponentialRampToValueAtTime(ff, t + .03); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * vol, t + .002); g.gain.exponentialRampToValueAtTime(1e-4, t + s); o.connect(g); g.connect(d); o.start(t); o.stop(t + s + .02); }
        if (click) this.puff(cf, 1, .03, vol * click, { pan, when, wet });
    },
    puff(f, q, s, vol, { pan = 0, when = 0, wet = .4, type = 'bandpass', to = 0, att = .004 } = {}) {
        if (!C) return; const t = C.currentTime + when, n = C.createBufferSource(); n.buffer = noiseB; const b = C.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + s); b.Q.value = q; const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(1e-4, t + s); n.connect(b); b.connect(g); g.connect(this.dest(pan, wet)); n.start(t, Math.random() * 3); n.stop(t + s + .05);
    },
    step(kind = 'tile', vol = 1) {
        if (kind === 'tile') { this.hit([[rnd(170, 190), .8, .09], [rnd(420, 470), .3, .05], [rnd(1250, 1400), .10, .03]], { vol: .13 * vol, click: 1.1, cf: rnd(1500, 2100), pan: rnd(-.12, .12) }); this.puff(rnd(700, 1000), .8, .07, .05 * vol, { when: .055 }); }
        else if (kind === 'bare') { this.hit([[120, .8, .06]], { vol: .12 * vol, click: 2, cf: 620 }); this.puff(1500, 1.2, .05, .05 * vol, { when: .04 }); }
        else if (kind === 'soil') { this.hit([[84, .8, .07]], { vol: .13 * vol, click: .8, cf: 420, wet: .1 }); this.puff(rnd(1500, 2600), .8, .11, .045 * vol, { when: .02, att: .03, wet: .05 }); }
        else this.hit([[110, .9, .10], [240, .4, .06]], { vol: .16 * vol, click: .8, cf: 800 });
    },
    knob() { this.hit([[1150, .3, .05], [2300, .2, .04], [3900, .1, .03]], { vol: .12, cf: 4200 }); this.hit([[760, .3, .04]], { vol: .1, when: .09 }); },
    rattle() { for (let i = 0; i < 5; i++) this.hit([[190, .8, .07], [510, .4, .04]], { vol: .2 * (1 - i * .13), when: i * .075 + rnd(0, .02), cf: 1500 }); },
    latch() { this.hit([[880, .5, .05], [1720, .3, .04], [3300, .2, .03]], { vol: .2, cf: 3600 }); this.hit([[240, .8, .09]], { vol: .2, when: .03 }); },
    creak(sec = 1.6) { if (!C) return; const t = C.currentTime, d = this.dest(0, .6); const o = C.createOscillator(); o.type = 'sawtooth'; const n = 26; for (let i = 0; i <= n; i++) o.frequency.linearRampToValueAtTime(62 + 50 * Math.sin(i / n * 3.1) + rnd(-9, 9), t + sec * i / n); const g = C.createGain(); g.gain.setValueAtTime(0, t); for (let i = 1; i < n; i++) g.gain.linearRampToValueAtTime(rnd(.01, .055) * Math.sin(i / n * 3.14), t + sec * i / n); g.gain.linearRampToValueAtTime(0, t + sec); for (const [f, q] of [[740, 9], [1330, 12], [2250, 10]]) { const b = C.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; o.connect(b); b.connect(g); } g.connect(d); o.start(t); o.stop(t + sec); },
    shut(w = 1) { this.hit([[72 / w ** .3, 1, .28 * w], [148, .6, .16], [330, .25, .08]], { vol: .55, wet: .9, click: .5, cf: 900 }); this.hit([[960, .4, .05], [2100, .2, .04]], { vol: .16, when: .06, cf: 3600 }); },
    gust() { if (!C) return; this.puff(240, .7, 2.4, .85, { to: 900, att: .5, wet: .5 }); this.puff(900, .9, 1.9, .4, { to: 2600, att: .45 }); for (let i = 0; i < 26; i++) this.puff(rnd(2600, 6000), 3, .05, rnd(.02, .07), { when: rnd(.2, 1.8), pan: rnd(-1, 1) }); },
    bit() { this.hit([[rnd(1700, 2400), .4, .04]], { vol: .06, cf: 5000 }); },
    clod() { this.hit([[130, .7, .07]], { vol: .14, cf: 500, click: 1.6 }); },
    wood(v = 1) { this.hit([[310, .7, .09], [690, .3, .05]], { vol: .22 * v, cf: 1600 }); },
    vanish() { if (!C) return; this.puff(5200, 1.4, 1.5, .12, { to: 260, att: .9, wet: 1 }); [1568, 1975, 2637, 3136].forEach((f, i) => this.hit([[f, .3, 1.3 - i * .15]], { vol: .035, when: i * .09, click: 0, wet: 1.4 })); },
    /* ---------- 物の音 ---------- */
    clink(p = 1) { this.hit([[2100 * p, .4, .35], [3420 * p, .25, .22], [5300 * p, .12, .12]], { vol: .11, cf: 6000 }); },
    coin() { for (let i = 0; i < 4; i++) this.hit([[rnd(3000, 4200), .3, .12], [rnd(5200, 6400), .2, .08]], { vol: .06, when: i * .05 + rnd(0, .03), cf: 6500 }); },
    round() { this.hit([[1480, .4, .10], [3150, .3, .07]], { vol: .10, cf: 4200 }); this.hit([[240, .5, .05]], { vol: .10, when: .02 }); },
    rifle() { this.wood(1.1); this.hit([[620, .5, .09], [1500, .3, .08], [2700, .15, .05]], { vol: .16, when: .05, cf: 3000 }); this.hit([[130, .8, .12]], { vol: .22, when: .02 }); },
    cloth(v = 1) { this.puff(1400, .6, .30, .09 * v, { to: 700, att: .06 }); this.puff(2600, .8, .18, .04 * v, { when: .10, att: .04 }); },
    boot() { this.hit([[105, .9, .10], [230, .4, .07]], { vol: .24, click: 1.0, cf: 700 }); },
    metal(v = 1) { this.hit([[92, .9, .35], [210, .6, .28], [468, .4, .22], [905, .25, .16]], { vol: .36 * v, wet: .9, click: .7, cf: 1400 }); },
    safeShut() { this.creak(.8); const w = .75; this.hit([[62, 1, .5], [140, .8, .4], [330, .5, .3], [740, .3, .22]], { vol: .55, when: w, wet: 1 }); this.puff(180, .7, .3, .3, { when: w }); },
    lockUp() { this.hit([[1250, .4, .05], [2600, .3, .04]], { vol: .18, cf: 4200 }); this.hit([[320, .9, .12], [880, .5, .10], [1900, .3, .07]], { vol: .30, when: .16, wet: .9, cf: 3200 }); this.hit([[110, .9, .18]], { vol: .3, when: .17 }); },
    squish(v = 1) { this.puff(rnd(320, 520), 2.6, .16, .20 * v, { to: rnd(700, 1000), att: .03, wet: .15 }); this.puff(rnd(1300, 1800), 2, .06, .05 * v, { when: .09, wet: .15 }); },
    lick() { this.puff(900, 3, .10, .12, { to: 1900, att: .02 }); this.hit([[540, .4, .06]], { vol: .08, when: .12, bend: .6 }); },
    drop(p = 1) { this.hit([[rnd(700, 900) * p, .5, .09]], { vol: .10, bend: .55, click: .1, wet: .7 }); },
    pour(sec = .7) { this.puff(1700, .8, sec, .13, { to: 1000, att: .08 }); for (let i = 0; i < 6; i++) this.hit([[rnd(500, 1000), .4, .07]], { vol: .06, bend: .5, when: rnd(.05, sec), click: 0 }); },
    sniff() { this.puff(2400, 1.4, .16, .10, { to: 3400, att: .08 }); this.puff(2400, 1.4, .18, .11, { to: 3600, att: .09, when: .26 }); },
    cork() { this.hit([[420, .9, .07]], { vol: .26, bend: .45, cf: 1800, click: .5 }); },
    lid() { this.hit([[880, .5, .20], [1960, .35, .16], [3350, .2, .10]], { vol: .16, cf: 3800 }); },
    salt(v = 1) { for (let i = 0; i < 5; i++) this.puff(rnd(4200, 7000), 1.6, .07, .06 * v, { when: i * .035, wet: .15, pan: rnd(-.4, .4) }); },
    plates(v = 1) { for (let i = 0; i < 12; i++) this.hit([[rnd(1500, 2900), .4, .10], [rnd(3300, 5200), .25, .07]], { vol: .07 * v, when: rnd(0, .9), pan: rnd(-1, 1), cf: 5000 }); },
    heart(v = 1) { this.hit([[56, 1, .16]], { vol: .5 * v, click: 0, wet: .1 }); this.hit([[50, 1, .18]], { vol: .36 * v, click: 0, when: .22, wet: .1 }); },
    eyeOpen() { this.hit([[196, .5, 1.6], [207, .5, 1.6], [311, .25, 1.2]], { vol: .16, click: 0, wet: 1.2 }); this.hit([[2489, .3, .9]], { vol: .04, click: 0, when: .05, wet: 1.2 }); },
    /* 犬がほえる / 猫のさけび */
    bark(v = 1, pan = 0) { if (!C) return; const t = C.currentTime + rnd(0, .03), d = this.dest(pan, .7), o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(190, t); o.frequency.linearRampToValueAtTime(330, t + .035); o.frequency.exponentialRampToValueAtTime(120, t + .20); const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55 * v, t + .02); g.gain.exponentialRampToValueAtTime(1e-4, t + .23); for (const [f, q, a] of [[620, 3, 1], [1150, 4, .7], [2300, 5, .3]]) { const b = C.createBiquadFilter(), h = C.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; h.gain.value = a; o.connect(b); b.connect(h); h.connect(g); } g.connect(d); o.start(t); o.stop(t + .26); this.puff(900, .9, .16, .25 * v, { pan }); },
    dogs(n = 6, v = 1) { for (let i = 0; i < n; i++) setTimeout(() => { this.bark(v * rnd(.7, 1), i % 2 ? .35 : -.35); }, i * 260 + rnd(0, 90)); },
    yowl(v = 1) { if (!C) return; const t = C.currentTime, s = 1.5, d = this.dest(.1, 1), o = C.createOscillator(), l = C.createOscillator(), lg = C.createGain(); l.frequency.value = 7; lg.gain.value = 14; l.connect(lg); lg.connect(o.frequency); o.type = 'sawtooth'; o.frequency.setValueAtTime(330, t); o.frequency.linearRampToValueAtTime(560, t + .4); o.frequency.linearRampToValueAtTime(420, t + 1.0); o.frequency.exponentialRampToValueAtTime(170, t + s); const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.40 * v, t + .12); g.gain.setValueAtTime(.40 * v, t + .9); g.gain.exponentialRampToValueAtTime(1e-4, t + s); for (const [f0, f1, q, a] of [[500, 900, 5, 1], [2100, 1200, 6, .6]]) { const b = C.createBiquadFilter(), h = C.createGain(); b.type = 'bandpass'; b.frequency.setValueAtTime(f0, t); b.frequency.linearRampToValueAtTime(f1, t + .6); b.Q.value = q; h.gain.value = a; o.connect(b); b.connect(h); h.connect(g); } g.connect(d); o.start(t); l.start(t); o.stop(t + s); l.stop(t + s); },
    burst() { this.shut(1.6); this.puff(700, .6, .5, .7, { to: 200 }); for (let i = 0; i < 9; i++) this.hit([[rnd(180, 700), .7, .08]], { vol: .22, when: rnd(0, .4), pan: rnd(-.8, .8), cf: 1800 }); },
    paper() { for (let i = 0; i < 9; i++) this.puff(rnd(2400, 5200), 1.6, .06, rnd(.05, .12), { when: i * .045 + rnd(0, .03), wet: .2 }); },
    fade(sec = 4) { if (!C) return; this.puff(420, .6, sec, .30, { to: 1500, att: sec * .5, wet: 1 }); [1175, 1568, 1976, 2349, 2637].forEach((f, i) => this.hit([[f, .3, 2]], { vol: .03, when: i * sec / 6, click: 0, wet: 1.4 })); },
    bell() { this.hit([[1318, .6, 2.6], [2640, .35, 1.8], [3960, .18, 1.1], [5400, .1, .6]], { vol: .20, wet: 1.1, cf: 6000 }); },
    /* 部屋ごとの曲のようす。進むほどやせて、少しずつ音がずれていく */
    mood(id) { const M = { field: [.30, 0, 'box'], hall: [.42, 0, 'box bass'], mirror: [.42, 0, 'box bass cello'], gun: [.42, 0, 'box bass cello'], safe: [.40, -6, 'box bass'], perfume: [.34, -22, 'box'], salt: [0, -45, ''], plate: [.22, -60, ''], end: [0, 0, ''] }[id]; if (!M) return; this.space(...({ field: [.12, .04], end: [.12, .04], hall: [.7, .32], plate: [1.6, .5], salt: [.8, .4] }[id] || [.35, .22])); this.set('wind', { field: .10, end: .12 }[id] ?? .015, { field: 420, end: 420 }[id] || 240); if (!music) return; music.detune = M[1]; music.stems = new Set(M[2].split(' ')); this.musicVol(M[0], 1.2); },
    voice(who, text) { // ことばではない、もごもごした声
        if (!C) return; const p = { C: [118, .25, 1], Y: [150, -.05, .8], N1: [205, .3, .6], N2: [172, -.3, .6] }[who]; if (!p) return; const d = this.dest(p[1], .35), n = Math.min(26, [...text].filter((c) => !'、。／…'.includes(c)).length); let t = C.currentTime + .05;
        for (let i = 0; i < n; i++) { const L = rnd(.055, .085), o = C.createOscillator(); o.type = 'sawtooth'; const f0 = p[0] * (1.12 - .24 * i / n) * rnd(.95, 1.06); o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * rnd(.94, 1.04), t + L); const v = [[320, 800], [520, 1050], [430, 1500], [300, 1900]][Math.random() * 4 | 0], g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.085 * p[2], t + .014); g.gain.linearRampToValueAtTime(0, t + L); for (const [q, a] of [[v[0], 1], [v[1], .35]]) { const b = C.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = q; b.Q.value = 5; const h = C.createGain(); h.gain.value = a; o.connect(b); b.connect(h); h.connect(g); } g.connect(d); o.start(t); o.stop(t + L + .01); t += L + rnd(.008, .03) + ('、。'.includes(text[i]) ? .14 : 0); }
    },
    /* 三拍子のオルゴール。voices を減らすと曲がやせていく */
    waltz({ vol = .5, detune = 0, stems = ['box', 'bass', 'cello'] } = {}) {
        if (!C) return; this.waltzStop(); const g = C.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(vol, C.currentTime, 1.2); g.connect(bus); const w = C.createGain(); w.gain.value = .5; g.connect(w); w.connect(revIn);
        const m = { g, on: true, i: 0, t: C.currentTime + .1, detune, stems: new Set(stems) }; music = m; const beat = 60 / 88;
        const mel = [[76, 2], [79, 1], [84, 3], [83, 1], [81, 1], [79, 1], [81, 3], [74, 2], [77, 1], [81, 3], [79, 1], [77, 1], [76, 1], [74, 3], [76, 2], [79, 1], [84, 3], [86, 1], [84, 1], [81, 1], [79, 3], [77, 1], [76, 1], [74, 1], [71, 2], [74, 1], [72, 3], [0, 3]];
        const ch = [[48, 64, 67], [48, 64, 67], [43, 62, 65], [41, 60, 65], [50, 65, 69], [50, 65, 69], [43, 62, 65], [43, 59, 65], [48, 64, 67], [48, 64, 67], [41, 60, 65], [48, 64, 67], [41, 60, 65], [43, 59, 65], [48, 64, 67], [48, 64, 67]];
        const ev = []; let b = 0; for (const [n, l] of mel) { if (n) ev.push([b, n, 'box', l]); b += l; } ch.forEach((c, i) => { ev.push([i * 3, c[0], 'bass', 2]); ev.push([i * 3 + 1, c[1], 'mid', 1], [i * 3 + 1, c[2], 'mid', 1], [i * 3 + 2, c[1], 'mid', 1], [i * 3 + 2, c[2], 'mid', 1]); if (i % 2 === 0) ev.push([i * 3, c[2] - 12, 'cello', 6]); }); ev.sort((x, y) => x[0] - y[0]);
        const hz = (n) => 440 * 2 ** ((n - 69 + m.detune / 100) / 12);
        const note = (t, n, k, l) => { const f = hz(n);
            if (k === 'box') for (const [r, a, s] of [[1, .16, 1.5], [2.01, .05, .7], [5.4, .022, .22]]) this.osc('sine', f * r, t, a, s, g);
            else if (k === 'mid' && m.stems.has('box')) this.osc('sine', f, t, .035, .45, g), this.osc('sine', f * 3, t, .006, .15, g);
            else if (k === 'bass' && m.stems.has('bass')) this.osc('triangle', f, t, .10, .7, g);
            else if (k === 'cello' && m.stems.has('cello')) this.pad(f, t, beat * l, .035, g); };
        const total = 48, tick = () => { if (!m.on) return; while (m.t < C.currentTime + .4) { const e = ev[m.i % ev.length], base = m.t0 ?? (m.t0 = m.t), loop = Math.floor(m.i / ev.length); const at = base + (loop * total + e[0]) * beat; if (at > C.currentTime + .4) break; if (at >= C.currentTime - .05) note(Math.max(at, C.currentTime), e[1], e[2], e[3]); m.i++; } m.timer = setTimeout(tick, 120); }; tick();
    },
    osc(type, f, t, a, s, g) { const o = C.createOscillator(), v = C.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(a, t + .004); v.gain.exponentialRampToValueAtTime(1e-4, t + s); o.connect(v); v.connect(g); o.start(t); o.stop(t + s); },
    pad(f, t, s, a, g) { const v = C.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(a, t + .5); v.gain.setValueAtTime(a, t + s - .5); v.gain.linearRampToValueAtTime(0, t + s); const b = C.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 700; for (const d of [-5, 4]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(b); o.start(t); o.stop(t + s); } b.connect(v); v.connect(g); },
    musicVol(v, tc = .3) { if (music) music.g.gain.setTargetAtTime(v, C.currentTime, tc); },
    waltzStop() { if (!music) return; music.on = false; clearTimeout(music.timer); const g = music.g; g.gain.setTargetAtTime(0, C.currentTime, .3); setTimeout(() => g.disconnect(), 2500); music = null; }
};
