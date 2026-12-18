# Round Seven

A seven-segment watchface for **Pebble Round 2** (Gabbro, 260 × 260) by [nmunen](https://github.com/nmunen).

| Lime | Purple | White · steps off |
| --- | --- | --- |
| ![Black background with lime accents](pulse-round/Round-Seven-store-v1.11.6/gabbro_01_lime.png) | ![Black background with purple accents](pulse-round/Round-Seven-store-v1.11.6/gabbro_02_purple.png) | ![White background with steps hidden and a low battery](pulse-round/Round-Seven-store-v1.11.6/gabbro_05_white_low_battery.png) |

The watchface follows the watch’s 12- or 24-hour setting. The digits stay in fixed positions around the center colon. The ten-segment bar below the time shows battery charge and turns orange at 20% or less. The screenshots use simulated step counts and battery levels.

## Customize

Open Round Seven’s settings in the Pebble mobile app. Choose a black or white background and one of seven accents, including monochrome. Toggle the outer ring independently of the step count. Set a top label of up to 10 printable ASCII characters or leave it blank. The optional step count comes from Pebble Health and stays on the watch.

The settings page supports English and Japanese. Use the language button to switch without losing edits.

## Build and test

Install the [Pebble SDK](https://developer.repebble.com/sdk/) and Node.js. Version 1.11.6 was built with SDK 4.44. The project is in the original `pulse-round` directory.

```sh
cd pulse-round
node tests/settings.cjs
pebble build
pebble install --emulator gabbro
```

The build produces `build/round-seven.pbw`.

## 日本語

Pebble Round 2 専用のデジタル文字盤です。背景は黒と白、アクセントはモノクロを含む7色から選べます。外周リングは設定でオン・オフを切り替えられます。時刻の下にある10分割のバーは電池残量が20%以下になるとオレンジ色に変わります。

スマホの Pebble アプリから Round Seven の設定を開き、上部の文字や歩数表示を変更して「時計に保存」を押してください。上部の文字は半角英数字・記号で10文字まで設定でき、空欄にすると非表示になります。
