<p align="center">
  <img src="./docs/assets/readme/en/hero.svg" width="100%" alt="PetPet: Open-source native 3D and 2.5D desktop companion and skin studio for Antigravity on macOS and Windows" />
</p>

<p align="center">
  <a href="./README.md">简体中文</a> ·
  <strong>English</strong> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="https://jimmypeng-ai.github.io/agy-petpet/">Live Website</a> ·
  <a href="https://github.com/jimmypeng-ai/agy-petpet/releases">Releases</a>
</p>

<p align="center">
  <a href="https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml"><img src="https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="https://github.com/jimmypeng-ai/agy-petpet/releases"><img src="https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?display_name=tag" alt="Latest GitHub Release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Code-MIT-2563eb.svg" alt="Code License: MIT" /></a>
  <a href="./skins/registry.json"><img src="https://img.shields.io/badge/Skins-CC0--1.0-10b981.svg" alt="Built-in Skins License: CC0-1.0" /></a>
  <img src="https://img.shields.io/badge/Platform-macOS%20%7C%20Windows-fb923c.svg" alt="Supported Platforms: macOS Universal and Windows 10/11 x64" />
</p>

**PetPet** is an open-source native 3D & 2.5D desktop companion and **PetPet Studio** skin workshop built for **Antigravity (AGY)** across **macOS (`arm64 + x86_64`)** and **Windows 10/11 (`x64`)**. It floats above your workspace with hit-test mouse pass-through outside the companion bounds, ships with **60 built-in pets** (6 articulated Soft-Clay & Voxel True-3D rigs + 54 `CC0-1.0` 2.5D skins), integrates a **Codex-style floating session capsule**, and turns a single pet photo or text prompt into a live desktop skin.

<p align="center">
  <img src="./docs/assets/hero-showcase.png" width="100%" alt="PetPet desktop companion showcase: compact 3-zone idle dock, wide context prompt capsule, and session result pager" />
</p>

---

<p align="center">
  <img src="./docs/assets/readme/en/section-quickstart.svg" width="100%" alt="01 Zero-Build Dual-OS Quick Start" />
</p>

No local compiler setup is required for end users. Prebuilt release archives install the native desktop overlay and link the Antigravity plugin (hooks, MCP Studio server, and `hatch-pet` skill) in one step.

### macOS (macOS 13+, Universal `arm64 + x86_64`)

**Option A — One-Line Terminal Install**

```bash
bash <(curl -fsSL "https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh")
```

**Option B — Manual Release ZIP**

1. Download `PetPet-v*-macos-universal.zip` from [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) and extract it.
2. Double-click `install.command` (or run `bash install.command` in Terminal).
3. The installer copies `PetPetOverlay.app` into `~/Applications/`, links the Antigravity plugin into `~/.gemini/config/plugins/petpet`, clears quarantine attributes, and launches the companion.

> **Note on unsigned open-source macOS builds**: If you move `PetPetOverlay.app` manually without running the installer and macOS prompts to verify the developer, Control-click `PetPetOverlay.app` -> **Open** once, or run `xattr -dr com.apple.quarantine ~/Applications/PetPetOverlay.app`.

**Uninstall (macOS)**

```bash
bash scripts/uninstall-macos.sh
# Append --purge-skins to also delete ~/.petpet/local-skins/
```

### Windows 10 / 11 (`x64`)

**Option A — One-Line PowerShell Install**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

**Option B — Manual Release ZIP**

1. Download `PetPet-v*-windows-x64.zip` from [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) and extract it.
2. Run `install.cmd` (or execute `powershell -ExecutionPolicy Bypass -File .\install.ps1`).
3. The script installs `PetPetOverlay`, built-in skins, and `studio.html`, links the Antigravity plugin at `%USERPROFILE%\.gemini\config\plugins\petpet`, and starts the system tray and overlay window.

**Uninstall (Windows)**

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-windows.ps1
```

---

<p align="center">
  <img src="./docs/assets/readme/en/section-capabilities.svg" width="100%" alt="02 Core Capabilities and Capsule" />
</p>

<p align="center">
  <img src="./docs/assets/readme/en/capabilities.svg" width="100%" alt="PetPet core capabilities overview: 6 True-3D rigs and 6 species 2.5D locomotion profiles, 1-photo cutout and hatch-pet flow, Codex-style floating capsule, and live trilingual UI" />
</p>

### 1. Native Dual-OS 3D & 2.5D Companion Engine

- **Hardware-Accelerated Native Rendering**: On macOS, `PetPetOverlay.app` uses Swift `SceneKit` (3-point studio lighting + articulated rigs) and `CATransform3D` depth relief at `.statusBar` window level across full-screen Spaces. On Windows 10/11, `PetPetOverlay.exe` uses C# / `.NET 8 WPF` `Viewport3D` (`PerspectiveCamera` + procedural clay/voxel `MeshGeometry3D`) and `NearestNeighbor` pixel sprite rendering, paired with Win32 `user32.dll` layered hit-test pass-through and DPI-aware Antigravity window snapping.
- **6 Species-Specific 2.5D Locomotion Profiles**: Replaces rigid horizontal swaying with deterministic motion curves matched to each species: `loafCalm`, `floatOrbit`, `jellyBounce`, `mechKeystroke`, `agileTrot`, and `perchSnap`, plus 10 click-reaction archetypes.

### 2. Codex-Style Interactive Session Capsule

- **Automatic Local Session Discovery**: Discovers running Antigravity `LanguageServer` Connect RPC processes (`--csrf_token` and extension port) with endpoint persistence in `state.json` and automatic reconnect.
- **3-Zone Dock & Context Composer**: Idles as a compact pill (`New Chat` · `Voice Input` · `Bell Result Badge`) and expands into a floating prompt bar with `@` file autocomplete, `/` command autocomplete, active-turn follow-up / stop controls, and a multi-result history pager. Clicking outside collapses the composer without stealing editor focus.

### 3. Live Trilingual UI (`System / 简体中文 / English / 日本語`)

- Supports `system`, `zh-CN` (`简体中文`), `en` (`English`), and `ja` (`日本語`), stored in `~/.petpet/state.json` (`%USERPROFILE%\.petpet\state.json` on Windows).
- Switching languages from the macOS Menu Bar or Windows System Tray immediately updates menu items, the 3-tab Control Center, the floating capsule, and `PetPet Studio` (synchronized via `?lang=`, `localStorage('petpet.locale')`, and `navigator.language`) without restarting.

---

<p align="center">
  <img src="./docs/assets/readme/en/section-gallery.svg" width="100%" alt="03 60 Built-in Pets and 3D Drop-In" />
</p>

### 6 Native Procedural True-3D Pets

| Pet ID | Character | Material & Articulation |
| :--- | :--- | :--- |
| `clay-slime-3d` | Soft-Clay Cloud Slime | Matte mint soft-clay shader, fluffy cloud crown, and orbiting gold star |
| `voxel-shiba-3d` | Voxel Geek Shiba | Articulated voxel Shiba with independent head, ear, tail, and typing paws |
| `clay-capy-3d` | Soft-Clay Zen Capybara | Warm matte clay capybara balancing a gently bobbing 3D yuzu orange |
| `voxel-cat-3d` | Voxel Terminal Cat | Deep-slate voxel hacker cat with emerald specular eyes and swaying tail |
| `clay-bunny-3d` | Soft-Clay Mochi Bunny | Cream soft-clay bunny with independent lop ears holding a 3D carrot |
| `voxel-dragon-3d` | Voxel Emerald Dragon | Jade voxel whelp with golden horns and articulated flapping wings |

### 54 Built-in `CC0-1.0` 2.5D Skins Across 9 Art Themes (6 per Theme)

- **Elemental Pixel Beasts**: `ember-sprite`, `volt-bun`, `aqua-shell`, `sprout-dino`, `star-drake`, `slime-king`
- **Cozy Picture-Book**: `capy-zen`, `shiba-coder`, `red-panda`, `calico-loaf`, `matcha-frog`, `cream-hedgehog`
- **Designer Vinyl 3D**: `astro-bear`, `cloud-bunny`, `mecha-duck`, `dream-whale`, `sakura-fox`, `honey-bee-cub`
- **Cyber Geek Buddies**: `cat-terminal`, `pixel-bot`, `keycap-mech`, `cyber-octopus`, `gpu-furnace`, `glitch-fox`
- **Kawaii Cafe Treats**: `boba-duck`, `onigiri-san`, `taiyaki-fish`, `coffee-spirit`, `pudding-pup`, `dumpling-bun`
- **Anime Fantasy Companions**: `axolotl-axl`, `moon-moth`, `witch-cat`, `crystal-deer`, `cloud-slime`, `lantern-spirit`
- **Guochao Eastern Mythic**: `jade-dragon`, `lion-dance-cub`, `bamboo-panda`, `lucky-koi`, `cloud-qilin`, `moon-rabbit`
- **Retro Arcade Pixels**: `tamago-chick`, `chest-mimic`, `mushroom-kin`, `alien-invader`, `ghost-shell`, `frost-pengu`
- **Felt & Knit Plushies**: `wool-lamb`, `crochet-bear`, `plush-seal`, `felt-owl`, `knit-corgi`, `plush-frog-hat`

<p align="center">
  <img src="./docs/assets/skins-gallery.png" width="100%" alt="Gallery of 54 built-in CC0-1.0 2.5D desktop pet skins across 9 visual themes" />
</p>

### Custom `.usdz` / `.scn` / `.obj` 3D Model & Image Drop-In

Drop standard `.usdz`, `.scn`, or `.obj` 3D models (as well as standalone `.png` / `.webp` / `.svg` images, animated `.gif` files, or `.zip` skin archives) directly into your local private skins folder for instant hot-reload:

- **macOS Private Skins Path**: `~/.petpet/local-skins/`
- **Windows Private Skins Path**: `%USERPROFILE%\.petpet\local-skins\`
- **Compatible Directories**: Also scans `~/.codex/pets/` and local Studio exports while keeping personal assets strictly outside the Git repository.

---

<p align="center">
  <img src="./docs/assets/readme/en/section-studio.svg" width="100%" alt="04 PetPet Studio and hatch-pet" />
</p>

<p align="center">
  <img src="./docs/assets/studio-pipeline.png" width="100%" alt="PetPet Studio 1-photo cutout, pixelation, and hatch-pet authoring pipeline" />
</p>

### 1. PetPet Studio Workshop (Web & MCP App)

Launch the local workshop from the Control Center (`http://127.0.0.1:19823/studio`) or invoke the Antigravity MCP tools `open_studio` / `list_skins`:

- **1-Image or 5-State Authoring**: Build a complete companion from **1 primary image** or assign 1–5 per-state expressions (`default`, `running`, `waiting`, `done`, `failed`).
- **Cutout & Pixel Filters**: Includes AI foreground cutout (macOS `Vision` / color-key & edge matte), chibi white sticker outlines, feature-preserving pixelation, and a live 2.5D depth preview stage.
- **Live Hot-Swap & ZIP Export**: Apply directly to the active desktop pet over `127.0.0.1:19823` or export a shareable `.zip` pack (with optional Codex-compatible OpenPets v1/v2 sprite-sheet baking).

### 2. `hatch-pet` Skill & CLI Workflow

Inside Antigravity, ask `hatch-pet` to generate a new mascot from a one-line prompt or rescue a dim, cluttered pet photo into a crisp 2-head chibi or 16-bit pixel companion (`pixel-game`, `chibi-sticker`, `tamago-lcd`, `geek-buddy`). You can also clean, install, and hot-switch any local PNG from the CLI:

```bash
node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" \
  --id "my-shiba" \
  --name "Iced Americano Shiba" \
  --render pixel \
  --cutout auto \
  --sticker \
  --default "./my-shiba.png"
```

---

<p align="center">
  <img src="./docs/assets/readme/en/section-architecture.svg" width="100%" alt="05 Architecture and Security Boundary" />
</p>

<p align="center">
  <img src="./docs/assets/readme/en/architecture.svg" width="100%" alt="PetPet 3-tier system architecture linking Antigravity IDE, Dual-OS Native Overlay, and 60 Built-in plus Local Skins" />
</p>

### Local Security & Privacy Boundary

PetPet runs locally with least-privilege defaults (see [SECURITY.md](./SECURITY.md)):

- **Loopback-Only Studio & Hook Bridge (`127.0.0.1:19823`)**: Binds strictly to `127.0.0.1` (never `0.0.0.0`), enforces a `localhost` `Origin` allowlist, and requires `X-PetPet-Studio: 1` on Studio mutation requests (and `X-PetPet-Hook` for Windows local hook events).
- **Non-Blocking Cross-Platform Hook Emitter (`plugin/hooks.json` -> `petpet-emit.mjs`)**: Delegates to the native `./bin/petpet-emit` Mach-O binary over user-owned Unix domain sockets (`~/.petpet/*.sock`) on `darwin`, and posts to `http://127.0.0.1:19823/hook-event` with an `800ms` timeout on `win32` (exiting `0` silently when unreachable so IDE tool calls never stall).
- **Archive & Path Safety**: Skin `.zip` imports inspect archive entries before extraction to reject absolute paths or `..` traversal segments; personal photos and custom skins stay inside `~/.petpet/local-skins/` and `~/.petpet/exports/`.

---

<p align="center">
  <img src="./docs/assets/readme/en/section-build.svg" width="100%" alt="06 Source Build and OpenPets v2 Spec" />
</p>

### Building from Source

**macOS Development** (`Node.js 20+`, `pnpm 10+`, and Xcode Command Line Tools — zero Go dependency):

```bash
git clone https://github.com/jimmypeng-ai/agy-petpet.git
cd agy-petpet
./scripts/install-macos.sh
```

**Windows Development** (`Node.js 20+`, `pnpm 10+`, and `.NET 8 SDK`):

```powershell
git clone https://github.com/jimmypeng-ai/agy-petpet.git
cd agy-petpet
pnpm install
pnpm build
dotnet build packages/windows-overlay/PetPetOverlay.csproj -c Release
powershell -ExecutionPolicy Bypass -File .\scripts\install-windows.ps1
```

**Workspace Commands**:

```bash
pnpm dev                     # Start PetPet Studio Vite dev server
pnpm build                   # Build engine, studio (web + single-file mcp), and mcp-server
pnpm typecheck               # Typecheck engine, studio, and mcp-server
pnpm test                    # Run @petpet/engine unit tests
pnpm validate:skins          # Validate all 54 built-in skins and skins/registry.json
pnpm test:emitter            # Run cross-platform hook emitter integration tests
pnpm build:overlay:universal # Build macOS arm64 + x86_64 universal binaries (macOS)
pnpm package:release         # Assemble macOS zero-build release ZIP and SHA256SUMS.txt
```

Windows bridge test & release packaging:

```powershell
node tools/test-windows-bridge.mjs
powershell -ExecutionPolicy Bypass -File .\scripts\package-release-windows.ps1
```

### OpenPets v2 `8×11` Sprite Sheet Specification

`@petpet/engine` and both native desktop renderers support **Simple 1–5 expression packs (`pet.json`)** as well as **OpenPets v1 (9 rows) / v2 (11 rows)** sprite sheets (`192 × 208 px` per cell, `8` columns, `1536 × 2288 px` for v2):

| Row | Action ID | Frames / FPS | Purpose |
| :--- | :--- | :--- | :--- |
| `R0` | `idle` | 6f @ 6 fps | Idle breathing loop |
| `R1` / `R2` | `running-right` / `running-left` | 8f @ 10 fps each | Horizontal movement |
| `R3` / `R4` | `waving` / `jumping` | 4f @ 6 fps / 5f @ 8 fps | Greeting & task completion celebration |
| `R5` | `failed` | 8f @ 12 fps | Error / failed command shake |
| `R6` / `R7` / `R8` | `waiting` / `running` / `review` | 6f @ 6–8 fps each | Waiting for input, active tool execution, code review |
| `R9` / `R10` | `look-1` / `look-2` | 8f @ 8 fps each | v2 extension: 16 clockwise gaze directions (`0°–337.5°` in `22.5°` steps) |

### Repository Structure

- `packages/engine`: OpenPets v1/v2 spec, procedural motion curves, cutout & pixelation filters, i18n dictionaries, and ZIP validator
- `packages/studio`: React + Vite skin studio (`dist-web/` standalone build and single-file `studio.html` MCP app)
- `packages/macos-overlay`: Native Swift macOS overlay (`PetPetOverlay.app`) + `petpet-emit`, `petpet-cutout`, and `petpet-clean-sprite` CLIs
- `packages/windows-overlay`: Native C# / `.NET 8 WPF` Windows 10/11 overlay (`PetPetOverlay.csproj`)
- `plugin/`: Antigravity plugin manifests (`plugin.json`, `hooks.json`, `mcp_config.json`), MCP server, `petpet-emit.mjs`, and `hatch-pet` skill
- `skins/`: 54 original `CC0-1.0` starter skins across 9 visual themes + `registry.json`
- `site/`: Trilingual interactive showcase website and static verification script
- `scripts/`: Zero-build quick installers, source installers, release packagers, and uninstallers for macOS & Windows
- `tools/`: Skin registry validator, emitter CLI tests, and Windows bridge verification suite

### Contributing & License

Contributions to the codebase and original `CC0-1.0` skin submissions to `skins/` are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) for validation steps.

- **Code License**: [MIT](./LICENSE)
- **Built-in Starter Skins (`skins/*`)**: `CC0-1.0` (declared per skin in `pet.json` and indexed in [`skins/registry.json`](./skins/registry.json))
