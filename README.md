# Round Seven — Retro Digital Watchface for Pebble Round 2

Round Seven is a retro digital watchface by [nmunen](https://github.com/nmunen), designed for **Pebble Round 2**. Large seven-segment digits keep the time easy to read. Add your own logo, pick one of seven accent colors and see your daily steps and battery level at a glance.

**[Try the interactive watchface preview](https://nmunen.github.io/round-seven/)** · [Install from the Pebble Appstore](https://apps.repebble.com/9ba02e44625c45b98ac75cb3) · [日本語](#日本語)

| Seven colors | Custom logo | White · steps off |
| --- | --- | --- |
| ![Round Seven cycling through seven accent colors on Pebble Round 2](pulse-round/Round-Seven-store-v1.12.0/gabbro_01.gif) | ![Example custom logo in lime](pulse-round/Round-Seven-store-v1.12.0/gabbro_02_logo.png) | ![White background with steps hidden and a low battery](pulse-round/Round-Seven-store-v1.12.0/gabbro_05_white_low_battery.png) |

The watchface follows the watch’s 12- or 24-hour setting. The digits stay in fixed positions around the center colon. The ten-segment bar below the time shows battery charge and turns orange at 20% or less. The animation previews settings you select manually. The screenshots use simulated step counts and battery levels.

## Customize

Open Round Seven’s settings in the Pebble mobile app. Choose a black or white background and one of seven accents, including monochrome. Toggle the outer ring independently of the step count. Set a top label of up to 10 printable ASCII characters or leave it blank. The optional step count comes from Pebble Health and stays on the watch.

The settings page supports English and Japanese. Use the language button to switch without losing edits.

### Custom logo

Choose **Top display → Custom logo**. Select a PNG or JPEG up to 5 MB. A wide image with a transparent background works best. Adjust the threshold, choose light pixels for a light design on a dark background, then choose a color. Auto contrasts with the background. Tap **Save to watch**.

The phone converts the image to an 80 × 18 single-color mask locally. The phone and watch retain this mask when you switch to text or hide the label. To erase it, select **Remove logo and use text** and save. The winged 7 is a sample. File selection in the Pebble mobile app still needs testing on a physical phone.

## Build and test

Install the [Pebble SDK](https://developer.repebble.com/sdk/) and Node.js. Version 1.12.0 was built with SDK 4.44 for Gabbro (260 × 260). The project is in the original `pulse-round` directory.

```sh
cd pulse-round
node tests/settings.cjs
pebble build
pebble install --emulator gabbro
```

The build produces `build/round-seven.pbw`.

## 日本語

Round Seven は、Pebble Round 2 専用のレトロなデジタル文字盤です。大きな7セグ数字で時刻を表示し、日付・曜日・歩数・電池残量をひと目で確認できます。上部には自分のロゴや好きな文字を入れられます。

**[7色とカスタムロゴをサイトで試す](https://nmunen.github.io/round-seven/ja/)** · [Pebble公式ストアからインストール](https://apps.repebble.com/9ba02e44625c45b98ac75cb3)

背景は黒と白、アクセントはモノクロを含む7色から選べます。GIFは設定例で、色は手動で切り替えます。外周リングは設定でオン・オフを切り替えられます。時刻の下にある10分割のバーは電池残量が20%以下になるとオレンジ色に変わります。

スマホの Pebble アプリから Round Seven の設定を開き、上部の文字や歩数表示を変更して「時計に保存」を押してください。上部の文字は半角英数字・記号で10文字まで設定でき、空欄にすると非表示になります。

「上部の表示」から「カスタムロゴ」を選び、5MB以内のPNG・JPEGを指定できます。スマホ内で80×18ピクセルの単色画像に変換します。しきい値と色を調整して「時計に保存」を押してください。元画像は外部に送信しません。「自由テキスト」や「非表示」に切り替えてもロゴは残ります。消す場合は「ロゴを削除してテキストに戻す」を選んで保存してください。Pebbleアプリ内での画像選択は実機未確認です。
