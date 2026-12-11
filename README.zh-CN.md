[English](README.md) · **中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Deutsch](README.de.md) · [Español](README.es.md)

<p align="center">
  <a href="https://jimmypeng-ai.github.io/agy-petpet/zh/"><img src="./docs/assets/readme/hero.png" width="100%" alt="PetPet：陪你使用 Antigravity 的宠物插件，奶油白小猫、杏色柴犬与薄荷绿史莱姆组成的明亮主视觉"></a>
</p>

# PetPet

**给 Antigravity 添一只工作搭子。** 装好 AGY 插件，在对话里挑选宠物，让它陪在工作区旁边。

[![Release](https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?style=flat&color=d16d32)](https://github.com/jimmypeng-ai/agy-petpet/releases/latest) [![CI](https://img.shields.io/github/actions/workflow/status/jimmypeng-ai/agy-petpet/ci.yml?branch=main&style=flat&label=CI)](https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/code-MIT-6c8d70?style=flat)](LICENSE)

[逛逛 60 款宠物](https://jimmypeng-ai.github.io/agy-petpet/zh/) · [通过 AGY 安装](#quick-start) · [装好后是什么样](#what-gets-installed) · [参与贡献](CONTRIBUTING.md)

<p align="center">
  <img src="./docs/assets/readme/studio-en.png" width="100%" alt="真实 PetPet Studio 界面：60 款宠物目录、可旋转的柴犬预览、任务状态和确认应用按钮">
</p>

*上图为真实 Studio 的独立预览界面；通过 AGY 的 MCP 界面可以打开同一套宠物工坊。*

<a id="what-gets-installed"></a>

## 安装后，你会得到什么？

日常从 **AGY 对话和 PetPet Studio 插件** 使用，宠物悬浮在工作区旁边：

- **AGY 里面：** 打开 Studio、浏览宠物，通过 MCP 工具切换形象。
- **工作区旁：** 宠物随任务状态作出反应，小胶囊提供会话控制和结果通知。
- **后台：** 安装器注册插件、MCP 服务与 `hatch-pet` 技能，并启动原生渲染组件。

Studio 是内嵌的 MCP 界面；浮动宠物由后台原生组件绘制。这个组件在 macOS 上叫 `PetPetOverlay.app`，在 Windows 上叫 `PetPetOverlay.exe`。

日常从 AGY 使用即可，无需把它当作另一个客户端单独打开。如果宠物没有出现，可以让 AGY 启动 PetPet 的后台组件。关闭这个组件，也会关闭浮动宠物。

<a id="quick-start"></a>

## 让 AGY 帮你安装

**需要：** Antigravity、Node.js 18+，以及 macOS 13+（Apple Silicon 或 Intel）或 Windows 10/11 x64。预构建安装包无需本地编译。

把下面这段发到 AGY 对话中：

```text
请从 https://github.com/jimmypeng-ai/agy-petpet 安装 PetPet。
根据我的系统使用最新 Release，注册 AGY 插件、MCP 工具和 hatch-pet 技能，
并启动浮动宠物需要的后台组件。
确认宠物正常运行后，在 AGY 内打开 PetPet Studio。
```

安装好之后，可以这样说：

```text
打开 PetPet Studio，让我看看有哪些宠物。
```

```text
把我的 PetPet 换成 voxel-shiba-3d。
```

安装器会启动后台组件。如果 AGY 尚未识别到新工具，重新加载 AGY，再开一条对话即可。

<details>
<summary>也可以用终端命令，或下载 ZIP 安装包</summary>

**macOS**

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh)
```

**Windows — PowerShell**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

**手动安装：** 下载对应系统的 [Release ZIP](https://github.com/jimmypeng-ai/agy-petpet/releases/latest)，解压后在 macOS 运行 `install.command`，在 Windows 运行 `install.cmd`。这些方式配置的是同一套插件与后台组件。安装位置、排障和卸载方式见[补充说明](docs/DEVELOPMENT.md#installation-details-and-removal)。

</details>

<a id="core-capabilities"></a>
<a id="60-built-in-pets"></a>

## 找到你的工作搭子

**60 款内置宠物：** 6 款多关节真 3D 角色，加上 54 套 `CC0-1.0` 2.5D 皮肤。柴犬、水豚、猫咪、史莱姆、小龙……可以先在[在线目录](https://jimmypeng-ai.github.io/agy-petpet/zh/)里挑选。

选中角色先看预览，点击 **应用** 后才会切换浮动宠物。也可以复制卡片上的 **在 AGY 使用** 指令，发到对话里换宠。宠物周围的透明空白可以点击穿透，宠物和控件本身保持可交互。

<a id="petpet-studio--hatch-pet"></a>

## 做一只自己的宠物

在 Studio 上传一张主图，或配置最多五张表情图，预览任务状态，再导出可分享的皮肤 ZIP。`hatch-pet` 为 AGY 提供从一句描述或参考图片制作宠物的工作流，生图能力取决于你的 AGY 环境中可用的图像工具。

| AGY 工具 | 用来做什么 |
| --- | --- |
| `open_studio` | 在 AGY 内打开宠物工坊 |
| `list_skins` | 查看全部 60 款内置角色与本地导出 |
| `select_skin` | 切换正在运行的宠物，并返回桥接服务是否确认成功 |

## 语言支持

README 提供 **英语、中文、日语、韩语、德语和西班牙语**。应用和官网目前支持 **英语、简体中文和日语**；README 增加翻译，不代表应用内所有界面已经支持六种语言。

<a id="architecture-security--compatibility"></a>

## 开发与贡献

[开发指南](docs/DEVELOPMENT.md) · [参与贡献](CONTRIBUTING.md) · [更新日志](CHANGELOG.md) · [安全说明](SECURITY.md)

AGY 插件位于 `plugin/`，Studio 位于 `packages/studio/`，原生渲染组件位于 `packages/macos-overlay/` 和 `packages/windows-overlay/`。本地桥接服务监听回环地址 `127.0.0.1:19823`。

代码采用 [MIT 协议](LICENSE)。54 套内置皮肤在[目录](skins/registry.json)中声明为 `CC0-1.0`。欢迎贡献原创宠物和翻译。
