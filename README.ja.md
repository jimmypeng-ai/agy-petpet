[English](README.md) · [中文](README.zh-CN.md) · **日本語** · [한국어](README.ko.md) · [Deutsch](README.de.md) · [Español](README.es.md)

<p align="center">
  <a href="https://jimmypeng-ai.github.io/agy-petpet/ja/"><img src="./docs/assets/readme/hero.png" width="100%" alt="PetPet：Antigravity の作業に寄り添うプラグイン。クリーム色の猫、アプリコット色の柴犬、ミント色のスライムの明るいイラスト"></a>
</p>

# PetPet

**Antigravity での作業に、小さな相棒を。** AGY プラグインを導入し、チャットでペットを選ぶと、作業スペースのそばで一緒に過ごせます。

[![Release](https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?style=flat&color=d16d32)](https://github.com/jimmypeng-ai/agy-petpet/releases/latest) [![CI](https://img.shields.io/github/actions/workflow/status/jimmypeng-ai/agy-petpet/ci.yml?branch=main&style=flat&label=CI)](https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/code-MIT-6c8d70?style=flat)](LICENSE)

[60 種のペットを見る](https://jimmypeng-ai.github.io/agy-petpet/ja/) · [AGY から導入](#quick-start) · [導入されるもの](#what-gets-installed) · [貢献する](CONTRIBUTING.md)

<p align="center">
  <img src="./docs/assets/readme/studio-en.png" width="100%" alt="実際の PetPet Studio：60 種のギャラリー、柴犬の 3D プレビュー、タスク状態の切り替え、適用ボタン">
</p>

*実際の Studio の単独プレビュー画面です。同じ工房を AGY の MCP インターフェースからも開けます。*

<a id="what-gets-installed"></a>

## 導入すると、どう使える？

普段の操作は **AGY のチャットと PetPet Studio プラグイン**から。ペットは作業スペースのそばに浮かびます。

- **AGY 内：** Studio を開いてペットを探し、MCP ツールで切り替えます。
- **作業スペースのそば：** ペットがタスクの状態に反応します。小さなカプセルから会話を操作したり、結果の通知を確認したりできます。
- **バックグラウンド：** インストーラーがプラグイン、MCP サーバー、`hatch-pet` スキルを登録し、ネイティブ描画コンポーネントを起動します。

Studio は組み込みの MCP 画面です。浮かぶペットはバックグラウンドのネイティブコンポーネントが描画します。macOS では `PetPetOverlay.app`、Windows では `PetPetOverlay.exe` という名前です。

日常の操作は AGY で行えるので、別のアプリとして毎回開く必要はありません。ペットが表示されない場合は、PetPet のバックグラウンドコンポーネントを起動するよう AGY に頼めます。このコンポーネントを終了すると、浮かぶペットも終了します。

<a id="quick-start"></a>

## AGY に導入を頼む

**必要なもの：** Antigravity、Node.js 18+、macOS 13+（Apple Silicon または Intel）もしくは Windows 10/11 x64。ビルド済みパッケージならコンパイラーは不要です。

AGY のチャットに貼り付けて送信してください。

```text
https://github.com/jimmypeng-ai/agy-petpet から PetPet を導入してください。
この OS に対応する最新 Release を使い、AGY プラグイン、MCP ツール、
hatch-pet スキルを登録し、ペットの描画用バックグラウンドコンポーネントを起動してください。
ペットが動いていることを確認してから、AGY 内で PetPet Studio を開いてください。
```

導入後は、例えば次のように頼めます。

```text
PetPet Studio を開いて、選べるペットを見せてください。
```

```text
PetPet の相棒を voxel-shiba-3d に切り替えてください。
```

インストーラーが描画コンポーネントを起動します。AGY に新しいツールが表示されない場合は、AGY を再読み込みして、新しいチャットを開いてください。

<details>
<summary>ターミナルコマンド・ZIP からの導入</summary>

**macOS**

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh)
```

**Windows — PowerShell**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

**手動導入：** OS に対応した [Release ZIP](https://github.com/jimmypeng-ai/agy-petpet/releases/latest) を展開し、macOS では `install.command`、Windows では `install.cmd` を実行します。どの方法でも同じプラグインと描画コンポーネントを設定します。配置先や削除方法は[補足説明](docs/DEVELOPMENT.md#installation-details-and-removal)を参照してください。

</details>

<a id="core-capabilities"></a>
<a id="60-built-in-pets"></a>

## 相棒を選ぶ

**60 種を内蔵：** 関節付きの True-3D キャラクター 6 種と、`CC0-1.0` の 2.5D スキン 54 種。柴犬、カピバラ、猫、スライム、ドラゴンなどを[オンラインカタログ](https://jimmypeng-ai.github.io/agy-petpet/ja/)で探せます。

キャラクターを選ぶと、まずプレビューが表示されます。**適用**を押すと浮かぶペットが切り替わります。カードの **AGY で使う**指示をコピーしてチャットで送信することもできます。透明な余白はクリックを通し、ペットと操作部分にはそのまま触れられます。

<a id="petpet-studio--hatch-pet"></a>

## 自分だけのペットを作る

Studio にメイン画像 1 枚、または最大 5 枚の表情画像を読み込み、タスク状態をプレビューして、共有用のスキン ZIP を書き出せます。`hatch-pet` は、短い説明や参考画像からペットを作るための AGY ワークフローです。画像生成には、利用中の AGY 環境に対応する画像ツールが必要です。

| AGY ツール | 用途 |
| --- | --- |
| `open_studio` | AGY 内でペット工房を開く |
| `list_skins` | 内蔵 60 種とローカルの書き出しを一覧表示する |
| `select_skin` | 実行中のペットを切り替え、ブリッジが成功を確認できたか返す |

## 対応言語

README は **英語・中国語・日本語・韓国語・ドイツ語・スペイン語**で読めます。アプリと Web サイトの対応言語は現在 **英語・簡体字中国語・日本語**です。README の翻訳が、アプリ画面すべての 6 言語対応を意味するものではありません。

<a id="architecture-security--compatibility"></a>

## 開発と貢献

[開発ガイド](docs/DEVELOPMENT.md) · [貢献ガイド](CONTRIBUTING.md) · [変更履歴](CHANGELOG.md) · [セキュリティ](SECURITY.md)

AGY プラグインは `plugin/`、Studio は `packages/studio/`、ネイティブ描画コンポーネントは `packages/macos-overlay/` と `packages/windows-overlay/` にあります。ローカルブリッジはループバックの `127.0.0.1:19823` で待ち受けます。

コードは [MIT ライセンス](LICENSE)です。内蔵スキン 54 種は[レジストリ](skins/registry.json)で `CC0-1.0` として公開されています。オリジナルのペットや翻訳の貢献を歓迎します。
