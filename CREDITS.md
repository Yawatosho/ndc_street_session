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
