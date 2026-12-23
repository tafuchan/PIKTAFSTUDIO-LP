# サイトの作り（site/）

トップ、ゲームのページ、結果の共有ページ、404、sitemap.xml、robots.txt は、すべて `node tools/build-site.js` が書き出す。
書き出された HTML（/index.html、/en/、/play/*/index.html、/play/*/r/ など）は**直接編集しない**。

| 直したいもの | 場所 |
|---|---|
| サイト名・X・言語の一覧・ゲームの並び順 | `site/config.js` |
| ボタンや見出しなど共通の文言（日英） | `site/ui.js` |
| アプリの紹介 | `site/apps.js` |
| ゲームの紹介文・検索用の題名・よくある質問・画面のHTML | `site/games/<slug>.js` |
| ゲームの中の文言（日英） | `play/<slug>/i18n/ja.js` `en.js` |
| ヘッダー・フッター・「ほかのゲーム」 | `site/layout.js` |
| 各ページの組み立て | `site/pages.js` |

## ゲームを足す手順
1. `play/<slug>/` にゲーム本体（game.js、style.css、img/thumb.jpg は文字なしの正方形800px）
2. `play/<slug>/i18n/ja.js` と `en.js`（同じ項目名。1つでも欠けるとビルドが止まる）。ゲーム側では `window.PK_TEXT` と `PK.t('項目', { n: 3 })`
3. `site/games/<slug>.js`（`horror-check.js` を写して直す）。英語がまだなら `langs: ['ja']` にすれば日本語だけ出る
4. `site/config.js` の `games` の先頭に slug を足す
5. 共有画像を `play/<slug>/og/main.jpg` と `og/<結果id>.jpg`、英語は `og/en/` に（1200x630）
6. `node tools/build-site.js` → `node tools/check-site.js`

URLの決まり：日本語は `/play/<slug>/`、ほかの言語は前に付けるだけ（`/en/play/<slug>/`）。slug と結果の id は訳さない。
画像・音・モデルは言語が違っても `/play/<slug>/…` の1か所だけに置くので、ゲームの中では必ず `/play/<slug>/` から始まる絶対パスで読む。
