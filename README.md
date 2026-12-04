<div align="center">

# Funny Videounity — Web Edition

[![Funny Videounityの起動画面](docs/assets/landing.png)](https://kumi0708.github.io/FunnyVideounity-Web/)

**カメラから人物を切り抜き、撮影した瞬間の姿を手前へパタパタ倒すWebエフェクト。**

[日本語](README.md) ・ [English](README_EN.md)

[![GitHub Pages](https://img.shields.io/badge/PLAY-GitHub%20Pages-ff5a26?style=for-the-badge&logo=github)](https://kumi0708.github.io/FunnyVideounity-Web/)
[![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-f7df1e?style=for-the-badge&logo=javascript&logoColor=111)](app.js)
[![MediaPipe](https://img.shields.io/badge/AI-MediaPipe-00a7e1?style=for-the-badge&logo=google)](https://developers.google.com/mediapipe)

</div>

Unity版の [FunnyVideounity202406](https://github.com/kumi0708/FunnyVideounity202406) と、Qiita記事「[面白動画の仕組みを作っちゃお！](https://qiita.com/kumi0708/items/c77b5f5f0bcc6fa32ae2)」の仕組みをWebブラウザ向けに再構成しています。

## 特徴

- Webカメラの映像をリアルタイム表示
- AIによる人物領域の切り抜き
- 生成された瞬間の人物を静止画として保存
- 静止画レイヤーが画面の手前へ倒れる3Dアニメーション
- 生成間隔、回転速度、切り抜き強度をリアルタイム調整
- 顔付近の簡易モザイク表示
- カメラを使わずに動きを確認できるデモモード
- PC・スマートフォンの画面サイズに対応

## スクリーンショット

<table>
  <tr>
    <td width="50%"><img src="docs/assets/demo.png" alt="人物レイヤーが倒れるデモ画面"></td>
    <td width="50%"><img src="docs/assets/settings.png" alt="エフェクトの設定パネル"></td>
  </tr>
  <tr>
    <td align="center"><b>パタパタする人物スナップショット</b></td>
    <td align="center"><b>リアルタイム設定パネル</b></td>
  </tr>
</table>

## 処理の流れ

[![Funny Videounityの技術構成図](docs/assets/architecture.png)](docs/assets/architecture.svg)

### カメラ映像の取得

`navigator.mediaDevices.getUserMedia()` を使用して、ブラウザからフロントカメラを取得します。

```javascript
const stream = await navigator.mediaDevices.getUserMedia({
  video: {
    facingMode: 'user',
    width: { ideal: 1280 },
    height: { ideal: 720 }
  },
  audio: false
});
```

取得した映像は非表示の `video` 要素へ入力し、Canvasへ描画します。表示時は鏡を見る感覚で操作できるよう左右反転しています。

### 人物の切り抜き

[MediaPipe Selfie Segmentation](https://developers.google.com/mediapipe/solutions/vision/image_segmenter) を利用し、各フレームから人物領域を表すマスク画像を生成します。

人物用Canvasでは、Canvas 2D APIの合成モード `source-in` を利用しています。

1. 人物マスクをCanvasへ描画
2. `globalCompositeOperation = 'source-in'` を設定
3. 同じ位置へカメラ映像を描画
4. マスク内に存在する人物のピクセルだけを残す

背景には元のカメラ映像、前景には透過された人物だけが描かれます。

> 現在のモデルは自撮り用途に最適化されています。複数人が映った場合は、認識された人物全体を1枚の前景マスクとして扱います。人物を個別に識別する処理ではありません。

### 「撮影した瞬間」を静止画として保存

標準では0.3秒ごとに新しいCanvasを作成し、その瞬間の人物用Canvasを一度だけコピーします。

```javascript
const snapshotCanvas = document.createElement('canvas');
const snapshotContext = snapshotCanvas.getContext('2d');
snapshotContext.drawImage(liveCutoutCanvas, 0, 0);
```

生成後のCanvasには最新のカメラ映像を描き直しません。そのため、人物が移動しても、各レイヤーは生成された瞬間の姿勢と位置を保持したまま倒れます。

### パタパタ倒れる3D表現

Unity版の設定に合わせ、複製レイヤーの下中央を回転の支点にしています。

```css
.viewport {
  perspective: 1150px;
}

.layer-canvas {
  transform-origin: 50% 100%;
  transform-style: preserve-3d;
}
```

JavaScriptでは、レイヤーが作られてからの経過時間を使ってX軸の角度を計算します。

```javascript
const angle = elapsedSeconds * degreesPerSecond;
layer.style.transform = `rotateX(${-angle}deg)`;
```

標準回転速度はUnity版と同じ100度/秒です。180度まで回転したレイヤーはDOMから削除し、Canvasが増え続けないようにしています。

### 描画レイヤーの順序

| 前後関係 | 内容 |
|---|---|
| 最前面 | 操作UI |
| 前面 | 撮影済みのパタパタレイヤー |
| 中間 | 現在の人物切り抜き |
| 最背面 | 現在のカメラ映像 |

カメラ映像の前で、過去の人物画像が手前へ倒れてくるように見える構造です。

### 匿名化

匿名化を有効にすると、人物画像の顔付近を低解像度のCanvasへ一度縮小し、画像補間を無効にして拡大します。これにより簡易的なモザイクを作っています。

## Webで試す

GitHub Pagesで公開しています。

**[Funny Videounityを開く](https://kumi0708.github.io/FunnyVideounity-Web/)**

初回アクセス時はブラウザのカメラ使用を許可してください。カメラを使わずに確認する場合は「デモを見る」を選択できます。

## ローカルでの起動方法

カメラAPIを利用するため、`index.html` を直接開くのではなく、localhostまたはHTTPS環境で起動してください。

```bash
git clone https://github.com/kumi0708/FunnyVideounity-Web.git
cd FunnyVideounity-Web
python3 -m http.server 4173
```

ブラウザで [http://localhost:4173](http://localhost:4173) を開きます。

## 操作方法

1. 「カメラをはじめる」を押します。
2. ブラウザのカメラ使用を許可します。
3. 人物が認識されると、一定間隔で過去の姿が手前へ倒れます。
4. 画面下部の「設定」から動きを調整できます。

| 設定 | 内容 | 初期値 |
|---|---|---:|
| パタパタ | レイヤー生成の有効・無効 | 有効 |
| 匿名化 | 顔付近へ簡易モザイクを適用 | 無効 |
| 生成間隔 | 静止画を作成する間隔 | 0.3秒 |
| 回転速度 | レイヤーが倒れる速度 | 100度/秒 |
| 切り抜き | マスク境界の見え方を調整 | 50% |

## 使用技術

| 技術 | 用途 |
|---|---|
| HTML5 | 画面構造、カメラ用video要素、描画用Canvas |
| CSS | レスポンシブUI、遠近感、3D回転、描画レイヤー管理 |
| JavaScript | カメラ制御、人物認識、Canvas合成、アニメーション管理 |
| MediaDevices API | Webカメラ映像の取得 |
| Canvas 2D API | カメラ映像、人物マスク、静止画レイヤー、モザイクの描画 |
| MediaPipe Selfie Segmentation | 人物領域の推定 |
| `requestAnimationFrame` | 描画ループと回転アニメーション |
| Fullscreen API | プレビューの全画面表示 |

外部ライブラリのMediaPipeはCDNから読み込みます。カメラ映像をアプリのサーバーへ送信・保存する処理は実装していません。

## ファイル構成

```text
FunnyVideounity-Web/
├── docs/assets/ # README用のスクリーンショットと構成図
├── index.html   # 画面構造とMediaPipeの読み込み
├── styles.css   # UI、描画階層、CSS 3D表現
├── app.js       # カメラ、人物切り抜き、静止画生成、アニメーション
├── README.md    # 日本語ドキュメント
└── README_EN.md # 英語ドキュメント
```

## 対応環境と注意点

- `getUserMedia()` とCanvasに対応したモダンブラウザが必要です。
- カメラはlocalhostまたはHTTPS環境でのみ利用できます。
- MediaPipeをCDNから読み込むため、初回起動時はインターネット接続が必要です。
- 逆光、暗い場所、人物と背景の色が近い環境では切り抜き精度が低下します。
- 複数人はまとめて1枚の人物マスクになります。
- 処理速度は端末のGPU・CPU性能とカメラ解像度に依存します。

## 参考

- [FunnyVideounity202406](https://github.com/kumi0708/FunnyVideounity202406)
- [面白動画の仕組みを作っちゃお！ — Qiita](https://qiita.com/kumi0708/items/c77b5f5f0bcc6fa32ae2)
- [keijiro/BodyPixSample](https://github.com/keijiro/BodyPixSample)
- [MediaPipe](https://developers.google.com/mediapipe)
