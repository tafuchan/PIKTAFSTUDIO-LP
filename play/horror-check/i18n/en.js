/* ホラー耐性チェック：英語の文言（ゲーム本体と tools/build-site.js の両方が読む） */
(function (root, d) { if (typeof module !== 'undefined' && module.exports) module.exports = d; else root.PK_TEXT = d; })(this, {
    name: 'How Scared Are You?',
    headline: 'Can you get out<br>before it gets you?',
    lead: 'You wake up in a building you don’t know.<br>The exit is where the music box plays.',
    rules: [
        '<b>PC</b>: WASD to walk, Shift to run, drag to look around',
        '<b>Phone</b>: drag on the left to walk, on the right to look, and use the Run button',
        'Running leaves you out of breath, and it can hear your footsteps',
        'The way you escape decides your horror tolerance'
    ],
    note: 'This game has sound, and headphones make it better. There are no sudden loud noises and no heavy flashing.',
    start: 'Start', loading: 'Loading...', retry: 'Try again', share: 'Post my result',
    stage: 'Game screen', breath: 'Breath', run: 'Run', soundOn: 'Sound on', soundOff: 'Sound off',
    hint: 'The exit is where the music box plays.<br>...Those footsteps aren’t yours.',
    loadError: 'The game could not finish loading. Please reload the page.',
    noWebgl: 'This browser could not show 3D graphics. Please try another browser.',
    yourScore: 'Your horror tolerance',
    escaped: 'You made it out', caught: 'It got you...',
    stats: { time: 'Time', freeze: 'Time frozen in fear', deadEnds: 'Dead ends', panic: 'Panicked look-backs' },
    sec: '{n} s', times: '{n}',
    shareText: 'How Scared Are You?\nMy horror tolerance: {pct}% “{type}”\n{outcome}\n#HowScaredAreYou',
    shareEscaped: 'I got out alive in {sec} seconds. Can you?', shareCaught: 'It got me. Can you do better?',
    types: {
        hagane: { title: 'Nerves of Steel', lead: 'The footsteps get closer and you calmly pick the next corner. You’re the one who survives the movie.' },
        nigeashi: { title: 'All Legs, No Plan', lead: 'You run first and think later. Somehow it has always worked out.' },
        reisei: { title: 'Shaking but Smart', lead: 'You were terrified and still made the right calls. Everyone should stand behind you.' },
        kiseki: { title: 'Miracle Survivor', lead: 'You walked into dead end after dead end and still got out. You live on luck.' },
        oshii: { title: 'So Close', lead: 'The music box was just around the corner.' },
        gisei: { title: 'First to Go', lead: 'In a movie, you’d be gone before the title appears.' },
        okimono: { title: 'Human Statue', lead: 'When it gets scary, you freeze. Maybe it won’t notice you. It noticed you.' },
        panic: { title: 'Screaming Sprinter', lead: 'You ran at full speed and told it exactly where you were with every step.' }
    }
});
