<p align="center">
  <img src="./docs/assets/readme/ja/hero.svg" width="100%" alt="PetPet：Antigravity 向けオープンソースのネイティブ真 3D & 2.5D デスクトップペット相棒とスキン工房" />
</p>

<p align="center">
  <a href="./README.md">简体中文</a> ·
  <a href="./README.en.md">English</a> ·
  <strong>日本語</strong> ·
  <a href="https://jimmypeng-ai.github.io/agy-petpet/">公式サイト (Live Website)</a> ·
  <a href="https://github.com/jimmypeng-ai/agy-petpet/releases">リリース (Releases)</a>
</p>

<p align="center">
  <a href="https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml"><img src="https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml/badge.svg" alt="CI ビルド状態" /></a>
  <a href="https://github.com/jimmypeng-ai/agy-petpet/releases"><img src="https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?display_name=tag" alt="最新 GitHub Release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Code-MIT-2563eb.svg" alt="コードライセンス：MIT" /></a>
  <a href="./skins/registry.json"><img src="https://img.shields.io/badge/Skins-CC0--1.0-10b981.svg" alt="内蔵スキンライセンス：CC0-1.0" /></a>
  <img src="https://img.shields.io/badge/Platform-macOS%20%7C%20Windows-fb923c.svg" alt="対応 OS：macOS Universal および Windows 10/11 x64" />
</p>

**PetPet** は、**Antigravity（AGY）** 向けに設計されたオープンソースのネイティブ真 3D & 2.5D デスクトップ相棒および **PetPet Studio** スキン工房です。**macOS（`arm64 + x86_64`）** と **Windows 10/11（`x64`）** にネイティブ対応し、ペットとカプセル以外の領域をマウスクリック透過させたまま画面最前面に常駐します。**内蔵 60 種のペット**（多関節ソフトクレイ／ボクセル真 3D モデル 6 種 + `CC0-1.0` 2.5D スキン 54 種）、AGY セッションへ直接指示を送れる **Codex 風浮遊カプセル**、1 枚の写真や短い指示文から専用スキンを作成するパイプラインを備えています。

<p align="center">
  <img src="./docs/assets/hero-showcase.png" width="100%" alt="PetPet デスクトップ相棒の画面プレビュー：待機時 3 ゾーンカプセル、コンテキスト入力バー、結果履歴カード" />
</p>

---

<p align="center">
  <img src="./docs/assets/readme/ja/section-quickstart.svg" width="100%" alt="01 ビルド不要のクイックスタート" />
</p>

ローカルでのコンパイラ導入は不要です。ビルド済みリリースアーカイブから、デスクトップ本体と Antigravity プラグイン（Hooks、MCP Studio、`hatch-pet` スキル）を一括でセットアップできます。

### macOS（macOS 13+、`arm64` Apple Silicon + `x86_64` Intel ユニバーサルバイナリ）

**方法 A：ターミナル 1 行インストール**

```bash
bash <(curl -fsSL "https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh")
```

**方法 B：Release ZIP から手動インストール**

1. [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) から `PetPet-v*-macos-universal.zip` をダウンロードして展開します。
2. 展開フォルダ内の `install.command` をダブルクリック（またはターミナルで `bash install.command` を実行）します。
3. `PetPetOverlay.app` が `~/Applications/` に配置され、プラグインが `~/.gemini/config/plugins/petpet` にリンクされた後、quarantine 属性の解除と初回起動が自動で行われます。

> **未署名オープンソースビルドに関する案内**：インストーラを使わず手動コピーで起動した際に macOS の開発元確認ダイアログが表示された場合は、Finder で `PetPetOverlay.app` を右クリック ->「開く」を一度実行するか、`xattr -dr com.apple.quarantine ~/Applications/PetPetOverlay.app` を実行してください。

**アンインストール（macOS）**

```bash
bash scripts/uninstall-macos.sh
# ローカル個人スキンフォルダ ~/.petpet/local-skins/ も削除する場合は --purge-skins を追加
```

### Windows 10 / 11（`x64`）

**方法 A：PowerShell 1 行インストール**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

**方法 B：Release ZIP から手動インストール**

1. [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) から `PetPet-v*-windows-x64.zip` をダウンロードして展開します。
2. `install.cmd` をダブルクリック（または `powershell -ExecutionPolicy Bypass -File .\install.ps1` を実行）します。
3. `PetPetOverlay` 本体、内蔵スキン、`studio.html` が配置され、`%USERPROFILE%\.gemini\config\plugins\petpet` にプラグインが登録されてシステムトレイとオーバーレイが起動します。

**アンインストール（Windows）**

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-windows.ps1
```

---

<p align="center">
  <img src="./docs/assets/readme/ja/section-capabilities.svg" width="100%" alt="02 コア機能と浮遊カプセル" />
</p>

<p align="center">
  <img src="./docs/assets/readme/ja/capabilities.svg" width="100%" alt="PetPet コア機能の概要：真 3D 骨格と 6 種の種族別 2.5D モーション、1 枚画像切り抜きと hatch-pet、Codex 風浮遊カプセル、中・英・日 3 言語リアルタイム切替" />
</p>

### 1. デュアル OS ネイティブ真 3D & 2.5D 描画エンジン

- **ハードウェアアクセラレーション対応**：macOS 版は Swift `SceneKit`（3 点照明＋多関節リグ）と `CATransform3D` 立体視差を組み合わせ、`.statusBar` レベルでフルスクリーン Space を跨いで追従します。Windows 10/11 版は C# / `.NET 8 WPF` `Viewport3D`（`PerspectiveCamera`＋手続き型ソフトクレイ／ボクセルメッシュ）と `NearestNeighbor` ドット描画を採用し、Win32 `user32.dll` ヒットテスト透過と DPI 対応ウィンドウ吸着を実装しています。
- **6 種の種族別 2.5D ロコモーション**：単調な左右揺れではなく、キャラクターの体型に合わせて `loafCalm`（香箱座り呼吸）、`floatOrbit`（浮遊周回）、`jellyBounce`（ゼリー弾み）、`mechKeystroke`（打鍵ステップ）、`agileTrot`（軽快トロット）、`perchSnap`（首かしげ）の 6 系統と 10 種のクリック反応を切り替えます。

### 2. Codex 風インタラクティブ浮遊カプセル

- **ローカル AGY セッション自動検出**：実行中の Antigravity `LanguageServer` Connect RPC プロセス（`--csrf_token` とポート）を自動検出し、`state.json` によるエンドポイント保持と自動再接続を行います。
- **3 ゾーンドックとコンテキスト入力**：待機時は「新規会話 · 音声入力 · ベル結果バッジ」のコンパクトピルとして表示され、展開すると `@` ファイル補完、`/` スラッシュコマンド補完、実行中の追撃送信・停止、複数完了結果のページ切替に対応します。外側をクリックするとエディタのフォーカスを奪わずに折りたたまれます。

### 3. 3 言語 UI リアルタイム切替（`System / 简体中文 / English / 日本語`）

- `system`（OS 言語に追従）、`zh-CN`（简体中文）、`en`（English）、`ja`（日本語）に対応し、`~/.petpet/state.json`（Windows は `%USERPROFILE%\.petpet\state.json`）に保存されます。
- macOS メニューバーまたは Windows システムトレイから言語を切り替えると、メニュー、3 タブ管理画面、浮遊カプセル、`PetPet Studio`（`?lang=` パラメータ・`localStorage('petpet.locale')`・`navigator.language` 連動）が再起動なしで即時更新されます。

---

<p align="center">
  <img src="./docs/assets/readme/ja/section-gallery.svg" width="100%" alt="03 内蔵 60 種ペットと 3D 導入" />
</p>

### 6 種のネイティブ手続き型真 3D ペット

| ペット ID | キャラクター | マテリアルと関節構造 |
| :--- | :--- | :--- |
| `clay-slime-3d` | 3D ソフトクレイ雲スライム | ミント系マットクレイ質感、雲の冠と周回する金の星チャーム |
| `voxel-shiba-3d` | 3D ボクセルギーク柴犬 | 首・耳・尻尾・前足の打鍵が独立稼働する多関節ボクセル柴犬 |
| `clay-capy-3d` | 3D ソフトクレイ温泉カピバラ | 頭に立体ゆずを乗せて呼吸に合わせて揺れるマットクレイ造形 |
| `voxel-cat-3d` | 3D ボクセルターミナル黒猫 | エメラルド色のハイライト瞳と揺れる尻尾を持つボクセル黒猫 |
| `clay-bunny-3d` | 3D ソフトクレイもち兎 | 垂れ耳が独立して揺れ、立体ニンジンを抱えるクリーム兎 |
| `voxel-dragon-3d` | 3D ボクセル翡翠ドラゴネット | 金の角と羽ばたく双翼を備えた翡翠色のボクセル幼竜 |

### 9 テーマ・計 54 種の内蔵 `CC0-1.0` 2.5D スキン（各テーマ 6 種）

- **エレメンタル・ピクセル幻獣**：`ember-sprite`、`volt-bun`、`aqua-shell`、`sprout-dino`、`star-drake`、`slime-king`
- **癒やし系絵本イラスト**：`capy-zen`、`shiba-coder`、`red-panda`、`calico-loaf`、`matcha-frog`、`cream-hedgehog`
- **デザイナートイ 3D**：`astro-bear`、`cloud-bunny`、`mecha-duck`、`dream-whale`、`sakura-fox`、`honey-bee-cub`
- **サイバーギーク相棒**：`cat-terminal`、`pixel-bot`、`keycap-mech`、`cyber-octopus`、`gpu-furnace`、`glitch-fox`
- **カフェ＆スイーツ擬人化**：`boba-duck`、`onigiri-san`、`taiyaki-fish`、`coffee-spirit`、`pudding-pup`、`dumpling-bun`
- **ファンタジー幻獣**：`axolotl-axl`、`moon-moth`、`witch-cat`、`crystal-deer`、`cloud-slime`、`lantern-spirit`
- **オリエンタル瑞獣**：`jade-dragon`、`lion-dance-cub`、`bamboo-panda`、`lucky-koi`、`cloud-qilin`、`moon-rabbit`
- **レトロアーケード・ドット**：`tamago-chick`、`chest-mimic`、`mushroom-kin`、`alien-invader`、`ghost-shell`、`frost-pengu`
- **フェルト＆ニットぬいぐるみ**：`wool-lamb`、`crochet-bear`、`plush-seal`、`felt-owl`、`knit-corgi`、`plush-frog-hat`

<p align="center">
  <img src="./docs/assets/skins-gallery.png" width="100%" alt="9 つのビジュアルテーマにわたる内蔵 54 種 CC0-1.0 2.5D スキン一覧" />
</p>

### `.usdz` / `.scn` / `.obj` 3D モデルおよび画像のドロップイン読み込み

標準の `.usdz`・`.scn`・`.obj` 3D モデル（または単体の `.png` / `.webp` / `.svg`、アニメーション `.gif`、`.zip` スキンパック）をローカル個人フォルダへ配置するだけで、ディレクトリ監視により即座にホットリロードされます。

- **macOS ローカル個人スキンパス**：`~/.petpet/local-skins/`
- **Windows ローカル個人スキンパス**：`%USERPROFILE%\.petpet\local-skins\`
- **互換スキャン**：`~/.codex/pets/` および Studio 書き出しフォルダも自動認識し、個人用アセットを Git リポジトリ外に分離して保持します。

---

<p align="center">
  <img src="./docs/assets/readme/ja/section-studio.svg" width="100%" alt="04 PetPet Studio と hatch-pet" />
</p>

<p align="center">
  <img src="./docs/assets/studio-pipeline.png" width="100%" alt="PetPet Studio 1 枚画像切り抜き・ドット絵化と hatch-pet ワークフロー" />
</p>

### 1. PetPet Studio スキン工房（Web & MCP App）

管理画面からローカル工房（`http://127.0.0.1:19823/studio`）を開くか、Antigravity チャットから MCP ツール `open_studio` / `list_skins` を呼び出せます。

- **1 枚画像または 1〜5 表情制作**：**メイン画像 1 枚**からの即時生成、または `default` / `running` / `waiting` / `done` / `failed` の状態別スロット割り当てに対応します。
- **被写体切り抜き＆ピクセルフィルタ**：AI 被写体抽出（macOS `Vision` / カラーキー＆エッジ背景除去）、白縁ステッカー輪郭、特徴保持ピクセル化、2.5D 立体ステージプレビューを内蔵しています。
- **即時適用＆ZIP 共有**：`127.0.0.1:19823` 経由でデスクトップ上のペットへワンクリック適用でき、配布用 `.zip` パック（および詳細設定からの Codex 互換 OpenPets v1/v2 スプライトシート出力）にも対応します。

### 2. `hatch-pet` スキルと CLI ワークフロー

Antigravity の会話内で 1 文のプロンプトから新規ペットを生成したり、暗い室内で撮影した実写ペット写真を 2 頭身ちびキャラ／16-bit ドット絵マスコット（`pixel-game`、`chibi-sticker`、`tamago-lcd`、`geek-buddy`）として再描画して即時適用できます。CLI からの直接登録も可能です。

```bash
node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" \
  --id "my-shiba" \
  --name "アメリカーノ柴犬" \
  --render pixel \
  --cutout auto \
  --sticker \
  --default "./my-shiba.png"
```

---

<p align="center">
  <img src="./docs/assets/readme/ja/section-architecture.svg" width="100%" alt="05 システム構成とセキュリティ境界" />
</p>

<p align="center">
  <img src="./docs/assets/readme/ja/architecture.svg" width="100%" alt="PetPet 3 層システム構成図：Antigravity IDE、macOS/Windows ネイティブオーバーレイ、内蔵 60 種＋ローカルスキン資産層" />
</p>

### ローカルセキュリティとプライバシー境界

PetPet は最小権限の原則に基づきローカル環境内で動作します（詳細は [SECURITY.md](./SECURITY.md) を参照）：

- **ループバック限定バインド（`127.0.0.1:19823`）**：Studio・Hook サーバーは `127.0.0.1` のみをリッスンし（`0.0.0.0` 非公開）、`localhost` の `Origin` ホワイトリストと更新系エンドポイントでの `X-PetPet-Studio: 1` ヘッダー（Windows ローカル Hook は `X-PetPet-Hook`）を検証します。
- **非ブロッキング Hook ブリッジ（`plugin/hooks.json` -> `petpet-emit.mjs`）**：macOS ではネイティブ `./bin/petpet-emit` バイナリからユーザー所有の Unix ドメインソケット（`~/.petpet/*.sock`）へ通知し、Windows では `800ms` タイムアウト付きで `http://127.0.0.1:19823/hook-event` へ送信します。オーバーレイ未起動時も終了コード `0` で即座に復帰し、IDE のツール実行を妨げません。
- **ZIP パス検証と個人資産分離**：`.zip` インポート展開前にエントリ一覧を検査して絶対パスや `..` パストラバーサルを拒否します。個人写真やカスタムスキンは `~/.petpet/local-skins/` と `~/.petpet/exports/` 内に保持されます。

---

<p align="center">
  <img src="./docs/assets/readme/ja/section-build.svg" width="100%" alt="06 ソースビルドと OpenPets v2" />
</p>

### ソースコードからのビルド

**macOS 開発環境**（`Node.js 20+`、`pnpm 10+`、Xcode Command Line Tools が必要。Go 環境は不要）：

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

**主な開発スクリプト**：

```bash
pnpm dev                     # PetPet Studio ローカル開発サーバーを起動
pnpm build                   # engine、studio (web + 単一 HTML mcp)、mcp-server をビルド
pnpm typecheck               # TypeScript 型チェックを実行
pnpm test                    # @petpet/engine ユニットテストを実行
pnpm validate:skins          # 内蔵 54 種スキンと skins/registry.json を検証
pnpm test:emitter            # クロスプラットフォーム Hook エミッタ統合テスト
pnpm build:overlay:universal # macOS arm64 + x86_64 ユニバーサルバイナリをビルド (macOS)
pnpm package:release         # macOS 配布用リリース ZIP と SHA256SUMS.txt を生成
```

Windows ブリッジテストおよびリリースパッケージ生成：

```powershell
node tools/test-windows-bridge.mjs
powershell -ExecutionPolicy Bypass -File .\scripts\package-release-windows.ps1
```

### OpenPets v2 `8×11` スプライトシート仕様

`@petpet/engine` と両 OS のネイティブ描画エンジンは、**Simple 1〜5 表情パック（`pet.json`）** と **OpenPets v1（9 行）／v2（11 行）** スプライトシート（1 セル `192 × 208 px`、8 列、v2 全体 `1536 × 2288 px`）の双方に対応しています。

| 行 | アクション ID | フレーム数 / FPS | 役割 |
| :--- | :--- | :--- | :--- |
| `R0` | `idle` | 6f @ 6 fps | 待機・呼吸ループ |
| `R1` / `R2` | `running-right` / `running-left` | 各 8f @ 10 fps | 左右への移動 |
| `R3` / `R4` | `waving` / `jumping` | 4f @ 6 fps / 5f @ 8 fps | 挨拶・タスク完了ジャンプ |
| `R5` | `failed` | 8f @ 12 fps | エラー発生時のシェイク反応 |
| `R6` / `R7` / `R8` | `waiting` / `running` / `review` | 各 6f @ 6–8 fps | 入力待ち・ツール実行中・コードレビュー |
| `R9` / `R10` | `look-1` / `look-2` | 各 8f @ 8 fps | v2 拡張：時計回り 16 方向の視線追従（`0°〜337.5°`、`22.5°` 刻み） |

### リポジトリ構成

- `packages/engine`：OpenPets v1/v2 仕様、手続き型モーション曲線、切り抜き＆ピクセル化フィルタ、多言語辞書、ZIP 検証
- `packages/studio`：React + Vite スキン工房（Web 版 `dist-web/` および単一ファイル `studio.html` MCP App）
- `packages/macos-overlay`：Swift 製ネイティブ macOS オーバーレイ（`PetPetOverlay.app`）および `petpet-emit` / `petpet-cutout` / `petpet-clean-sprite` CLI
- `packages/windows-overlay`：C# / `.NET 8 WPF` 製ネイティブ Windows 10/11 オーバーレイ（`PetPetOverlay.csproj`）
- `plugin/`：Antigravity プラグイン定義（`plugin.json`、`hooks.json`、`mcp_config.json`）、MCP サーバー、`petpet-emit.mjs`、`hatch-pet` スキル
- `skins/`：9 テーマ・54 種のオリジナル `CC0-1.0` スキンと `registry.json`
- `site/`：中・英・日 3 言語対応インタラクティブ紹介サイトおよび静的検証スクリプト
- `scripts/`：macOS / Windows 向けビルド不要インストーラ、ソース導入、リリース生成、アンインストールスクリプト
- `tools/`：スキン検証、Hook CLI テスト、Windows ブリッジ検証スクリプト

### コントリビューションとライセンス

機能改善の Pull Request や `skins/` へのオリジナル `CC0-1.0` スキン投稿を歓迎します。検証手順と投稿ルールは [CONTRIBUTING.md](./CONTRIBUTING.md) を参照してください。

- **コードライセンス**：[MIT](./LICENSE)
- **内蔵スタータースキン（`skins/*`）**：`CC0-1.0`（各スキンの `pet.json` および [`skins/registry.json`](./skins/registry.json) に明記）
