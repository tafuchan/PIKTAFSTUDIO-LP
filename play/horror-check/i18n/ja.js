/* ホラー耐性チェック：日本語の文言（ゲーム本体と tools/build-site.js の両方が読む） */
(function (root, d) { if (typeof module !== 'undefined' && module.exports) module.exports = d; else root.PK_TEXT = d; })(this, {
    name: 'ホラー耐性チェック',
    headline: '化け物から、<br>逃げきれるか。',
    lead: '目が覚めると、知らない建物の中。<br>出口はオルゴールの鳴るほう。',
    rules: [
        '<b>PC</b>：WASD で歩く、Shift で走る、ドラッグで見回す',
        '<b>スマホ</b>：左側をドラッグで歩く、右側で見回す、「走る」ボタン',
        '走ると息が切れる。足音は、化け物にも聞こえる',
        '逃げ方から「ホラー耐性◯%」を判定'
    ],
    note: '音が出ます（イヤホン推奨）。急に大きな音が鳴ったり、画面が激しく点滅したりする演出はありません。',
    start: 'はじめる', loading: '読み込み中…', retry: 'もう一回', share: '結果をポストする',
    stage: 'ゲーム画面', breath: '息', run: '走る', soundOn: '音 ON', soundOff: '音 OFF',
    hint: 'オルゴールの音のほうに、出口がある。<br>……何かの足音もする。',
    loadError: '化け物の読み込みに失敗しました。再読み込みしてください',
    noWebgl: 'この端末のブラウザでは3Dを表示できませんでした。別のブラウザでお試しください。',
    yourScore: 'あなたのホラー耐性',
    escaped: '出口にたどり着いた', caught: 'つかまった…',
    stats: { time: 'かかった時間', freeze: '固まっていた時間', deadEnds: '行き止まり', panic: 'あわてて振り返った' },
    sec: '{n}秒', times: '{n}回',
    shareText: '【ホラー耐性チェック】\nホラー耐性 {pct}%「{type}」\n{outcome}\n#ホラー耐性チェック #ピクタフ',
    shareEscaped: '化け物から逃げきった（{sec}秒）', shareCaught: 'つかまった…',
    types: {
        hagane: { title: '鋼の心臓', lead: '足音が近づいても、迷わず次の角を選べる人。ホラー映画の生き残り役。' },
        nigeashi: { title: '逃げ足だけは一流', lead: '考えるより先に走る。だいたい何とかなってきた人生。' },
        reisei: { title: '震えながらも冷静', lead: '怖いものは怖い。でも判断はまちがえない。いちばん信用できるタイプ。' },
        kiseki: { title: '奇跡の生還者', lead: '行き止まりに何度も入ったのに、なぜか出られた。運で生きている。' },
        oshii: { title: 'あと一歩の人', lead: 'オルゴールの音は、もうすぐそこだった。' },
        gisei: { title: '最初の犠牲者', lead: '映画なら、タイトルが出る前にいなくなる役。' },
        okimono: { title: 'その場で置物', lead: '怖くなると固まる。見つからない作戦…だったはず。' },
        panic: { title: 'パニック全力疾走', lead: '叫びながら走って、足音で居場所を全部教えてしまう人。' }
    }
});
