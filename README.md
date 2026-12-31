# 気合い英語→カタカナ変換

英語を入力すると、カタカナに変換するページです。424,416語の辞書に載っている語はその読みを使い、載っていない語は綴りから読みを推測します。

公開ページ: https://shumizu418128.github.io/kiai-katakana/

## 使い方

1. 入力欄に英語を入れる
2. 変換結果が下に出る
3. 押せる語は、押すたびに別の読みに変わる
4. 「コピー」で変換結果をコピーする

辞書にない語は、結果の下に「辞書になく綴りから推測」と出ます。例文のボタンを押すと、その文が入力されます。

## 手元で開く

`index.html` を直接開くと、辞書ファイルを読めません。このフォルダで HTTP サーバーを起動してください。

```
python -m http.server 8000
```

ブラウザで http://localhost:8000/ を開きます。

## ファイル

| ファイル | 内容 |
|---|---|
| `index.html` | 画面 |
| `js/engine.js` | 発音記号と綴りからカタカナへ変換する処理 |
| `js/app.js` | 辞書の読み込み、文章の変換、画面の操作 |
| `data/words.bin` | 単語 |
| `data/kana.bin` | カタカナの読み |
| `data/rules.bin` | 綴りから発音を推測する規則 |

辞書ファイルは gzip で圧縮してあります。ページを開くとブラウザが展開します。

## 辞書の出典

辞書データの出典は次のとおりです。

- [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict)（© Carnegie Mellon University）
- [JMdict / JMnedict](https://www.edrdg.org/edrdg/licence.html)（© Electronic Dictionary Research and Development Group、CC BY-SA 4.0）
- [WikiPron](https://github.com/CUNY-CL/wikipron) 経由の [Wiktionary](https://en.wiktionary.org/)（CC BY-SA）

加工して収録した辞書データも CC BY-SA 4.0 で提供します。CMU Pronouncing Dictionary の著作権表示と免責事項は `index.html` の「辞書の出典」にあります。
