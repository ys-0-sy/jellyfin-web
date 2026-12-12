# カスタム版 jellyfin-web のビルドと Proxmox LXC への組み込み

Proxmox VE Helper-Scripts で作った Jellyfin LXC（Debian、apt で `jellyfin` パッケージを入れた構成）を想定した手順です。
標準の web UI（`/usr/share/jellyfin/web`）は上書きせず、別ディレクトリにカスタム版を置いて `/etc/default/jellyfin` で切り替えます。
こうしておくと `apt upgrade` で Jellyfin を更新してもカスタム版が消えず、戻すのも 1 行の変更で済みます。

## 1. ビルドする

Node.js 24 以上と npm 11 以上が必要です。手元の PC でも LXC の中でもビルドできます。

```sh
git clone -b custom https://github.com/ys-0-sy/jellyfin-web.git
cd jellyfin-web
npm ci
npm run build:production
```

`dist/` ディレクトリが出来上がりの web UI です。

## 2. LXC に置く

手元の PC でビルドした場合（`<LXCのIP>` は Jellyfin コンテナのアドレス）:

```sh
ssh root@<LXCのIP> 'rm -rf /opt/jellyfin-web-custom.new && mkdir -p /opt/jellyfin-web-custom.new'
scp -r dist/. root@<LXCのIP>:/opt/jellyfin-web-custom.new/
ssh root@<LXCのIP> 'rm -rf /opt/jellyfin-web-custom && mv /opt/jellyfin-web-custom.new /opt/jellyfin-web-custom'
```

Proxmox ホストから入れる場合は `pct push` や `pct enter <CTID>` でも構いません。

## 3. Jellyfin が使う web ディレクトリを切り替える（初回だけ）

LXC の中で `/etc/default/jellyfin` の次の行を書き換えます。

```sh
# 変更前
JELLYFIN_WEB_OPT="--webdir=/usr/share/jellyfin/web"
# 変更後
JELLYFIN_WEB_OPT="--webdir=/opt/jellyfin-web-custom"
```

```sh
systemctl restart jellyfin
```

2 回目以降の更新は手順 1〜2 だけで、再起動も不要です（ブラウザを再読み込みしてください。古い画面が残るときは Ctrl+Shift+R）。

## 元に戻す

`/etc/default/jellyfin` を `--webdir=/usr/share/jellyfin/web` に戻して `systemctl restart jellyfin` します。

## 注意

- このフォークは upstream の `master` を元にしています。サーバー（`jellyfin` パッケージ）のバージョンが古く、ログインできない・画面が崩れるなどの問題が出た場合は、サーバーのバージョンに合うリリースブランチにカスタマイズを載せ替える必要があります。
- ホバープレビューは Jellyfin の trickplay 画像を使います。ダッシュボードの「ライブラリ」設定で trickplay 画像の抽出を有効にし、「Trickplay 画像の生成」タスクを実行しておいてください。
