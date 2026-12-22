# HomeTube

![HomeTube](resources/svg/logo.svg)

[English](README.md) | 日本語

HomeTube はローカルストレージやローカルネットワーク上にある動画に対して、YouTube っぽい機能を提供するウェブアプリです。「ウェブアプリ」といっても、ローカルのファイルを読み込む必要があるので、あらかじめ用意されたサーバがあるわけではありません。自分自身でローカルにサーバを立てて利用して下さい。

## インストール

**警告:** HomeTube はまだ超初期の β バージョンです。この説明が何を言っているか正確に理解できない場合はインストールをお勧めしません。

### 要件

-   `ffmpeg` v4 以降
    -   MP4 変換に使う `libx264` 対応の FFmpeg をサーバにインストールしてください。FFmpeg 9.1 で動作を確認しています。
-   Node.js 26 以降。26 系 LTS を推奨します。

### Mac 上で走らせるとよいかも知れないコマンドのリスト

以下は Mac 上のコマンドの「例」です。どのコマンドが自分の環境で実際に必要なのかを検討する必要がありますし、必要に応じてコマンドにオプションを追加する必要もあるでしょう。
現在のところ HomeTube は Mac と Linux 上でテストされています。Windows では確実に動きません。(Windows をサポートする計画はあります。)

```
$ brew install ffmpeg
$ brew install nvm
$ nvm install 26
$ nvm use 26
$ npm -g install @otchy/home-tube
$ home-tube
```

(Linux ユーザの皆さんが何をすべきかは上記から理解してくれると信じてます 😉)

## 開発

サンプル、テスト、スナップショットのパスやフォルダ名、ファイル名には架空の値を使ってください。公開リポジトリに push する前に、送信対象の全コミットにユーザー名、端末名、プライベートネットワークのアドレスなど、ローカル固有の情報が含まれていないことを確認してください。手元の設定、ログ、認証情報は Git に含めないでください。例は[サンプルのフォルダツリー](sample-tree-data.json)を参照してください。

### 初期設定

開発環境では Node.js 26.15.1、npm 12.2.3、TypeScript 6.0.3 を使用します。リポジトリのルートで実行すると、`nvm install` は `.nvmrc` を参照します。`npm ci` はロックファイルに従って TypeScript を導入し、`prepare` スクリプトで Web アプリとサーバをビルドします。

```
$ nvm install
$ npm install --global npm@12.2.3
$ npm ci
$ git config --local core.hooksPath .githooks
```

### 検証とローカル開発

```
$ npm run lint
$ npm run typecheck
$ npm test -- --runInBand
$ npm run build
```

ビルド後に `npm start` を実行すると、Web サーバがポート 8080 で、依存パッケージの HomeTube API がポート 8210 で起動します。フロントエンドの開発時は HomeTube API をポート 8210 で別途起動し、`npm run dev` でポート 8080 の開発サーバを起動します。`npm start` に戻す前に再度ビルドしてください。

翻訳キーを変更した後は `npm run i18next` を実行し、`src/locales` の英語・日本語ファイルを確認してください。
