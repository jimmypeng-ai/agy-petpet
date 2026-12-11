**English** · [中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Deutsch](README.de.md) · [Español](README.es.md)

<p align="center">
  <a href="https://jimmypeng-ai.github.io/agy-petpet/"><img src="./docs/assets/readme/hero.png" width="100%" alt="PetPet — a friendly Antigravity companion plugin, illustrated with a cream kitten, an apricot Shiba and a mint slime"></a>
</p>

# PetPet

**A pet companion for your Antigravity workflow.** Install the AGY plugin, pick a pet in chat, and keep a little company beside your work.

[![Release](https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?style=flat&color=d16d32)](https://github.com/jimmypeng-ai/agy-petpet/releases/latest) [![CI](https://img.shields.io/github/actions/workflow/status/jimmypeng-ai/agy-petpet/ci.yml?branch=main&style=flat&label=CI)](https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/code-MIT-6c8d70?style=flat)](LICENSE)

[Browse 60 pets](https://jimmypeng-ai.github.io/agy-petpet/) · [Install in AGY](#quick-start) · [What gets installed](#what-gets-installed) · [Contribute](CONTRIBUTING.md)

<p align="center">
  <img src="./docs/assets/readme/studio-en.png" width="100%" alt="Real PetPet Studio interface: 60-pet gallery, articulated Shiba preview, task-state controls, and an explicit Apply action">
</p>

*Actual Studio interface. The same workshop is available through AGY's MCP interface; the screenshot shows the standalone workshop view.*

## What gets installed?

PetPet is used from **AGY conversations and the PetPet Studio plugin**, with a floating pet beside your workspace:

- **Inside AGY:** open Studio, browse companions, and ask the MCP tools to switch your pet.
- **Beside your work:** a floating pet reacts to task activity. Its compact capsule provides conversation controls and notifications.
- **Behind the scenes:** the installer registers the plugin, MCP server, and `hatch-pet` skill, then starts a native rendering helper.

Studio is the embedded MCP interface. The native helper draws the floating pet above your workspace. On macOS the helper is named `PetPetOverlay.app`; on Windows it is `PetPetOverlay.exe`.

You can use the plugin from AGY without treating the helper as a separate daily app. If the pet is not visible, ask AGY to start PetPet’s background helper. Closing the helper also closes the floating pet.

<a id="quick-start"></a>

## Start in AGY

**Requirements:** Antigravity, Node.js 18+, and either macOS 13+ (Apple Silicon or Intel) or Windows 10/11 x64. Prebuilt packages need no local compiler.

Copy this into an AGY conversation:

```text
Install PetPet from https://github.com/jimmypeng-ai/agy-petpet.
Use the latest release for my operating system, register the AGY plugin,
MCP tools and hatch-pet skill, and start its floating companion helper.
Check that the companion is running, then open PetPet Studio inside AGY.
```

Once setup is complete, try:

```text
Open PetPet Studio and show me the available companions.
```

```text
Switch my PetPet companion to voxel-shiba-3d.
```

The installer starts the helper. If AGY has not picked up the new tools, reload AGY and open a new conversation.

<details>
<summary>Prefer a terminal command or a ZIP download?</summary>

**macOS**

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh)
```

**Windows — PowerShell**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

**Manual installation:** download the matching [Release ZIP](https://github.com/jimmypeng-ai/agy-petpet/releases/latest), extract it, and run `install.command` on macOS or `install.cmd` on Windows. These routes set up the same plugin and helper. See the [installation and removal notes](docs/DEVELOPMENT.md#installation-details-and-removal) for paths and troubleshooting.

</details>

<a id="core-capabilities"></a>
<a id="60-built-in-pets"></a>

## Find your companion

**60 built-in pets:** 6 articulated True-3D characters and 54 `CC0-1.0` 2.5D skins. Explore Shibas, capybaras, cats, slimes, dragons, and more in the [live catalog](https://jimmypeng-ai.github.io/agy-petpet/).

Choose a character to preview it; **Apply** switches the floating companion. Or copy its **Use in AGY** prompt and send it in your conversation. Transparent padding passes clicks through, while the pet and its controls stay interactive.

<a id="petpet-studio--hatch-pet"></a>

## Make it yours

Use one image or up to five expressions in Studio, preview task states, and export a shareable skin ZIP. `hatch-pet` gives AGY a workflow for creating a companion from a short description or a reference image, using the image tools available in your AGY environment.

| AGY tool | What you use it for |
| --- | --- |
| `open_studio` | Open the pet workshop inside AGY |
| `list_skins` | List all 60 built-ins and local exports |
| `select_skin` | Switch the running companion and report whether the bridge confirmed it |

## Languages

This README is available in **English, Chinese, Japanese, Korean, German, and Spanish**. The application and website currently support **English, Simplified Chinese, and Japanese**. README translations do not imply that every application screen has those six languages.

<a id="architecture-security--compatibility"></a>

## Build, contribute, and explore

[Development guide](docs/DEVELOPMENT.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)

The AGY plugin lives in `plugin/`, Studio in `packages/studio/`, and the native helpers in `packages/macos-overlay/` and `packages/windows-overlay/`. The local bridge listens on loopback at `127.0.0.1:19823`.

Code is [MIT licensed](LICENSE). The 54 bundled skin packs declare `CC0-1.0` in their [registry](skins/registry.json). Original skins and translations are welcome.
