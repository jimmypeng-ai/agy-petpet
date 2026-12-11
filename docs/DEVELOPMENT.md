# PetPet development

[Back to README](../README.md)

PetPet combines an Antigravity plugin and MCP workshop with native rendering helpers. See the README for the end-user setup flow.

## Build from source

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


## OpenPets sprite sheets

`@petpet/engine` and both native desktop renderers support **Simple 1–5 expression packs (`pet.json`)** as well as **OpenPets v1 (9 rows) / v2 (11 rows)** sprite sheets (`192 x 208 px` per cell, `8` columns, `1536 x 2288 px` for v2):

| Row | Action ID | Frames / FPS | Purpose |
| :--- | :--- | :--- | :--- |
| `R0` | `idle` | 6f @ 6 fps | Idle breathing loop |
| `R1` / `R2` | `running-right` / `running-left` | 8f @ 10 fps each | Horizontal movement |
| `R3` / `R4` | `waving` / `jumping` | 4f @ 6 fps / 5f @ 8 fps | Greeting & task completion celebration |
| `R5` | `failed` | 8f @ 12 fps | Error / failed command shake |
| `R6` / `R7` / `R8` | `waiting` / `running` / `review` | 6f @ 6–8 fps each | Waiting for input, active tool execution, code review |
| `R9` / `R10` | `look-1` / `look-2` | 8f @ 8 fps each | v2 extension: 16 clockwise gaze directions (`0-337.5 deg` in `22.5 deg` steps) |


## Installation details and removal

The prebuilt installers configure the AGY plugin and start the native helper in one step. They do not configure an operating-system login item. If the companion is absent after a restart, ask AGY to start PetPet's background helper.

On macOS the prebuilt installer places the helper at `~/Applications/PetPetOverlay.app`, stores the plugin at `~/.petpet/plugin`, and links it into `~/.gemini/config/plugins/petpet`. On Windows it uses `%LOCALAPPDATA%\Programs\PetPet` and registers the plugin under `%USERPROFILE%\.gemini\config\plugins\petpet`.

On macOS, if a real directory already exists at the AGY plugin destination, the installer preserves it and reports a warning instead of replacing it. The Windows release installer replaces the PetPet plugin destination with the installed copy, using a junction when available and a copied directory otherwise. An installer exit code alone does not prove that AGY has loaded the plugin.

For a manual ZIP installation, run the included installer rather than copying the executable alone. macOS or Windows may ask for confirmation when opening an unsigned build. Published release archives include SHA-256 checksum files.

From a source checkout, remove the installed integration with:

```bash
bash scripts/uninstall-macos.sh
```

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-windows.ps1
```

Custom skins are preserved by default. The optional `--purge-skins` / `-PurgeSkins` arguments also remove private local skins; choose those only when you intend to delete that data.
