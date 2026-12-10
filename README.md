English · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

# PetPet

[![GitHub Stars](https://img.shields.io/github/stars/jimmypeng-ai/agy-petpet?style=flat-square&color=292e2b)](https://github.com/jimmypeng-ai/agy-petpet/stargazers) [![Latest Release](https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?style=flat-square&color=4a5d4e&label=release)](https://github.com/jimmypeng-ai/agy-petpet/releases) [![CI](https://img.shields.io/github/actions/workflow/status/jimmypeng-ai/agy-petpet/ci.yml?branch=main&style=flat-square&color=475569&label=ci)](https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml) [![Code: MIT](https://img.shields.io/badge/code-MIT-60675f?style=flat-square)](./LICENSE) [![Skins: CC0-1.0](https://img.shields.io/badge/skins-CC0--1.0-3d5a45?style=flat-square)](./skins/registry.json) [![Platform: macOS | Windows](https://img.shields.io/badge/platform-macOS_%7C_Windows-5b533b?style=flat-square)](https://github.com/jimmypeng-ai/agy-petpet/releases) [![Live Playground: 60 pets](https://img.shields.io/badge/live_playground-60_pets-3b4d63?style=flat-square)](https://jimmypeng-ai.github.io/agy-petpet/)

Open-source native **True-3D & 2.5D desktop companion** and **skin studio** for **Antigravity (AGY)** across **macOS (`arm64 + x86_64`)** and **Windows 10/11 (`x64`)**. Floats above your workspace with hit-test click pass-through, pairs **60 royalty-free built-in pets** (6 articulated Soft-Clay & Voxel 3D rigs + 54 `CC0-1.0` 2.5D skins) with a **floating AGY session capsule**, and turns any pet photo or 1-sentence prompt into a live desktop skin.

**[Live Playground →](https://jimmypeng-ai.github.io/agy-petpet/)** · **[Core Capabilities](#core-capabilities)** · **[Quick Start (60s)](#quick-start)** · **[60 Built-in Pets](#60-built-in-pets)** · **[Studio & hatch-pet](#petpet-studio--hatch-pet)** · **[Architecture & Security](#architecture-security--compatibility)**

<p align="center">
  <a href="https://jimmypeng-ai.github.io/agy-petpet/"><img src="./docs/assets/hero-showcase.png" width="100%" alt="PetPet v0.2.0 desktop companion for Antigravity on macOS and Windows: compact 3-zone floating dock, context composer with file and command autocomplete, and multi-result session pager alongside rendered 3D pets"></a>
</p>

---

## Core Capabilities

PetPet connects Antigravity session lifecycle events directly to a hardware-accelerated native desktop overlay and a local MCP skin workshop:

| Capability | What it does | Platform |
| --- | --- | --- |
| **Native True-3D & 2.5D overlay** | Always-on-top transparent companion with hit-test click pass-through outside pet and capsule bounds (`SceneKit` + `CATransform3D` on macOS; `.NET 8 WPF Viewport3D` + Win32 layered hit-testing on Windows) | **macOS 13+** (`arm64 + x86_64`) · **Windows 10/11** (`x64`) |
| **Floating AGY session capsule** | Auto-discovers local Antigravity `LanguageServer` Connect RPC endpoints; idles as a 3-zone dock (`New Chat` · `Voice Dictation` · `Result Bell`) and expands for `@file` / `/command` autocomplete, mid-run steering, and result paging | **macOS · Windows** |
| **60 royalty-free built-in pets** | 6 articulated procedural True-3D rigs (Soft-Clay PBR & Voxel) + 54 `CC0-1.0` 2.5D skins across 9 art directions with 6 species-specific locomotion profiles and 10 click reactions | **macOS · Windows** |
| **PetPet Studio (Web & MCP App)** | Local workshop (`127.0.0.1:19823/studio` and `open_studio` MCP tool) for 1-image or 5-state skin authoring, AI foreground cutout, white sticker outlines, pixelation, OpenPets v1/v2 `8x11` sprite-sheet baking, and `.zip` export | **Antigravity MCP · Web** |
| **`hatch-pet` 1-photo & prompt rescue** | Built-in Antigravity skill and CLI (`petpet-install-skin.mjs`) that turns a 1-sentence prompt or dim phone pet photo into a 2-head chibi or 16-bit pixel skin and hot-swaps it locally | **Antigravity Skill · CLI** |
| **Drop-in 3D models & local hot-reload** | Watches `~/.petpet/local-skins/` (`%USERPROFILE%\.petpet\local-skins\` on Windows) and `~/.codex/pets/` for `.usdz`, `.scn`, `.obj`, `.png`, `.webp`, `.svg`, `.gif`, and `.zip` packs | **macOS · Windows** |
| **Live trilingual UI** | Hot-switches menus, Control Center, floating capsule, and PetPet Studio across `System`, English (`en`), Simplified Chinese (`zh-CN`), and Japanese (`ja`) without restarting | **macOS · Windows · Web** |

---

## Quick Start

**Explore online first (no install):** Preview all 60 built-in pets, locomotion profiles, and interactive session states in the **[Live Playground](https://jimmypeng-ai.github.io/agy-petpet/)**.

**Install locally (~60 seconds, no compiler setup required):** Prebuilt release archives install `PetPetOverlay` and link the Antigravity plugin (`hooks.json`, `PetPet Studio` MCP server, and `hatch-pet` skill) in one command.

### 1. Run the one-line installer

**macOS (macOS 13+, Universal `arm64 + x86_64`):**

```bash
bash <(curl -fsSL "https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh")
```

**Windows 10 / 11 (`x64`, PowerShell):**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

<details>
<summary>Manual Release ZIP install, macOS Gatekeeper / Windows SmartScreen notes & uninstall</summary>

- **macOS Manual Release ZIP**:
  1. Download `PetPet-v*-macos-universal.zip` from [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) and extract it.
  2. Double-click `install.command` (or run `bash install.command` in Terminal).
  3. Copies `PetPetOverlay.app` into `~/Applications/`, links the Antigravity plugin at `~/.gemini/config/plugins/petpet`, clears quarantine attributes, and launches the companion.
- **Windows Manual Release ZIP**:
  1. Download `PetPet-v*-windows-x64.zip` from [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) and extract it.
  2. Run `install.cmd` (or execute `powershell -ExecutionPolicy Bypass -File .\install.ps1`).
  3. Deploys `PetPetOverlay`, built-in skins, and `studio.html`, registers `%USERPROFILE%\.gemini\config\plugins\petpet`, and starts the system tray and overlay window.
- **Unsigned open-source build notes**:
  - **macOS Gatekeeper**: If you move `PetPetOverlay.app` manually without running `install.command` and macOS prompts to verify the developer, Control-click `PetPetOverlay.app` -> **Open** once, or run `xattr -dr com.apple.quarantine ~/Applications/PetPetOverlay.app`.
  - **Windows SmartScreen**: If Microsoft Defender SmartScreen prompts on an unsigned open-source `.exe`, verify the release `SHA256SUMS.txt` and choose **More info** -> **Run anyway**.
- **Uninstall**:
  - **macOS**:
    ```bash
    bash scripts/uninstall-macos.sh
    # Append --purge-skins to also remove ~/.petpet/local-skins/
    ```
  - **Windows**:
    ```powershell
    powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-windows.ps1
    # Append -PurgeSkins to also remove %USERPROFILE%\.petpet\local-skins\
    ```

</details>

### 2. Send ready-to-paste prompts in Antigravity

- **Open PetPet Studio inside Antigravity (`open_studio`):**
  ```text
  Open PetPet Studio so I can browse built-in skins, preview 2.5D motion, and export a custom desktop pet pack.
  ```
- **Hatch a custom mascot from a 1-sentence brief (`hatch-pet`):**
  ```text
  Use hatch-pet to create a 16-bit pixel Shiba Inu holding an iced latte with a white sticker outline and switch my desktop pet to it.
  ```
- **Rescue a low-light pet photo into a chibi skin (`hatch-pet`):**
  ```text
  Use hatch-pet to turn ./my-pet.jpg into a crisp 2-head chibi sticker desktop pet while preserving coat markings and eye color, then apply it live.
  ```
- **List installed & starter skin packs (`list_skins`):**
  ```text
  List available PetPet starter and custom exported desktop pet skin packs.
  ```

---

## Desktop Engine & Built-in Pets

### 1. Native True-3D & 2.5D Desktop Engine

<p align="center">
  <img src="./docs/assets/three-d-showcase.png" width="100%" alt="Six native procedural True-3D desktop pet rigs rendered in SceneKit and WPF Viewport3D: Voxel Geek Shiba, Soft-Clay Cloud Slime, Soft-Clay Zen Capybara, Voxel Terminal Cat, Soft-Clay Mochi Bunny, and Voxel Jade Dragon">
</p>

- **Hardware-Accelerated Native Rendering**: On macOS, `PetPetOverlay.app` renders procedural Soft-Clay PBR and articulated Voxel rigs in Swift `SceneKit` (3-point studio lighting) alongside `CATransform3D` depth relief at `.statusBar` window level across full-screen Spaces. On Windows 10/11, `PetPetOverlay.exe` uses C# / `.NET 8 WPF` `Viewport3D` (`PerspectiveCamera` + procedural `MeshGeometry3D`) and `NearestNeighbor` pixel sprite rendering with Win32 `user32.dll` layered hit-test pass-through and DPI-aware Antigravity window snapping.
- **6 Species-Specific 2.5D Locomotion Profiles**: Replaces uniform horizontal swaying with deterministic motion curves matched to each character's silhouette—`loafCalm` (Calm Loaf), `floatOrbit` (Floating Orbit), `jellyBounce` (Jelly Bounce), `mechKeystroke` (Mechanical Cadence), `agileTrot` (Agile Trot), and `perchSnap` (Perch & Hop)—paired with 10 click-reaction archetypes.

### 2. Floating Session Capsule & Live Trilingual UI

- **Automatic Local Session Discovery**: Scans running Antigravity `LanguageServer` Connect RPC processes (`--csrf_token` and extension port), caches the active endpoint in `state.json`, and reconnects automatically across editor restarts.
- **3-Zone Dock & Context Composer**: Idles as a compact pill (`New Chat` · `Voice Dictation` · `Bell Result Badge`) and expands on click into a prompt bar with `@` workspace file autocomplete, `/` slash-command autocomplete, active-turn follow-up or stop controls, and a `< 1 / N >` result history pager. Clicking outside collapses the composer without stealing editor focus.
- **Live Localization Without Restart**: Stores `system`, `en`, `zh-CN`, or `ja` in `~/.petpet/state.json` (`%USERPROFILE%\.petpet\state.json` on Windows). Switching languages from the macOS Menu Bar or Windows System Tray hot-refreshes menu items, the 3-tab Control Center, the floating capsule, and `PetPet Studio` (`?lang=`, `localStorage('petpet.locale')`, and `navigator.language`).

<a id="60-built-in-pets"></a>

### 3. 60 Royalty-Free Built-in Pets

#### 6 Native Procedural True-3D Rigs

| Pet ID | Character | Material & Articulation |
| :--- | :--- | :--- |
| `clay-slime-3d` | 3D Clay Cloud Slime | Matte mint soft-clay shader, fluffy cloud crown, and orbiting gold star |
| `voxel-shiba-3d` | 3D Voxel Geek Shiba | Articulated voxel Shiba with independent head, ear, tail, and typing paws |
| `clay-capy-3d` | 3D Clay Zen Capybara | Warm matte clay capybara balancing a breathing-synced 3D tangerine |
| `voxel-cat-3d` | 3D Voxel Terminal Cat | Deep-slate voxel hacker cat with emerald specular eyes and swaying tail |
| `clay-bunny-3d` | 3D Clay Mochi Bunny | Cream soft-clay bunny with independent lop ears holding a 3D carrot |
| `voxel-dragon-3d` | 3D Voxel Jade Dragon | Jade voxel whelp with golden horns and articulated flapping wings |

#### 54 Built-in `CC0-1.0` 2.5D Skins Across 9 Art Directions (6 per Theme)

- **Elemental Pixel Mons**: `ember-sprite`, `volt-bun`, `aqua-shell`, `sprout-dino`, `star-drake`, `slime-king`
- **Cozy Storybook**: `capy-zen`, `shiba-coder`, `red-panda`, `calico-loaf`, `matcha-frog`, `cream-hedgehog`
- **Designer Toy 3D**: `astro-bear`, `cloud-bunny`, `mecha-duck`, `dream-whale`, `sakura-fox`, `honey-bee-cub`
- **Cyber Geek Buddies**: `cat-terminal`, `pixel-bot`, `keycap-mech`, `cyber-octopus`, `gpu-furnace`, `glitch-fox`
- **Sweet Treats**: `boba-duck`, `onigiri-san`, `taiyaki-fish`, `coffee-spirit`, `pudding-pup`, `dumpling-bun`
- **Anime Fantasy**: `axolotl-axl`, `moon-moth`, `witch-cat`, `crystal-deer`, `cloud-slime`, `lantern-spirit`
- **Eastern Mythic Beasts**: `jade-dragon`, `lion-dance-cub`, `bamboo-panda`, `lucky-koi`, `cloud-qilin`, `moon-rabbit`
- **Retro Arcade Pixel**: `tamago-chick`, `chest-mimic`, `mushroom-kin`, `alien-invader`, `ghost-shell`, `frost-pengu`
- **Felted & Knitted Plush**: `wool-lamb`, `crochet-bear`, `plush-seal`, `felt-owl`, `knit-corgi`, `plush-frog-hat`

<p align="center">
  <img src="./docs/assets/skins-gallery.png" width="100%" alt="Gallery of 54 built-in CC0-1.0 2.5D desktop pet skins across 9 art directions">
</p>

#### Drop-In `.usdz` / `.scn` / `.obj` 3D Models & Local Assets

Drop standard `.usdz`, `.scn`, or `.obj` 3D models—or standalone `.png`, `.webp`, `.svg`, animated `.gif`, and `.zip` skin archives—directly into your private local skins directory for instant directory-watched hot-reload:

- **macOS Private Skins Path**: `~/.petpet/local-skins/`
- **Windows Private Skins Path**: `%USERPROFILE%\.petpet\local-skins\`
- **Compatible Directories**: Automatically scans `~/.codex/pets/` and local Studio exports while keeping personal assets strictly outside the Git repository.

---

## PetPet Studio & hatch-pet

<p align="center">
  <img src="./docs/assets/studio-pipeline.png" width="100%" alt="PetPet Studio and hatch-pet pipeline: 1-photo or prompt input, 5 art presets with OpenPets v2 8x11 sprite-sheet baking, and instant local hot-swap over 127.0.0.1:19823">
</p>

### 1. PetPet Studio Workshop (Web & MCP App)

Open the local workshop from the Control Center (`http://127.0.0.1:19823/studio`) or invoke the Antigravity MCP tools `open_studio` and `list_skins`:

- **1-Image or 5-State Authoring**: Build a complete companion from **1 primary image** or assign 1–5 state expressions (`default`, `running`, `waiting`, `done`, `failed`).
- **Foreground Cutout & Pixel Filters**: Native macOS `Vision` AI foreground extraction, color-key and edge matting, white chibi sticker outlines, feature-preserving pixelation, and a live 2.5D depth preview stage.
- **Instant Local Hot-Swap & ZIP Export**: Push skins directly to the active desktop overlay over `127.0.0.1:19823`, or export a shareable `.zip` pack (with optional Codex-compatible OpenPets v1/v2 sprite-sheet baking).

### 2. `hatch-pet` Skill & CLI Workflow

Inside Antigravity, `hatch-pet` generates a custom mascot from a one-line prompt or rescues a dim, cluttered phone pet photo into a 2-head chibi or 16-bit pixel companion (`pixel-game`, `chibi-sticker`, `tamago-lcd`, `geek-buddy`). You can also clean, install, hot-switch, and package any local PNG from the terminal:

```bash
node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" \
  --id "iced-latte-shiba" \
  --name "Iced Latte Shiba" \
  --render pixel \
  --cutout auto \
  --sticker \
  --default "./my-shiba.png"
```

---

## Architecture, Security & Compatibility

<p align="center">
  <img src="./docs/assets/architecture.svg" width="100%" alt="PetPet 3-layer system architecture: Antigravity IDE layer, native macOS SceneKit and Windows WPF overlay layer, and 60 built-in plus private local skin ecosystem">
</p>

- **System requirements**: macOS 13.0+ (`arm64` Apple Silicon & `x86_64` Intel universal binary) or Windows 10 / 11 (`x64`). Integrates with Antigravity via `plugin/plugin.json`, `plugin/hooks.json`, and `plugin/mcp_config.json`.
- **Loopback-only bridge (`127.0.0.1:19823`)**: Local Studio and hook endpoints bind strictly to `127.0.0.1` (never `0.0.0.0`), enforce a `localhost` `Origin` allowlist, and require `X-PetPet-Studio: 1` on Studio mutation requests (`X-PetPet-Hook` for Windows local hook events). See [SECURITY.md](./SECURITY.md).
- **Non-blocking cross-platform hook emitter (`plugin/hooks.json` -> `petpet-emit.mjs`)**: Delegates to the native `./bin/petpet-emit` Mach-O binary over user-owned Unix domain sockets (`~/.petpet/*.sock`) on `darwin`, and posts to `http://127.0.0.1:19823/hook-event` with an `800ms` timeout on `win32`—exiting `0` silently if unreachable so IDE tool calls never block.
- **Archive & path safety**: Skin `.zip` imports inspect entries before extraction to reject absolute paths or `..` traversal segments. Personal photos and custom skins stay inside `~/.petpet/local-skins/` and `~/.petpet/exports/` with zero telemetry or cloud uploads.

<details>
<summary>Build from Source & Workspace Structure</summary>

**macOS Development** (`Node.js 20+`, `pnpm 10+`, and Xcode Command Line Tools — no Go dependency):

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
pnpm build:overlay:universal # Build macOS arm64 + x86_64 universal binaries
pnpm package:release         # Assemble macOS zero-build release ZIP and SHA256SUMS.txt
```

Windows bridge test & release packaging:

```powershell
node tools/test-windows-bridge.mjs
powershell -ExecutionPolicy Bypass -File .\scripts\package-release-windows.ps1
```

**Repository Structure**:

- `packages/engine`: OpenPets v1/v2 spec, procedural motion curves, cutout & pixelation filters, i18n dictionaries, and ZIP validator
- `packages/studio`: React + Vite skin studio (`dist-web/` standalone build and single-file `studio.html` MCP app)
- `packages/macos-overlay`: Native Swift macOS overlay (`PetPetOverlay.app`) + `petpet-emit`, `petpet-cutout`, and `petpet-clean-sprite` CLIs
- `packages/windows-overlay`: Native C# / `.NET 8 WPF` Windows 10/11 overlay (`PetPetOverlay.csproj`)
- `plugin/`: Antigravity plugin manifests (`plugin.json`, `hooks.json`, `mcp_config.json`), MCP server, `petpet-emit.mjs`, and `hatch-pet` skill
- `skins/`: 54 original `CC0-1.0` starter skins across 9 visual themes + `registry.json`
- `site/`: Trilingual interactive showcase website and static verification script
- `scripts/`: Zero-build quick installers, source installers, release packagers, and uninstallers for macOS & Windows
- `tools/`: Skin registry validator, docs asset renderer, emitter CLI tests, and Windows bridge verification suite

</details>

<details>
<summary>OpenPets v2 Sprite Sheet Specification (8x11 Grid, 1536x2288 px)</summary>

`@petpet/engine` and both native desktop renderers support **Simple 1–5 expression packs (`pet.json`)** as well as **OpenPets v1 (9 rows) / v2 (11 rows)** sprite sheets (`192 x 208 px` per cell, `8` columns, `1536 x 2288 px` for v2):

| Row | Action ID | Frames / FPS | Purpose |
| :--- | :--- | :--- | :--- |
| `R0` | `idle` | 6f @ 6 fps | Idle breathing loop |
| `R1` / `R2` | `running-right` / `running-left` | 8f @ 10 fps each | Horizontal movement |
| `R3` / `R4` | `waving` / `jumping` | 4f @ 6 fps / 5f @ 8 fps | Greeting & task completion celebration |
| `R5` | `failed` | 8f @ 12 fps | Error / failed command shake |
| `R6` / `R7` / `R8` | `waiting` / `running` / `review` | 6f @ 6–8 fps each | Waiting for input, active tool execution, code review |
| `R9` / `R10` | `look-1` / `look-2` | 8f @ 8 fps each | v2 extension: 16 clockwise gaze directions (`0-337.5 deg` in `22.5 deg` steps) |

</details>

## Contributing & License

Code improvements and original `CC0-1.0` skin submissions to `skins/` are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) for local validation steps and [CHANGELOG.md](./CHANGELOG.md) for release notes.

- **Code License**: [MIT](./LICENSE)
- **Built-in Starter Skins (`skins/*`)**: `CC0-1.0` (declared per skin in `pet.json` and indexed in [`skins/registry.json`](./skins/registry.json))
