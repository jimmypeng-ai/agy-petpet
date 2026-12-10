[English](README.md) · 简体中文 · [日本語](README.ja.md)

# PetPet

[![GitHub Stars](https://img.shields.io/github/stars/jimmypeng-ai/agy-petpet?style=flat-square&color=292e2b)](https://github.com/jimmypeng-ai/agy-petpet/stargazers) [![Latest Release](https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?style=flat-square&color=4a5d4e&label=release)](https://github.com/jimmypeng-ai/agy-petpet/releases) [![CI](https://img.shields.io/github/actions/workflow/status/jimmypeng-ai/agy-petpet/ci.yml?branch=main&style=flat-square&color=475569&label=ci)](https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml) [![Code: MIT](https://img.shields.io/badge/code-MIT-60675f?style=flat-square)](./LICENSE) [![Skins: CC0-1.0](https://img.shields.io/badge/skins-CC0--1.0-3d5a45?style=flat-square)](./skins/registry.json) [![Platform: macOS | Windows](https://img.shields.io/badge/platform-macOS_%7C_Windows-5b533b?style=flat-square)](https://github.com/jimmypeng-ai/agy-petpet/releases) [![Live Playground: 60 pets](https://img.shields.io/badge/live_playground-60_pets-3b4d63?style=flat-square)](https://jimmypeng-ai.github.io/agy-petpet/)

面向 **Antigravity（AGY）** 的开源原生**真 3D 与 2.5D 桌面宠物伴侣**及 **PetPet Studio** 皮肤工坊，原生支持 **macOS（`arm64 + x86_64`）** 与 **Windows 10/11（`x64`）**。应用常驻桌面顶层且空白区域鼠标点击穿透，内置 **60 款免版税桌宠**（6 款多关节软陶/体素真 3D 角色 + 54 套 `CC0-1.0` 2.5D 皮肤），集成可直接向当前 AGY 会话发指令的**悬浮会话胶囊**，并支持将单张宠物照片或一句话提示词实时转化为桌面皮肤。

**[在线体验场 →](https://jimmypeng-ai.github.io/agy-petpet/)** · **[核心能力](#core-capabilities)** · **[快速开始 (60s)](#quick-start)** · **[60 款内置桌宠](#60-built-in-pets)** · **[Studio 与 hatch-pet](#petpet-studio--hatch-pet)** · **[架构与安全边界](#architecture-security--compatibility)**

<p align="center">
  <a href="https://jimmypeng-ai.github.io/agy-petpet/"><img src="./docs/assets/hero-showcase.png" width="100%" alt="PetPet v0.2.0 桌面伴侣实机界面展示：紧凑三区悬浮胶囊、文件与斜杠指令上下文输入框，以及多结果翻页卡片"></a>
</p>

---

<a id="core-capabilities"></a>

## 核心能力

PetPet 将 Antigravity 会话生命周期事件与原生硬件加速桌面悬浮层、本地 MCP 皮肤工坊直接连通：

| 能力模块 | 功能说明 | 支持平台 |
| --- | --- | --- |
| **原生真 3D 与 2.5D 悬浮层** | 常驻顶层透明桌面伴侣，宠物与胶囊边界外鼠标点击穿透（macOS 采用 `SceneKit` + `CATransform3D`；Windows 采用 `.NET 8 WPF Viewport3D` + Win32 分层命中检测） | **macOS 13+** (`arm64 + x86_64`) · **Windows 10/11** (`x64`) |
| **悬浮 AGY 会话胶囊** | 自动发现本机 Antigravity `LanguageServer` Connect RPC 端点；待机为三区短胶囊（新建会话 · 语音输入 · 结果角标），展开支持 `@文件` / `/指令` 补全、运行中追问与多结果翻页 | **macOS · Windows** |
| **60 款内置免版税桌宠** | 6 款多关节程序化真 3D 骨骼（软陶 PBR 与体素）+ 9 大画风共 54 套 `CC0-1.0` 原创 2.5D 皮肤，配备 6 类物种姿态谱与 10 类点击反馈 | **macOS · Windows** |
| **PetPet Studio（Web & MCP App）** | 本地可视化皮肤工坊（`127.0.0.1:19823/studio` 与 `open_studio` MCP 工具），支持单图或 5 状态表情制作、AI 抠图、白边贴纸描边、像素化、OpenPets v1/v2 `8×11` 精灵图烘焙与 `.zip` 导出 | **Antigravity MCP · Web** |
| **`hatch-pet` 单图与一句话孵宠** | 内置 Antigravity 技能与命令行工具（`petpet-install-skin.mjs`），可将一句话描述或暗光实拍宠物照重绘为二头身 Q 版 / 16-bit 像素皮肤并本机热切换 | **Antigravity Skill · CLI** |
| **三维模型与本地资产即放即用** | 监听 `~/.petpet/local-skins/`（Windows 为 `%USERPROFILE%\.petpet\local-skins\`）与 `~/.codex/pets/`，放入 `.usdz`、`.scn`、`.obj`、`.png`、`.webp`、`.svg`、`.gif` 或 `.zip` 即可自动热加载 | **macOS · Windows** |
| **中 / 英 / 日三语实时热切换** | 支持 `System`、`zh-CN`、`en`、`ja` 四档语言设置，菜单栏/托盘、控制中心、悬浮胶囊与 Studio 无需重启即可同步刷新 | **macOS · Windows · Web** |

---

<a id="quick-start"></a>

## 快速开始

**免安装在线预览：** 打开 **[在线体验场（Live Playground）](https://jimmypeng-ai.github.io/agy-petpet/)** 即可直接在浏览器中试玩全部 60 款内置桌宠、姿态谱与会话联动状态。

**本机安装（约 60 秒，无需本地编译工具链）：** 预构建发行包可一步完成 `PetPetOverlay` 部署与 Antigravity 插件（`hooks.json`、`PetPet Studio` MCP 服务与 `hatch-pet` 技能）关联。

### 1. 执行一行命令安装

**macOS（macOS 13+，`arm64` Apple Silicon + `x86_64` Intel 通用包）：**

```bash
bash <(curl -fsSL "https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh")
```

**Windows 10 / 11（`x64`，PowerShell）：**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

<details>
<summary>手动下载 Release ZIP 安装、macOS Gatekeeper / Windows SmartScreen 提示说明与卸载命令</summary>

- **macOS 手动 Release ZIP 安装**：
  1. 从 [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) 下载 `PetPet-v*-macos-universal.zip` 并解压。
  2. 双击运行 `install.command`（或在终端执行 `bash install.command`）。
  3. 脚本会将 `PetPetOverlay.app` 安装至 `~/Applications/`，将插件链接至 `~/.gemini/config/plugins/petpet`，清理 quarantine 属性并启动桌宠。
- **Windows 手动 Release ZIP 安装**：
  1. 从 [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) 下载 `PetPet-v*-windows-x64.zip` 并解压。
  2. 双击 `install.cmd`（或执行 `powershell -ExecutionPolicy Bypass -File .\install.ps1`）。
  3. 脚本会部署 `PetPetOverlay`、内置皮肤与 `studio.html`，注册 `%USERPROFILE%\.gemini\config\plugins\petpet` 并启动系统托盘与桌面悬浮层。
- **未签名开源构建运行说明**：
  - **macOS Gatekeeper**：若未运行安装脚本而是手动拖入 `PetPetOverlay.app` 时遇到开发者验证提示，可在 Finder 中「右键 `PetPetOverlay.app` -> 打开」确认一次，或执行 `xattr -dr com.apple.quarantine ~/Applications/PetPetOverlay.app`。
  - **Windows SmartScreen**：首次启动未签名开源 `.exe` 若出现 Microsoft Defender SmartScreen 提示，核对发行版 `SHA256SUMS.txt` 后点击「更多信息」->「仍要运行」。
- **卸载**：
  - **macOS**：
    ```bash
    bash scripts/uninstall-macos.sh
    # 如需连同私有皮肤目录 ~/.petpet/local-skins/ 一并删除，附加 --purge-skins
    ```
  - **Windows**：
    ```powershell
    powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-windows.ps1
    # 如需连同私有皮肤目录 %USERPROFILE%\.petpet\local-skins\ 一并删除，附加 -PurgeSkins
    ```

</details>

### 2. 在 Antigravity 中直接粘贴使用的提示词

- **在 Antigravity 内打开 PetPet Studio（`open_studio`）：**
  ```text
  打开 PetPet Studio，让我浏览内置皮肤、预览 2.5D 动效并导出自定义桌宠皮肤包。
  ```
- **一句话生成专属像素桌宠（`hatch-pet`）：**
  ```text
  用 hatch-pet 帮我做一只端着冰拿铁的 16-bit 像素柴犬桌宠，加上白边贴纸描边并直接切换为当前桌面宠物。
  ```
- **真实宠物照片萌化重绘（`hatch-pet`）：**
  ```text
  用 hatch-pet 把 ./my-pet.jpg 重绘成二头身 Q 版贴纸桌宠，保留毛色花纹和眼睛颜色，安装并切换到桌面。
  ```
- **查看已安装与内置皮肤清单（`list_skins`）：**
  ```text
  列出当前可用的 PetPet 内置皮肤与已导出的自定义桌宠包。
  ```

---

## 桌面引擎与内置桌宠

### 1. 双平台原生真 3D 与 2.5D 桌面引擎

<p align="center">
  <img src="./docs/assets/three-d-showcase.png" width="100%" alt="6 款原生程序化真 3D 桌宠角色实机渲染图鉴：体素极客柴犬、软陶云朵史莱姆、软陶佛系水豚、体素终端黑猫、软陶糯米团兔、体素翡翠幼龙">
</p>

- **原生硬件加速渲染**：macOS 端通过 Swift `SceneKit`（三点柔光照明与多关节骨骼）渲染软陶 PBR 与体素真 3D 角色，并结合 `CATransform3D` 景深透视在 `.statusBar` 层级跨全屏 Space 跟随；Windows 10/11 端通过 C# / `.NET 8 WPF` `Viewport3D`（`PerspectiveCamera` + 程序化 `MeshGeometry3D`）与 `NearestNeighbor` 锐利像素渲染，配合 Win32 `user32.dll` 分层命中检测实现点击穿透与窗口磁吸。
- **6 类物种专属 2.5D 姿态谱**：按角色体型匹配确定性运动曲线——`loafCalm`（稳重蹲卧）、`floatOrbit`（悬浮环绕）、`jellyBounce`（果冻弹跳）、`mechKeystroke`（机械节拍）、`agileTrot`（轻快小跑）与 `perchSnap`（灵巧停驻），并配备 10 类点击互动反馈。

### 2. 悬浮会话胶囊与三语实时切换

- **自动连接本地 AGY 会话**：自动扫描本机运行中的 Antigravity `LanguageServer` Connect RPC 进程（解析 `--csrf_token` 与扩展端口），在 `state.json` 中缓存端点并支持断线自动重连。
- **三区待机胶囊与上下文输入栏**：待机时呈现「新建会话 · 语音输入 · 铃铛结果角标」紧凑胶囊；点击展开后支持 `@` 工作区文件补全、`/` 斜杠指令补全、运行态追问或停止控制，以及 `< 1 / N >` 多结果历史翻页。点击外部自动收起，不抢占编辑器焦点。
- **免重启多语言同步**：语言配置（`system` / `zh-CN` / `en` / `ja`）保存在 `~/.petpet/state.json`（Windows 为 `%USERPROFILE%\.petpet\state.json`），在菜单栏或系统托盘切换后，菜单项、三标签页控制中心、悬浮胶囊与 `PetPet Studio`（`?lang=`、`localStorage('petpet.locale')` 与浏览器语言）即时刷新。

<a id="60-built-in-pets"></a>

### 3. 60 款免版税内置桌宠

#### 6 款原生程序化真 3D 角色

| 角色 ID | 名称 | 材质与关节特性 |
| :--- | :--- | :--- |
| `clay-slime-3d` | 3D 软陶云朵史莱姆 | 薄荷哑光软陶材质、云朵顶冠与环绕金星挂饰 |
| `voxel-shiba-3d` | 3D 体素极客柴犬 | 多关节立体体素柴犬，支持独立转头、耳动、摇尾与前爪敲击 |
| `clay-capy-3d` | 3D 软陶佛系水豚 | 暖咖软陶水豚，头顶立体小橘子随呼吸微颤 |
| `voxel-cat-3d` | 3D 体素终端黑猫 | 深空黑体素终端猫，翠绿高光眼部与独立摆尾 |
| `clay-bunny-3d` | 3D 软陶糯米团兔 | 奶白软陶团兔，独立垂耳摇曳并抱持立体胡萝卜 |
| `voxel-dragon-3d` | 3D 体素翡翠幼龙 | 青玉体素幼龙，金色龙角与可独立扇动双翼 |

#### 54 套内置 `CC0-1.0` 原创 2.5D 皮肤（9 大画风，每组 6 款）

- **元素像素幻兽**：`ember-sprite`、`volt-bun`、`aqua-shell`、`sprout-dino`、`star-drake`、`slime-king`
- **治愈绘本插画**：`capy-zen`、`shiba-coder`、`red-panda`、`calico-loaf`、`matcha-frog`、`cream-hedgehog`
- **潮玩盲盒 3D**：`astro-bear`、`cloud-bunny`、`mecha-duck`、`dream-whale`、`sakura-fox`、`honey-bee-cub`
- **赛博极客搭子**：`cat-terminal`、`pixel-bot`、`keycap-mech`、`cyber-octopus`、`gpu-furnace`、`glitch-fox`
- **元气甜品拟人**：`boba-duck`、`onigiri-san`、`taiyaki-fish`、`coffee-spirit`、`pudding-pup`、`dumpling-bun`
- **二次元奇幻宠**：`axolotl-axl`、`moon-moth`、`witch-cat`、`crystal-deer`、`cloud-slime`、`lantern-spirit`
- **国潮东方瑞兽**：`jade-dragon`、`lion-dance-cub`、`bamboo-panda`、`lucky-koi`、`cloud-qilin`、`moon-rabbit`
- **复古街机像素**：`tamago-chick`、`chest-mimic`、`mushroom-kin`、`alien-invader`、`ghost-shell`、`frost-pengu`
- **毛毡针织治愈**：`wool-lamb`、`crochet-bear`、`plush-seal`、`felt-owl`、`knit-corgi`、`plush-frog-hat`

<p align="center">
  <img src="./docs/assets/skins-gallery.png" width="100%" alt="涵盖 9 大画风的 54 套内置 CC0-1.0 2.5D 桌宠皮肤全图鉴">
</p>

#### 外部 `.usdz` / `.scn` / `.obj` 三维模型与图片即放即用

将标准 `.usdz`、`.scn`、`.obj` 三维模型（或单张 `.png` / `.webp` / `.svg`、动画 `.gif`、`.zip` 皮肤包）放入本机私有皮肤目录，目录监听器会自动识别并热加载：

- **macOS 私有皮肤目录**：`~/.petpet/local-skins/`
- **Windows 私有皮肤目录**：`%USERPROFILE%\.petpet\local-skins\`
- **兼容目录扫描**：同时自动读取 `~/.codex/pets/` 与本机 Studio 导出目录，个人资产严格隔离在 Git 仓库之外。

---

<a id="petpet-studio--hatch-pet"></a>

## PetPet Studio 与 hatch-pet

<p align="center">
  <img src="./docs/assets/studio-pipeline.png" width="100%" alt="PetPet Studio 与 hatch-pet 制作流水线：单张照片或一句话输入、5 种画风预设与 OpenPets v2 8x11 精灵图烘焙、127.0.0.1:19823 本机实时换装">
</p>

### 1. PetPet Studio 皮肤工坊（Web & MCP App）

可通过控制中心打开本地工坊（`http://127.0.0.1:19823/studio`），或在 Antigravity 对话中调用 MCP 工具 `open_studio` / `list_skins`：

- **单图或 5 态制作**：支持拖入 **1 张主图** 快速生成，或按 `default` / `running` / `waiting` / `done` / `failed` 配置 1–5 张状态表情。
- **前景抠图与像素滤镜**：内置 macOS `Vision` AI 主体提取、色键与边缘去底、Q 版白边贴纸描边、特征保留像素化，以及 2.5D 景深舞台实时预览。
- **本机热换装与 ZIP 导出**：通过 `127.0.0.1:19823` 一键推送到当前桌面宠物，或导出标准 `.zip` 分享包（支持烘焙兼容 Codex 的 OpenPets v1/v2 精灵图）。

### 2. `hatch-pet` 技能与命令行工作流

在 Antigravity 内，`hatch-pet` 支持从一句话提示词生成新角色，或将光线昏暗、背景杂乱的手机宠物照重绘为二头身 Q 版 / 16-bit 像素桌宠（`pixel-game`、`chibi-sticker`、`tamago-lcd`、`geek-buddy` 四套预设）。也可通过 CLI 一键清洗、安装并热切换任意本地 PNG：

```bash
node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" \
  --id "iced-latte-shiba" \
  --name "冰拿铁柴犬" \
  --render pixel \
  --cutout auto \
  --sticker \
  --default "./my-shiba.png"
```

---

<a id="architecture-security--compatibility"></a>

## 架构、安全边界与兼容性

<p align="center">
  <img src="./docs/assets/architecture.svg" width="100%" alt="PetPet 三层系统架构：Antigravity IDE 插件层、macOS SceneKit 与 Windows WPF 原生桌面悬浮层、60 款内置与私有皮肤生态层">
</p>

- **系统兼容要求**：macOS 13.0+（`arm64` Apple Silicon 与 `x86_64` Intel 通用二进制）或 Windows 10 / 11（`x64`）；通过 `plugin/plugin.json`、`plugin/hooks.json` 与 `plugin/mcp_config.json` 接入 Antigravity。
- **仅绑定本地回环地址（`127.0.0.1:19823`）**：Studio 与 Hook 接口严格绑定 `127.0.0.1`（不暴露 `0.0.0.0`），校验 `localhost` `Origin` 白名单，并在变更请求强制要求 `X-PetPet-Studio: 1` 请求头（Windows 本地 Hook 事件校验 `X-PetPet-Hook`），详见 [SECURITY.md](./SECURITY.md)。
- **跨平台非阻塞 Hook 发送器（`plugin/hooks.json` -> `petpet-emit.mjs`）**：macOS 端委托原生 `./bin/petpet-emit` 写入用户态 Unix 套接字（`~/.petpet/*.sock`）；Windows 端以 `800ms` 超时请求 `http://127.0.0.1:19823/hook-event`，桌面端未运行时静默返回 `0`，不阻塞 IDE 工具调用。
- **压缩包路径校验与隐私隔离**：导入 `.zip` 皮肤包前预检条目清单，拒绝绝对路径与 `..` 目录穿越；个人照片与自定义皮肤仅保存在 `~/.petpet/local-skins/` 与 `~/.petpet/exports/`，无遥测或后台云端上传。

<details>
<summary>从源码构建与仓库目录结构</summary>

**macOS 开发环境**（需 `Node.js 20+`、`pnpm 10+` 与 Xcode Command Line Tools，无 Go 依赖）：

```bash
git clone https://github.com/jimmypeng-ai/agy-petpet.git
cd agy-petpet
./scripts/install-macos.sh
```

**Windows 开发环境**（需 `Node.js 20+`、`pnpm 10+` 与 `.NET 8 SDK`）：

```powershell
git clone https://github.com/jimmypeng-ai/agy-petpet.git
cd agy-petpet
pnpm install
pnpm build
dotnet build packages/windows-overlay/PetPetOverlay.csproj -c Release
powershell -ExecutionPolicy Bypass -File .\scripts\install-windows.ps1
```

**常用工作区脚本**：

```bash
pnpm dev                     # 启动 PetPet Studio 本地 Vite 开发服务器
pnpm build                   # 构建 engine、studio (web + mcp 单文件) 与 mcp-server
pnpm typecheck               # 运行 TypeScript 类型检查
pnpm test                    # 运行 @petpet/engine 单元测试
pnpm validate:skins          # 校验全部 54 套内置皮肤与 skins/registry.json
pnpm test:emitter            # 运行跨平台 Hook 发送器集成测试
pnpm build:overlay:universal # 构建 macOS arm64 + x86_64 通用二进制
pnpm package:release         # 打包 macOS 零编译发行 ZIP 与 SHA256SUMS.txt
```

Windows 桥接测试与发行打包：

```powershell
node tools/test-windows-bridge.mjs
powershell -ExecutionPolicy Bypass -File .\scripts\package-release-windows.ps1
```

**仓库目录结构**：

- `packages/engine`：OpenPets v1/v2 规格、动效曲线、抠图与像素化滤镜、多语言字典与 ZIP 校验
- `packages/studio`：React + Vite 皮肤工坊（Web 版 `dist-web/` 与 MCP 单文件 `studio.html`）
- `packages/macos-overlay`：Swift 原生 macOS 悬浮伴侣（`PetPetOverlay.app`）及 `petpet-emit` / `petpet-cutout` / `petpet-clean-sprite` CLI
- `packages/windows-overlay`：C# / `.NET 8 WPF` 原生 Windows 10/11 悬浮伴侣（`PetPetOverlay.csproj`）
- `plugin/`：Antigravity 插件清单（`plugin.json`、`hooks.json`、`mcp_config.json`）、MCP 服务端、`petpet-emit.mjs` 与 `hatch-pet` 技能
- `skins/`：9 大画风共 54 套 `CC0-1.0` 原创内置皮肤与 `registry.json`
- `site/`：三语交互式展示站源码与静态构建校验脚本
- `scripts/`：macOS 与 Windows 零编译一键安装、源码安装、发行打包与卸载脚本
- `tools/`：皮肤合规校验、文档视觉资产渲染器、Hook 与 Windows 桥接测试脚本

</details>

<details>
<summary>OpenPets v2 精灵图规范（8×11 网格，1536×2288 px）</summary>

`@petpet/engine` 与双平台原生渲染器同时支持 **Simple 1–5 表情包（`pet.json`）** 与 **OpenPets v1（9 行）/ v2（11 行）** 精灵图规范（单帧 `192 × 208 px`，8 列，v2 总尺寸 `1536 × 2288 px`）：

| 行号 | 动作 ID | 帧数 / 帧率 | 用途 |
| :--- | :--- | :--- | :--- |
| `R0` | `idle` | 6 帧 @ 6 fps | 待机呼吸循环 |
| `R1` / `R2` | `running-right` / `running-left` | 各 8 帧 @ 10 fps | 左右水平移动 |
| `R3` / `R4` | `waving` / `jumping` | 4 帧 @ 6 fps / 5 帧 @ 8 fps | 打招呼与任务完成庆祝 |
| `R5` | `failed` | 8 帧 @ 12 fps | 异常报错震动反馈 |
| `R6` / `R7` / `R8` | `waiting` / `running` / `review` | 各 6 帧 @ 6–8 fps | 等待输入、工具执行中、代码审阅 |
| `R9` / `R10` | `look-1` / `look-2` | 各 8 帧 @ 8 fps | v2 扩展：16 方向顺时针视线追踪（`0°–337.5°`，步进 `22.5°`） |

</details>

## 贡献与开源许可证

欢迎提交代码改进或向 `skins/` 贡献 `CC0-1.0` 原创桌宠皮肤。本地校验步骤见 [CONTRIBUTING.md](./CONTRIBUTING.md)，版本变更记录见 [CHANGELOG.md](./CHANGELOG.md)。

- **源代码许可证**：[MIT](./LICENSE)
- **内置皮肤资产（`skins/*`）**：`CC0-1.0`（逐套声明于各自 `pet.json` 并索引于 [`skins/registry.json`](./skins/registry.json)）
