/* play/chumon をまとめる: node tools/chumon3d/build.mjs */
import esbuild from 'esbuild'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
const H = path.dirname(fileURLToPath(import.meta.url)), G = path.join(H, '../../play/chumon');
const T = JSON.parse(fs.readFileSync(path.join(H, 'text.json')));
fs.writeFileSync(path.join(G, 'src/text.js'), '/* 自動生成: tools/chumon3d/build.mjs（文言は原文どおり。text.json を直すこと） */\nexport const LINES = ' + JSON.stringify(Object.fromEntries(Object.entries(T.lines).map(([k, v]) => [k, [v.who, v.text]])), null, 1) + ';\nexport const SIGNS = ' + JSON.stringify(Object.fromEntries(Object.entries(T.signs).map(([k, v]) => [k, v.text])), null, 1) + ';\nexport const UI = ' + JSON.stringify(T.ui, null, 1) + ';\nexport const ENDS = ' + JSON.stringify(T.ends, null, 1) + ';\n');
const r = esbuild.buildSync({ entryPoints: [path.join(G, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2020', nodePaths: [path.join(H, '../node_modules')], outfile: path.join(G, 'game.js'), legalComments: 'none', metafile: true, banner: { js: '/* 注文の多い料理店 - PIKTAF STUDIO / three.js (MIT License) */' } });
// 使う文字だけのフォント
const txt = ['index.html', 'style.css', ...fs.readdirSync(path.join(G, 'src')).map((f) => 'src/' + f)].filter((f) => fs.existsSync(path.join(G, f))).map((f) => fs.readFileSync(path.join(G, f), 'utf8')).join('');
const ch = [...new Set(txt)].filter((c) => c >= ' ').join(''); fs.writeFileSync('/tmp/chumon_chars.txt', ch); fs.mkdirSync(path.join(G, 'fonts'), { recursive: true });
for (const f of ['KaiseiDecol-Bold', 'ZenMaruGothic-Medium', 'ZenMaruGothic-Bold']) execFileSync('pyftsubset', [path.join(H, 'fonts', f + '.ttf'), '--text-file=/tmp/chumon_chars.txt', '--flavor=woff2', '--output-file=' + path.join(G, 'fonts', f + '.woff2')]);
console.log('game.js', (fs.statSync(path.join(G, 'game.js')).size / 1024 | 0) + 'KB', fs.readdirSync(path.join(G, 'fonts')).map((f) => f + ' ' + (fs.statSync(path.join(G, 'fonts', f)).size / 1024 | 0) + 'KB').join(', '));
