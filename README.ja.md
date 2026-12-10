[English](README.md) · [简体中文](README.zh-CN.md) · 日本語

# PetPet

[![GitHub Stars](https://img.shields.io/github/stars/jimmypeng-ai/agy-petpet?style=flat-square&color=292e2b)](https://github.com/jimmypeng-ai/agy-petpet/stargazers) [![Latest Release](https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?style=flat-square&color=4a5d4e&label=release)](https://github.com/jimmypeng-ai/agy-petpet/releases) [![CI](https://img.shields.io/github/actions/workflow/status/jimmypeng-ai/agy-petpet/ci.yml?branch=main&style=flat-square&color=475569&label=ci)](https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml) [![Code: MIT](https://img.shields.io/badge/code-MIT-60675f?style=flat-square)](./LICENSE) [![Skins: CC0-1.0](https://img.shields.io/badge/skins-CC0--1.0-3d5a45?style=flat-square)](./skins/registry.json) [![Platform: macOS | Windows](https://img.shields.io/badge/platform-macOS_%7C_Windows-5b533b?style=flat-square)](https://github.com/jimmypeng-ai/agy-petpet/releases) [![Live Playground: 60 pets](https://img.shields.io/badge/live_playground-60_pets-3b4d63?style=flat-square)](https://jimmypeng-ai.github.io/agy-petpet/)

**Antigravity（AGY）** 向けに開発されたオープンソースのネイティブ**真 3D & 2.5D デスクトップコンパニオン**および **PetPet Studio** スキン工房です（**macOS `arm64 + x86_64`** / **Windows 10/11 `x64`** 対応）。ペットとカプセル以外の領域をクリック透過させたまま画面最前面に常駐し、**ロイヤリティフリーの内蔵ペット 60 種**（多関節ソフトクレイ／ボクセル真 3D リグ 6 種 + `CC0-1.0` 2.5D スキン 54 種）と **AGY 浮遊セッションカプセル**、写真 1 枚や 1 文のプロンプトから専用スキンを生成するワークフローを備えています。

**[Live Playground →](https://jimmypeng-ai.github.io/agy-petpet/)** · **[コア機能](#core-capabilities)** · **[クイックスタート (60秒)](#quick-start)** · **[内蔵ペット 60 種](#60-built-in-pets)** · **[Studio & hatch-pet](#petpet-studio--hatch-pet)** · **[アーキテクチャとセキュリティ](#architecture-security--compatibility)**

<p align="center">
  <a href="https://jimmypeng-ai.github.io/agy-petpet/"><img src="./docs/assets/hero-showcase.png" width="100%" alt="PetPet v0.2.0 デスクトップコンパニオンのプレビュー：コンパクトな 3 ゾーン浮遊ドック、ファイル・コマンド補完対応コンテキスト入力バー、結果履歴ページャと 3D ペット"></a>
</p>

---

<a id="core-capabilities"></a>

## コア機能

PetPet は Antigravity のセッションイベントをハードウェアアクセラレーション対応のネイティブオーバーレイおよびローカル MCP スキン工房へ直結します。

| 機能 | 概要 | 対応環境 |
| --- | --- | --- |
| **ネイティブ真 3D & 2.5D オーバーレイ** | ペットとカプセル領域外のマウスクリックを透過する最前面コンパニオン（macOS は `SceneKit` + `CATransform3D`、Windows は `.NET 8 WPF Viewport3D` + Win32 ヒットテスト透過） | **macOS 13+** (`arm64 + x86_64`) · **Windows 10/11** (`x64`) |
| **AGY 浮遊セッションカプセル** | ローカルの Antigravity `LanguageServer` Connect RPC エンドポイントを自動検出。待機時は 3 ゾーンドック（新規会話 · 音声入力 · 結果ベル）、展開時は `@ファイル` / `/コマンド` 補完・実行中フォローアップ・結果ページ切替に対応 | **macOS · Windows** |
| **内蔵ペット 60 種（ロイヤリティフリー）** | 多関節プロシージャル真 3D リグ 6 種（ソフトクレイ PBR & ボクセル）+ 9 テーマ 54 種の `CC0-1.0` 2.5D スキン（種族別ロコモーション 6 種・クリック反応 10 種） | **macOS · Windows** |
| **PetPet Studio（Web & MCP App）** | ローカル工房（`127.0.0.1:19823/studio` および `open_studio` MCP ツール）。画像 1 枚または 5 状態でのスキン作成、AI 被写体切り抜き、白縁ステッカー輪郭、ドット絵化、OpenPets v1/v2 `8×11` シート書き出し、`.zip` 配布に対応 | **Antigravity MCP · Web** |
| **`hatch-pet` 写真・プロンプト生成** | 1 文の指示または暗い室内で撮影したペット写真を 2 頭身ちびキャラ／16-bit ドット絵スキンへ変換し即時適用する Antigravity スキル & CLI（`petpet-install-skin.mjs`） | **Antigravity Skill · CLI** |
| **3D モデル & ローカル資産ドロップイン** | `~/.petpet/local-skins/`（Windows は `%USERPROFILE%\.petpet\local-skins\`）および `~/.codex/pets/` を監視し、`.usdz`・`.scn`・`.obj`・`.png`・`.webp`・`.svg`・`.gif`・`.zip` を即時ホットリロード | **macOS · Windows** |
| **3 言語 UI リアルタイム切替** | `System`・英語（`en`）・簡体字中国語（`zh-CN`）・日本語（`ja`）を再起動なしでメニュー、管理画面、浮遊カプセル、Studio 間で一括同期 | **macOS · Windows · Web** |

---

<a id="quick-start"></a>

## クイックスタート

**インストール不要でオンライン試用：** **[Live Playground](https://jimmypeng-ai.github.io/agy-petpet/)** から内蔵 60 種のペット、モーションプロファイル、セッション連動ステートをブラウザ上で確認できます。

**ローカル導入（約 60 秒・ビルド環境不要）：** ビルド済みリリースアーカイブから `PetPetOverlay` 本体と Antigravity プラグイン（`hooks.json`、`PetPet Studio` MCP サーバー、`hatch-pet` スキル）を一括セットアップします。

### 1. ワンラインインストーラを実行

**macOS（macOS 13+、`arm64` Apple Silicon + `x86_64` Intel ユニバーサルバイナリ）：**

```bash
bash <(curl -fsSL "https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh")
```

**Windows 10 / 11（`x64`、PowerShell）：**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

<details>
<summary>Release ZIP からの手動導入、macOS Gatekeeper / Windows SmartScreen の案内、アンインストール手順</summary>

- **macOS 手動 Release ZIP 導入**：
  1. [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) から `PetPet-v*-macos-universal.zip` をダウンロードして展開します。
  2. `install.command` をダブルクリック（またはターミナルで `bash install.command` を実行）します。
  3. `PetPetOverlay.app` が `~/Applications/` に配置され、`~/.gemini/config/plugins/petpet` へのプラグイン登録、quarantine 属性解除、初回起動が自動で行われます。
- **Windows 手動 Release ZIP 導入**：
  1. [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) から `PetPet-v*-windows-x64.zip` をダウンロードして展開します。
  2. `install.cmd` を実行（または `powershell -ExecutionPolicy Bypass -File .\install.ps1` を実行）します。
  3. `PetPetOverlay`、内蔵スキン、`studio.html` が配置され、`%USERPROFILE%\.gemini\config\plugins\petpet` をリンクしてシステムトレイとオーバーレイを起動します。
- **未署名オープンソースビルドに関する補足**：
  - **macOS Gatekeeper**：インストーラを使わず手動コピーして開発元確認ダイアログが表示された場合は、Finder で `PetPetOverlay.app` を右クリック ->「開く」を一度実行するか、`xattr -dr com.apple.quarantine ~/Applications/PetPetOverlay.app` を実行してください。
  - **Windows SmartScreen**：未署名 `.exe` の初回起動時に Microsoft Defender SmartScreen が表示された場合は、`SHA256SUMS.txt` を確認のうえ「詳細情報」->「実行」を選択してください。
- **アンインストール**：
  - **macOS**：
    ```bash
    bash scripts/uninstall-macos.sh
    # ローカル個人スキン ~/.petpet/local-skins/ も削除する場合は --purge-skins を付与
    ```
  - **Windows**：
    ```powershell
    powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-windows.ps1
    # ローカル個人スキン %USERPROFILE%\.petpet\local-skins\ も削除する場合は -PurgeSkins を付与
    ```

</details>

### 2. Antigravity にそのまま貼れるプロンプト例

- **Antigravity 内で PetPet Studio を開く（`open_studio`）：**
  ```text
  PetPet Studio を開いて、内蔵スキンの一覧確認と 2.5D モーションのプレビュー、カスタムスキンパックの書き出しをしたいです。
  ```
- **1 文の指示から新しいペットを孵化させる（`hatch-pet`）：**
  ```text
  hatch-pet を使って、アイスラテを持った 16-bit ドット絵の柴犬ペットを白縁ステッカー付きで作成し、デスクトップのペットを切り替えてください。
  ```
- **実写ペット写真をちびキャラスキンへ変換する（`hatch-pet`）：**
  ```text
  hatch-pet で ./my-pet.jpg の毛色模様と瞳の色を残したまま 2 頭身ちびステッカー風デスクトップペットに描き直し、そのまま適用してください。
  ```
- **利用可能なスキンパックを一覧表示する（`list_skins`）：**
  ```text
  利用可能な PetPet 内蔵スキンと書き出し済みカスタムスキンパックを一覧表示してください。
  ```

---

## デスクトップエンジンと内蔵ペット

### 1. ネイティブ真 3D & 2.5D デスクトップエンジン

<p align="center">
  <img src="./docs/assets/three-d-showcase.png" width="100%" alt="SceneKit および WPF Viewport3D で描画された 6 種のネイティブ真 3D デスクトップペット：ボクセル柴犬、クレイ雲スライム、クレイ癒やしカピバラ、ボクセル黒猫、クレイもちうさぎ、ボクセル翡翠ちび竜">
</p>

- **ハードウェアアクセラレーション描画**：macOS 版 `PetPetOverlay.app` は Swift `SceneKit`（3 点スタジオ照明＋多関節リグ）と `CATransform3D` 立体視差により `.statusBar` レベルでフルスクリーン Space を跨いで追従します。Windows 10/11 版 `PetPetOverlay.exe` は C# / `.NET 8 WPF` `Viewport3D`（`PerspectiveCamera`＋手続き型 `MeshGeometry3D`）と `NearestNeighbor` ドット描画を採用し、Win32 `user32.dll` ヒットテスト透過と DPI 対応ウィンドウ吸着を備えています。
- **6 種の種族別 2.5D ロコモーション**：画一的な横揺れではなく、シルエットに応じた決定論的モーション曲線――`loafCalm`（おっとり香箱座り）、`floatOrbit`（ふわり浮遊）、`jellyBounce`（ぷるぷるバウンス）、`mechKeystroke`（メカニックステップ）、`agileTrot`（軽快トロット）、`perchSnap`（ちょこんとステップ）――と 10 種のクリック反応を切り替えます。

### 2. 浮遊セッションカプセルと 3 言語リアルタイム UI

- **ローカルセッション自動検出**：実行中の Antigravity `LanguageServer` Connect RPC プロセス（`--csrf_token` と拡張ポート）を検出し、`state.json` へのエンドポイント保存と自動再接続を行います。
- **3 ゾーンドックとコンテキスト入力バー**：待機時は「新規会話 · 音声入力 · ベル結果バッジ」のコンパクトピルとして表示され、クリック展開で `@` ファイル補完、`/` スラッシュコマンド補完、実行中ターンの追撃送信・停止、`< 1 / N >` 完了結果ページャを利用できます。外側をクリックするとエディタのフォーカスを奪わずに折りたたまれます。
- **再起動不要の言語切替**：`~/.petpet/state.json`（Windows は `%USERPROFILE%\.petpet\state.json`）に `system` / `en` / `zh-CN` / `ja` を保存し、メニューバーやシステムトレイからの切替でメニュー、3 タブ管理画面、浮遊カプセル、`PetPet Studio`（`?lang=`・`localStorage('petpet.locale')`・`navigator.language`）が即時更新されます。

<a id="60-built-in-pets"></a>

### 3. ロイヤリティフリーの内蔵ペット 60 種

#### ネイティブ手続き型真 3D リグ 6 種

| ペット ID | キャラクター | マテリアルと関節構造 |
| :--- | :--- | :--- |
| `clay-slime-3d` | 3D クレイ雲スライム | ミント系マットクレイ質感、雲の冠と周回する金の星チャーム |
| `voxel-shiba-3d` | 3D ボクセル柴犬 | 首・耳・尻尾・打鍵する前足が独立稼働する多関節ボクセル柴犬 |
| `clay-capy-3d` | 3D クレイ癒やしカピバラ | 呼吸に合わせて揺れる立体みかんを頭に乗せたマットクレイ造形 |
| `voxel-cat-3d` | 3D ボクセル黒猫 | エメラルド色のハイライト瞳と揺れる尻尾を持つボクセル黒猫 |
| `clay-bunny-3d` | 3D クレイもちうさぎ | 独立して揺れる垂れ耳と立体ニンジンを抱えたクリーム兎 |
| `voxel-dragon-3d` | 3D ボクセル翡翠ちび竜 | 金の角と羽ばたく関節翼を備えた翡翠色のボクセル幼竜 |

#### 9 テーマ・計 54 種の内蔵 `CC0-1.0` 2.5D スキン（各テーマ 6 種）

- **エレメンタルドット幻獣**：`ember-sprite`、`volt-bun`、`aqua-shell`、`sprout-dino`、`star-drake`、`slime-king`
- **癒やし絵本イラスト**：`capy-zen`、`shiba-coder`、`red-panda`、`calico-loaf`、`matcha-frog`、`cream-hedgehog`
- **デザイナートイ 3D**：`astro-bear`、`cloud-bunny`、`mecha-duck`、`dream-whale`、`sakura-fox`、`honey-bee-cub`
- **サイバーギーク相棒**：`cat-terminal`、`pixel-bot`、`keycap-mech`、`cyber-octopus`、`gpu-furnace`、`glitch-fox`
- **元気スイーツキャラ**：`boba-duck`、`onigiri-san`、`taiyaki-fish`、`coffee-spirit`、`pudding-pup`、`dumpling-bun`
- **アニメファンタジー**：`axolotl-axl`、`moon-moth`、`witch-cat`、`crystal-deer`、`cloud-slime`、`lantern-spirit`
- **東洋瑞獣モチーフ**：`jade-dragon`、`lion-dance-cub`、`bamboo-panda`、`lucky-koi`、`cloud-qilin`、`moon-rabbit`
- **レトロアーケードドット**：`tamago-chick`、`chest-mimic`、`mushroom-kin`、`alien-invader`、`ghost-shell`、`frost-pengu`
- **羊毛フェルト・編みぐるみ**：`wool-lamb`、`crochet-bear`、`plush-seal`、`felt-owl`、`knit-corgi`、`plush-frog-hat`

<p align="center">
  <img src="./docs/assets/skins-gallery.png" width="100%" alt="9 つのアートテーマにわたる内蔵 54 種 CC0-1.0 2.5D デスクトップペットスキン一覧">
</p>

#### `.usdz` / `.scn` / `.obj` 3D モデルおよび画像のドロップイン

標準の `.usdz`・`.scn`・`.obj` 3D モデル、または単体の `.png`・`.webp`・`.svg`・アニメーション `.gif`・`.zip` スキンアーカイブを個人スキンフォルダへ置くだけで、ディレクトリ監視により即座にホットリロードされます。

- **macOS 個人スキンパス**：`~/.petpet/local-skins/`
- **Windows 個人スキンパス**：`%USERPROFILE%\.petpet\local-skins\`
- **互換スキャン対象**：`~/.codex/pets/` およびローカル Studio 書き出し先も自動検出し、個人アセットを Git リポジトリ外に分離して保持します。

---

<a id="petpet-studio--hatch-pet"></a>

## PetPet Studio & hatch-pet

<p align="center">
  <img src="./docs/assets/studio-pipeline.png" width="100%" alt="PetPet Studio と hatch-pet パイプライン：写真 1 枚またはプロンプト入力、5 種のアートプリセットと OpenPets v2 8x11 スプライトシート書き出し、127.0.0.1:19823 ローカル即時適用">
</p>

### 1. PetPet Studio スキン工房（Web & MCP App）

管理画面からローカル工房（`http://127.0.0.1:19823/studio`）を開くか、Antigravity チャットから MCP ツール `open_studio` / `list_skins` を呼び出せます。

- **1 枚画像または 5 状態制作**：**メイン画像 1 枚**からの即時生成、または `default` / `running` / `waiting` / `done` / `failed` の状態別スロット設定に対応します。
- **被写体切り抜き＆ピクセルフィルタ**：macOS `Vision` AI 被写体抽出、カラーキー＆エッジ背景除去、白縁ステッカー輪郭、特徴保持ピクセル化、2.5D 立体ステージプレビューを内蔵しています。
- **ローカル即時適用＆ZIP 書き出し**：`127.0.0.1:19823` 経由でデスクトップ上のペットへワンクリック適用でき、配布用 `.zip` パック（Codex 互換 OpenPets v1/v2 スプライトシート焼き込み対応）も出力できます。

### 2. `hatch-pet` スキルと CLI ワークフロー

Antigravity 内で `hatch-pet` を呼び出すと、1 行のプロンプトからの新規マスコット生成や、薄暗い室内ペット写真の 2 頭身ちびキャラ／16-bit ドット絵リメイク（`pixel-game`、`chibi-sticker`、`tamago-lcd`、`geek-buddy`）を行えます。ターミナルからローカル PNG を直接クリーニング・登録・即時切替することも可能です。

```bash
node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" \
  --id "iced-latte-shiba" \
  --name "アイスラテ柴犬" \
  --render pixel \
  --cutout auto \
  --sticker \
  --default "./my-shiba.png"
```

---

<a id="architecture-security--compatibility"></a>

## アーキテクチャ・セキュリティ・互換性

<p align="center">
  <img src="./docs/assets/architecture.svg" width="100%" alt="PetPet 3 層システムアーキテクチャ：Antigravity IDE レイヤー、macOS SceneKit / Windows WPF ネイティブオーバーレイレイヤー、内蔵 60 種＋ローカルスキン資産レイヤー">
</p>

- **動作環境**：macOS 13.0+（`arm64` Apple Silicon & `x86_64` Intel ユニバーサルバイナリ）または Windows 10 / 11（`x64`）。`plugin/plugin.json`、`plugin/hooks.json`、`plugin/mcp_config.json` により Antigravity と連携します。
- **ループバック限定ブリッジ（`127.0.0.1:19823`）**：Studio および Hook サーバーは `127.0.0.1` のみにバインドし（`0.0.0.0` 非公開）、`localhost` の `Origin` ホワイトリストと更新リクエストでの `X-PetPet-Studio: 1` ヘッダー（Windows ローカル Hook は `X-PetPet-Hook`）を強制します（[SECURITY.md](./SECURITY.md) 参照）。
- **非ブロッキング Hook エミッタ（`plugin/hooks.json` -> `petpet-emit.mjs`）**：macOS ではネイティブ `./bin/petpet-emit` バイナリからユーザー所有の Unix ドメインソケット（`~/.petpet/*.sock`）へ書き込み、Windows では `800ms` タイムアウトで `http://127.0.0.1:19823/hook-event` へ送信します。未起動時も終了コード `0` で静かに終了し、IDE のツール実行をブロックしません。
- **ZIP パス検証と個人資産分離**：`.zip` 展開前に全エントリを検査して絶対パスや `..` トラバーサルを拒否します。個人写真やカスタムスキンは `~/.petpet/local-skins/` と `~/.petpet/exports/` 内に留まり、テレメトリ送信やクラウドアップロードは行いません。

<details>
<summary>ソースコードからのビルドとリポジトリ構成</summary>

**macOS 開発環境**（`Node.js 20+`、`pnpm 10+`、Xcode Command Line Tools が必要。Go 依存なし）：

```bash
git clone https://github.com/jimmypeng-ai/agy-petpet.git
cd agy-petpet
./scripts/install-macos.sh
```

**Windows 開発環境**（`Node.js 20+`、`pnpm 10+`、`.NET 8 SDK` が必要）：

```powershell
git clone https://github.com/jimmypeng-ai/agy-petpet.git
cd agy-petpet
pnpm install
pnpm build
dotnet build packages/windows-overlay/PetPetOverlay.csproj -c Release
powershell -ExecutionPolicy Bypass -File .\scripts\install-windows.ps1
```

**ワークスペースコマンド**：

```bash
pnpm dev                     # PetPet Studio Vite 開発サーバーを起動
pnpm build                   # engine、studio (web + 単一 HTML mcp)、mcp-server をビルド
pnpm typecheck               # TypeScript 型チェックを実行
pnpm test                    # @petpet/engine ユニットテストを実行
pnpm validate:skins          # 内蔵 54 種スキンと skins/registry.json を検証
pnpm test:emitter            # クロスプラットフォーム Hook エミッタ統合テスト
pnpm build:overlay:universal # macOS arm64 + x86_64 ユニバーサルバイナリをビルド
pnpm package:release         # macOS 配布用リリース ZIP と SHA256SUMS.txt を生成
```

Windows ブリッジテストおよびリリースパッケージ生成：

```powershell
node tools/test-windows-bridge.mjs
powershell -ExecutionPolicy Bypass -File .\scripts\package-release-windows.ps1
```

**リポジトリ構成**：

- `packages/engine`：OpenPets v1/v2 仕様、手続き型モーション曲線、切り抜き＆ピクセル化フィルタ、多言語辞書、ZIP 検証
- `packages/studio`：React + Vite スキン工房（Web 版 `dist-web/` および単一ファイル `studio.html` MCP App）
- `packages/macos-overlay`：Swift 製ネイティブ macOS オーバーレイ（`PetPetOverlay.app`）および `petpet-emit` / `petpet-cutout` / `petpet-clean-sprite` CLI
- `packages/windows-overlay`：C# / `.NET 8 WPF` 製ネイティブ Windows 10/11 オーバーレイ（`PetPetOverlay.csproj`）
- `plugin/`：Antigravity プラグイン定義（`plugin.json`、`hooks.json`、`mcp_config.json`）、MCP サーバー、`petpet-emit.mjs`、`hatch-pet` スキル
- `skins/`：9 テーマ・54 種のオリジナル `CC0-1.0` スキンと `registry.json`
- `site/`：3 言語インタラクティブ紹介サイトおよび静的検証スクリプト
- `scripts/`：macOS / Windows 向けビルド不要インストーラ、ソース導入、リリース生成、アンインストールスクリプト
- `tools/`：スキン検証、ドキュメント画像レンダラ、Hook CLI テスト、Windows ブリッジ検証スクリプト

</details>

<details>
<summary>OpenPets v2 スプライトシート仕様（8×11 グリッド、1536×2288 px）</summary>

`@petpet/engine` と両 OS のネイティブ描画エンジンは、**Simple 1〜5 表情パック（`pet.json`）** と **OpenPets v1（9 行）／v2（11 行）** スプライトシート（1 セル `192 × 208 px`、8 列、v2 全体 `1536 × 2288 px`）の双方に対応しています。

| 行 | アクション ID | フレーム数 / FPS | 用途 |
| :--- | :--- | :--- | :--- |
| `R0` | `idle` | 6f @ 6 fps | 待機・呼吸ループ |
| `R1` / `R2` | `running-right` / `running-left` | 各 8f @ 10 fps | 左右への水平移動 |
| `R3` / `R4` | `waving` / `jumping` | 4f @ 6 fps / 5f @ 8 fps | 挨拶・タスク完了セレブレーション |
| `R5` | `failed` | 8f @ 12 fps | エラー発生時のシェイク反応 |
| `R6` / `R7` / `R8` | `waiting` / `running` / `review` | 各 6f @ 6–8 fps | 入力待ち・ツール実行中・コードレビュー |
| `R9` / `R10` | `look-1` / `look-2` | 各 8f @ 8 fps | v2 拡張：時計回り 16 方向の視線追従（`0°〜337.5°`、`22.5°` 刻み） |

</details>

## コントリビューションとライセンス

コード改善の Pull Request や `skins/` へのオリジナル `CC0-1.0` スキン投稿を歓迎します。ローカル検証手順は [CONTRIBUTING.md](./CONTRIBUTING.md)、変更履歴は [CHANGELOG.md](./CHANGELOG.md) を参照してください。

- **コードライセンス**：[MIT](./LICENSE)
- **内蔵スタータースキン（`skins/*`）**：`CC0-1.0`（各スキンの `pet.json` および [`skins/registry.json`](./skins/registry.json) に明記）
