# Changelog

All notable changes to PetPet are documented in this file.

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
