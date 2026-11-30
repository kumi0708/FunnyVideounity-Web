# Funny Videounity — Web Edition

Unity版 `FunnyVideounity202406` とQiita記事「面白動画の仕組みを作っちゃお！」の仕組みを、ブラウザ向けに実装したWebアプリです。

## 再現している挙動

- カメラ映像を背景として表示
- MediaPipe Selfie Segmentationで人物だけを透過切り抜き
- 人物レイヤーを標準0.3秒間隔で複製
- 各レイヤーは生成された瞬間の人物画像を静止画として保持
- 各レイヤーを下中央を支点として標準100度/秒でX軸回転
- 180度回転後にレイヤーを破棄
- 新しいレイヤーを既存レイヤーの背面へ追加
- カメラ映像と現在の人物より手前で、複製レイヤーが倒れる描画階層
- 匿名化、生成間隔、回転速度、切り抜き強度の調整

## 起動

カメラAPIを使うため、ファイルを直接開くのではなくlocalhostで起動してください。

```bash
cd /Users/atu/Documents/gitTest/FunnyVideounity
python3 -m http.server 4173
```

ブラウザで `http://localhost:4173` を開きます。カメラなしで挙動を確認できるデモモードもあります。
