# Data & assets

NDC data: 日本図書館協会「NDCデータ（NDC8版および9版）」、NDC新訂9版のLinked Dataデータ。

- 配布元・利用条件: https://www.jla.or.jp/committees/bunrui/ndc-data/
- ダウンロード: https://www.jla.or.jp/wp/wp-content/uploads/2025/06/ndc9.zip
- ライセンス: CC BY（配布ページ表記。バージョン番号の指定なし）
- 取得日: 2026-12-02。ZIPのSHA-256は `src/data/ndc9.json` のmetadataに記録。
- 変更: 元データのMainClass / Division / Section型に基づき整数3桁までを抽出。上位リンクをたどり類・綱・目のモデルへ変換。表示番号を3桁に整形。初心者向けfamiliarフラグを追加。元データの主題表記は保持。
- 出題時に同一階層の番号・ラベルが重複する項目、長さ32文字超・角括弧を含む項目等を除外。階層の不足を推測補完しない。
- NDC10版のデータではありません。NDC新訂9版として画面内にも表示しています。

Character illustrations, key visual, BGM: user-provided project assets. Original source files are preserved outside `/game`. Publication rights for these supplied assets are not independently established by this implementation.

The ARCADE wordmark comes from the supplied concept art. The ARCADE forecourt illustration (`assets/backgrounds/forecourt.webp`) was created with OpenAI ImageGen. Other screens use the architectural illustration in `assets/backgrounds/library.svg`.

Original sound effects use a Web Audio drum kit, synthesized brass, vinyl gestures and dub siren. Correct-answer voices use the project’s supplied detective and librarian voice renders.

English display font: Barlow Condensed Black Italic, Copyright 2017 The Barlow Project Authors, SIL Open Font License 1.1. See `assets/fonts/OFL-BarlowCondensed.txt`.

Japanese font: system Hiragino / Yu Gothic / Meiryo. No third-party Japanese font file is redistributed.

Gear art: 14 original equipment illustrations created with OpenAI ImageGen, supplied as individual transparent WebP sprites in `assets/gear/`.

The five selectable arcade tracks are the supplied recordings “Play It Smart”, “Good to Go”, “Click Clack Make It Snap”, “On a Roll”, and “Keep It Movin'”.

<details><summary>Gear illustration prompts (OpenAI ImageGen)</summary>

A single original collectible item for a stylish Japanese street-fashion hip-hop anime arcade inventory. Square isolated transparent PNG sprite of SUBJECT. Pure contemporary 2D cel-shaded fashion illustration, confident warm charcoal ink silhouette, three-tone matte colors, warm ivory with acid lime and tangerine accents. Strong graphic three-quarter pose. One unbranded object only, centered entirely within frame at 82% size. Identifiable at thumbnail size. Deliberately clean edges, no added border or background, floor, shadow, characters, frame, captions or logos.

- `tablet` — a chunky electronic handheld tablet with lime corner bumpers and bright waveform on its screen
- `notebook` — spiral-bound warm ivory memo notebook, orange elastic band and simple hand painted ink spiral
- `compass` — an open antique brass pocket navigation compass with orange needle and sage lanyard
- `newspaper` — folded broadsheet newspaper with orange masthead stripe, dark abstract columns, city skyline print
- `lens` — large round detective magnifying glass with blue clear glass, orange wrapped handle, short lime cord
- `tool` — a compact tangerine handled utilitarian multitool with short pliers and flat screwdriver, no knife
- `tote` — a canvas grocery tote with two handles, offwhite cloth, lime bottom and fresh green leaves peeking out
- `phones` — padded over-ear DJ headphones, charcoal cups with lime groove rings and orange headband lining
- `dictionary` — an open small green pocket language dictionary in a V shape showing tiny abstract print columns and thumb index
- `paperback` — a closed orange Japanese paperback with black cat cover illustration, cream pages and a slim ribbon bookmark
- `watch` — a chunky digital wristwatch with lime LCD and orange strap looped behind
- `sneaker` — one orange and charcoal unbranded low top hip-hop sneaker with chunky ivory sole and acid-lime heel tab
- `cap` — a warm ivory baseball cap with tangerine brim and abstract charcoal lightning stitch on the crown
- `sling` — a black rectangular technical crossbody shoulder bag with a wide looping strap and orange outer pocket

</details>
