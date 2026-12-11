# Changelog

All notable changes to PetPet are documented in this file.

## [0.2.2] - 2026-12-11

### Changed
- Landing page now leads with a copyable Antigravity installation prompt, with terminal commands and ZIP downloads available as manual alternatives in English, Chinese, and Japanese.
- Studio gallery selections preview a pet; switching the desktop companion requires an explicit Apply action. Built-in pets also provide a copyable AGY switch prompt.
- Transparent space around the pet passes clicks through while the pet and dock remain interactive. The global click-through toggle was removed, and legacy enabled settings are migrated automatically on macOS and Windows.

### Fixed
- Bundled MCP skin metadata preserves all 60 built-in companions when an external registry is missing or incomplete.
- Desktop switching and custom skin application report success only after a positive bridge response; failed or unconfirmed operations no longer appear successful.
- Delayed image loads, imports, and cutouts cannot overwrite a newer Studio selection. Independent expression uploads are retained regardless of completion order.
- Applying an edited built-in pet while disconnected no longer downloads an unrelated skin archive.

### Validation
- Added isolated Studio bridge and MCP regression tests, plus macOS pointer-region geometry checks.
- Landing-page verification and pointer-region checks run in developer CI. Release workflows verify the packaged macOS and Windows archives before uploading them.

## [0.2.1] - 2026-12-10

### Added
- **`select_skin` MCP tool**: Antigravity can switch the desktop pet from chat. It accepts any of the 60 built-in companions plus local skins in `~/.petpet/local-skins` and `~/.petpet-data/exports`.
- **Native bridge routes**: the macOS overlay now serves `POST /select-skin` and `GET /skins` on `127.0.0.1:19823`, matching the Windows overlay. It also handles the `selectSkin` socket event and brings a hidden pet back on screen when the skin changes.
- **60 companions in PetPet Studio**: the gallery lists all 6 True-3D rigs (with a drag-to-orbit Canvas preview) and 54 CC0-1.0 2.5D skins, online or offline. `?templateId=<id>` opens Studio on a given pet.

### Changed
- `list_skins` returns all 60 companions, with the True-3D rigs first.
- `select_skin` calls the loopback HTTP bridge first and uses the macOS socket only as a fallback, so each switch shows one toast.
- Landing site: added a 2-step Antigravity onboarding bar, replaced `Copy CLI` with "Use in AGY" chat prompts on every pet card, and added "Open in Local Studio" links plus a 3-step setup guide on `#/install`.

## [0.2.0] - 2026-12-10

### Added
- **Windows Desktop Companion (`PetPetOverlay.exe`)**: .NET 8 WPF overlay in `packages/windows-overlay/` with the same local HTTP/socket bridge as the macOS app, plus a self-contained `PetPet-v*-windows-x64.zip` release with `install.ps1` / `install.cmd`.
- **Cross-platform `petpet-emit.mjs`**: Node.js event emitter used by plugin hooks on macOS and Windows; bundled in both release archives.
- **Interactive Landing Site**: Static site under `site/` (pet gallery, theme toggle, trilingual copy) with a `site/verify.mjs` check and a GitHub Pages workflow (`.github/workflows/pages.yml`).
- **Trilingual READMEs**: `README.md`, `README.en.md`, and `README.ja.md` with SVG banners and feature cards.
- **i18n**: `zh-CN` / `en` / `ja` localization across `@petpet/engine`, `@petpet/studio`, `@petpet/mcp-server`, and the macOS overlay.

### Changed
- CI now runs `verify` (Ubuntu), `macos-native` (macOS), and `windows-native` (Windows `dotnet build`) jobs; the Release workflow publishes macOS universal and Windows x64 archives.

## [0.1.0] - 2026-12-09

### Added
- **Native macOS Desktop Companion (`PetPetOverlay.app`)**: Pure Swift borderless overlay (`AppKit`, `SceneKit`, `QuartzCore`, `Vision`, `Speech`) with zero Go runtime dependencies and universal `arm64` + `x86_64` support.
- **6 Native SceneKit True-3D Pets (`原生真 3D 精选`)**: `clay-slime-3d`, `voxel-shiba-3d`, `clay-capy-3d`, `voxel-cat-3d`, `clay-bunny-3d`, and `voxel-dragon-3d` featuring 3-point PBR studio lighting and articulated head/ear/tail/wing/paw animation.
- **54 CC0-1.0 Starter Skins (`skins/`)**: 9 distinct art themes (6 pets each) upgraded with hardware-accelerated `CATransform3D` 2.5D depth relief and 6 species-specific locomotion profiles.
- **Native macOS Control Center (`PetControlCenterWindow`)**: 3-tab visual settings window (`宠物衣橱` / `外观与陪伴` / `互动玩法`) plus slimmed right-click menu.
- **Codex-Style Morphing Dock & AGY Sync**: Floating prompt composer with `@` file/`/` command context, macOS speech-to-text, bell notification cards, and live Antigravity endpoint reconnect.
- **PetPet Studio & `hatch-pet` Skill**: 1–5 image web/MCP skin workshop (`@petpet/engine` + `@petpet/studio` + `@petpet/mcp-server`) with Vision subject cutout, pixelization, sticker rim, and `.zip` pack sharing.
- **GitHub Actions CI & Zero-Build macOS Release**: Automated Ubuntu/macOS universal verification and `PetPet-v*-macos-universal.zip` + `SHA256SUMS.txt` release packaging.
