<p align="center">
  <img src="./docs/assets/readme/hero-zh.svg" width="100%" alt="PetPet：面向 Antigravity 的开源原生真 3D 与 2.5D 跨平台桌面宠物伴侣与皮肤工坊" />
</p>

<p align="center">
  <strong>简体中文</strong> ·
  <a href="./README.en.md">English</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="https://jimmypeng-ai.github.io/agy-petpet/">在线体验站 (Live Website)</a> ·
  <a href="https://github.com/jimmypeng-ai/agy-petpet/releases">下载发行版 (Releases)</a>
</p>

<p align="center">
  <a href="https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml"><img src="https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml/badge.svg" alt="CI 构建状态" /></a>
  <a href="https://github.com/jimmypeng-ai/agy-petpet/releases"><img src="https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?display_name=tag" alt="最新 GitHub Release 版本" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Code-MIT-2563eb.svg" alt="代码许可证：MIT" /></a>
  <a href="./skins/registry.json"><img src="https://img.shields.io/badge/Skins-CC0--1.0-10b981.svg" alt="内置皮肤许可证：CC0-1.0" /></a>
  <img src="https://img.shields.io/badge/Platform-macOS%20%7C%20Windows-fb923c.svg" alt="支持平台：macOS Universal 与 Windows 10/11 x64" />
</p>

**PetPet** 是面向 **Antigravity（AGY）** 的开源原生真 3D 与 2.5D 桌面宠物伴侣及 **PetPet Studio** 皮肤工坊，原生支持 **macOS（`arm64 + x86_64`）** 与 **Windows 10/11（`x64`）**。应用常驻桌面顶层且空白区域鼠标点击穿透，内置 **60 款桌宠**（6 款多关节软陶/体素真 3D 角色 + 54 套 `CC0-1.0` 原创 2.5D 皮肤），集成可直接向当前 AGY 会话发指令的 **Codex 风格悬浮胶囊**，并支持通过单张照片或一句话定制专属桌宠。

<p align="center">
  <img src="./docs/assets/hero-showcase.png" width="100%" alt="PetPet 桌面伴侣实机界面展示：待机三区胶囊、悬浮上下文输入框与多结果翻页卡片" />
</p>

---

<p align="center">
  <img src="./docs/assets/readme/section-quickstart-zh.svg" width="100%" alt="01 双平台零编译快速启动" />
</p>

无需配置本地编译工具链，直接拉取对应平台的预构建包即可完成桌面应用与 Antigravity 插件（Hooks、MCP Studio、`hatch-pet` 技能）的自动安装与关联。

### macOS（macOS 13+，`arm64` Apple Silicon + `x86_64` Intel 通用包）

**方式一：终端一行命令安装**

```bash
bash <(curl -fsSL "https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh")
```

**方式二：手动下载 Release ZIP**

1. 从 [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) 下载 `PetPet-v*-macos-universal.zip` 并解压。
2. 双击运行解压目录内的 `install.command`（或在终端执行 `bash install.command`）。
3. 脚本会将 `PetPetOverlay.app` 安装至 `~/Applications/`，将插件链接至 `~/.gemini/config/plugins/petpet`，自动清理 quarantine 属性并启动桌宠。

> **未签名开源构建说明**：若未通过安装脚本而是手动拖入运行遇到 macOS 开发者验证提示，可在 Finder 中「右键 `PetPetOverlay.app` -> 打开」确认一次，或执行 `xattr -dr com.apple.quarantine ~/Applications/PetPetOverlay.app`。

**卸载（macOS）**

```bash
bash scripts/uninstall-macos.sh
# 如需连同本机私有皮肤目录 ~/.petpet/local-skins/ 一起移除，附加 --purge-skins
```

### Windows 10 / 11（`x64`）

**方式一：PowerShell 一行命令安装**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

**方式二：手动下载 Release ZIP**

1. 从 [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) 下载 `PetPet-v*-windows-x64.zip` 并解压。
2. 双击运行解压目录中的 `install.cmd`（或在 PowerShell 执行 `powershell -ExecutionPolicy Bypass -File .\install.ps1`）。
3. 安装脚本会部署 `PetPetOverlay`、内置皮肤与 `studio.html`，注册 Antigravity 插件目录 `%USERPROFILE%\.gemini\config\plugins\petpet` 并启动系统托盘与桌面悬浮层。

**卸载（Windows）**

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-windows.ps1
```

---

<p align="center">
  <img src="./docs/assets/readme/section-capabilities-zh.svg" width="100%" alt="02 核心特性与交互机制" />
</p>

<p align="center">
  <img src="./docs/assets/readme/capabilities-zh.svg" width="100%" alt="PetPet 核心机制概览：6 款真 3D 与 6 类物种 2.5D 姿态谱、单图抠图像素化、Codex 悬浮胶囊、中英日三语热切换" />
</p>

### 1. 双平台原生真 3D 与 2.5D 悬浮引擎

- **原生硬件加速渲染**：macOS 端采用 Swift `SceneKit`（三点柔光照明与多关节骨骼）+ `CATransform3D` 景深透视（`.statusBar` 层级跨 Space 全屏跟随）；Windows 端采用 C# / `.NET 8 WPF` `Viewport3D`（`PerspectiveCamera` 与程序化软陶/体素网格）+ `NearestNeighbor` 锐利像素渲染，配合 Win32 `user32.dll` 分层命中检测实现宠物与胶囊区域外的鼠标点击穿透及窗口磁吸。
- **6 类物种专属 2.5D 姿态谱**：按角色体型与物种自动匹配 `loafCalm`（趴卧呼吸）、`floatOrbit`（空间浮空）、`jellyBounce`（果冻回弹）、`mechKeystroke`（机械键程）、`agileTrot`（敏捷踏步）与 `perchSnap`（机灵扭头），并配备 10 类点击互动反馈。

### 2. Codex 风格悬浮会话胶囊

- **自动连接本地会话**：自动发现本机运行中的 Antigravity `LanguageServer` Connect RPC 端点（解析 `--csrf_token` 与端口并在 `state.json` 中支持断线重连）。
- **紧凑三区与展开输入**：待机时呈现「新建会话 · 语音输入 · 铃铛结果角标」三区短胶囊；点击展开后支持 `@` 文件引用补全、`/` 斜杠指令补全、运行态跟进提问与停止控制，以及多条完成结果卡片翻页回溯。点击胶囊外部自动收起，不遮挡编辑器焦点。

### 3. 三语界面实时热切换（`System / 简体中文 / English / 日本語`）

- 支持 `system`（跟随系统语言）、`zh-CN`（简体中文）、`en`（English）、`ja`（日本語）四种配置，持久化于本机 `~/.petpet/state.json`（Windows 为 `%USERPROFILE%\.petpet\state.json`）。
- 在 macOS 顶部菜单栏或 Windows 系统托盘菜单切换语言后，菜单项、三标签页控制中心、悬浮胶囊提示词以及打开的 `PetPet Studio`（通过 `?lang=` 参数、`localStorage('petpet.locale')` 与浏览器语言自动对齐）立即同步刷新，无需重启进程。

---

<p align="center">
  <img src="./docs/assets/readme/section-gallery-zh.svg" width="100%" alt="03 60 款内置桌宠与三维模型" />
</p>

### 6 款原生程序化真 3D 角色（`原生真 3D 精选`）

| 角色 ID | 名称 | 材质与关节特性 |
| :--- | :--- | :--- |
| `clay-slime-3d` | 3D 软陶云朵史莱姆 | 薄荷哑光软陶材质、云朵顶冠与环绕金星挂饰 |
| `voxel-shiba-3d` | 3D 体素极客柴犬 | 多关节立体体素柴犬，支持独立转头、耳动、摇尾与前爪敲击 |
| `clay-capy-3d` | 3D 软陶佛系水豚 | 暖咖软陶水豚，头顶立体小橘子随呼吸微颤 |
| `voxel-cat-3d` | 3D 体素终端黑猫 | 深空黑体素终端猫，翠绿高光眼部与独立摆尾 |
| `clay-bunny-3d` | 3D 软陶糯米团兔 | 奶白软陶团兔，独立垂耳摇曳并抱持立体胡萝卜 |
| `voxel-dragon-3d` | 3D 体素翡翠幼龙 | 青玉体素幼龙，金色龙角与可独立扇动双翼 |

### 54 套内置 `CC0-1.0` 原创 2.5D 皮肤（9 大画风，每组 6 款）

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
  <img src="./docs/assets/skins-gallery.png" width="100%" alt="内置 54 套 CC0-1.0 原创开源 2.5D 皮肤图鉴（涵盖 9 大画风）" />
</p>

### 外部 `.usdz` / `.scn` / `.obj` 三维模型与图片即放即用

将标准 `.usdz`、`.scn`、`.obj` 三维模型（或单张 `.png` / `.webp` / `.svg`、多帧 `.gif`、皮肤包 `.zip`）直接放入本机私有目录，目录监听器会自动识别并加载为可切换桌宠：

- **macOS 私有皮肤目录**：`~/.petpet/local-skins/`
- **Windows 私有皮肤目录**：`%USERPROFILE%\.petpet\local-skins\`
- **兼容目录扫描**：同时自动读取 `~/.codex/pets/` 与 Studio 导出目录，个人资产严格隔离在 Git 仓库之外。

---

<p align="center">
  <img src="./docs/assets/readme/section-studio-zh.svg" width="100%" alt="04 PetPet Studio 与 hatch-pet" />
</p>

<p align="center">
  <img src="./docs/assets/studio-pipeline.png" width="100%" alt="PetPet Studio 单图抠图像素化与 hatch-pet 工作流示意" />
</p>

### 1. PetPet Studio 可视化皮肤工坊（Web & MCP App）

可通过控制中心打开本地工坊（`http://127.0.0.1:19823/studio`），或在 Antigravity 对话中调用 MCP 工具 `open_studio` / `list_skins`：

- **单图或分态制作**：支持拖入 **1 张主图** 快速生成，或按 `default` / `running` / `waiting` / `done` / `failed` 配置 1–5 张分态表情。
- **主体抠图与像素滤镜**：提供 AI 主体提取（macOS `Vision` / 边缘与色键去底）、Q 版白边贴纸描边、特征保留像素化，以及 2.5D 景深舞台实时预览。
- **热换装与打包分享**：一键推送到当前桌面宠物即时生效，或导出标准 `.zip` 分享包（底部高级选项支持导出兼容 Codex 的 OpenPets v1/v2 序列帧网格）。

### 2. `hatch-pet` 技能与命令行安装

在 Antigravity 中可直接用一句话描述生成新桌宠，或上传光线昏暗、背景杂乱的真实宠物照片重绘为二头身 Q 版 / 16-bit 像素桌宠（内置 `pixel-game`、`chibi-sticker`、`tamago-lcd`、`geek-buddy` 四套风格预设），也可通过命令行直接清洗图片并热切换：

```bash
node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" \
  --id "my-shiba" \
  --name "冰美式柴犬" \
  --render pixel \
  --cutout auto \
  --sticker \
  --default "./my-shiba.png"
```

---

<p align="center">
  <img src="./docs/assets/readme/section-architecture-zh.svg" width="100%" alt="05 系统架构与安全边界" />
</p>

<p align="center">
  <img src="./docs/assets/readme/architecture-zh.svg" width="100%" alt="PetPet 三层系统架构：Antigravity 插件层、macOS 与 Windows 原生悬浮层、60 款内置与私有皮肤生态" />
</p>

### 本地安全与隐私边界

PetPet 全程在本机运行，遵循最小权限原则（详见 [SECURITY.md](./SECURITY.md)）：

- **仅绑定回环地址（`127.0.0.1:19823`）**：本地 Studio 与状态桥接服务仅监听 `127.0.0.1`（不暴露 `0.0.0.0`），强制校验 `localhost` `Origin` 白名单，并在变更接口校验 `X-PetPet-Studio: 1` 请求头（本地 Hook 事件校验 `X-PetPet-Hook`）。
- **跨平台非阻塞 Hook 桥接（`plugin/hooks.json` -> `petpet-emit.mjs`）**：macOS 端委托原生 `./bin/petpet-emit` 写入用户态 Unix 套接字（`~/.petpet/*.sock`）；Windows 端以 `800ms` 超时向 `http://127.0.0.1:19823/hook-event` 发送事件，若桌面伴侣未启动则静默返回 `0`，不阻塞 IDE 工具执行。
- **压缩包路径安全与隐私隔离**：导入 `.zip` 皮肤包前预检条目清单，拒绝绝对路径与 `..` 目录穿越；个人照片与自定义皮肤仅保存在 `~/.petpet/local-skins/` 与 `~/.petpet/exports/`。

---

<p align="center">
  <img src="./docs/assets/readme/section-build-zh.svg" width="100%" alt="06 源码构建与 OpenPets 规范" />
</p>

### 从源码构建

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

**常用工程脚本**：

```bash
pnpm dev                     # 启动 PetPet Studio 本地热更新开发服
pnpm build                   # 构建 engine、studio (web + mcp 单文件) 与 mcp-server
pnpm typecheck               # 运行 TypeScript 全量类型检查
pnpm test                    # 运行 @petpet/engine 单元测试
pnpm validate:skins          # 校验 skins/ 下全部 54 套内置皮肤与 registry.json
pnpm test:emitter            # 运行跨平台 Hook 发送器集成测试
pnpm build:overlay:universal # 构建 macOS arm64 + x86_64 通用二进制 (macOS)
pnpm package:release         # 打包 macOS 零编译发行 ZIP 与 SHA256SUMS.txt
```

Windows 发行包与桥接测试：

```powershell
node tools/test-windows-bridge.mjs
powershell -ExecutionPolicy Bypass -File .\scripts\package-release-windows.ps1
```

### OpenPets v2 `8×11` 精灵图规范

`@petpet/engine` 与双平台原生渲染器完整支持 **Simple 1–5 表情包（`pet.json`）** 与 **OpenPets v1（9 行）/ v2（11 行）** 精灵网格规范（单帧 `192 × 208 px`，8 列，v2 总尺寸 `1536 × 2288 px`）：

| 行号 | 动作 ID | 帧数 / 帧率 | 说明 |
| :--- | :--- | :--- | :--- |
| `R0` | `idle` | 6 帧 @ 6 fps | 待机呼吸 |
| `R1` / `R2` | `running-right` / `running-left` | 各 8 帧 @ 10 fps | 左右移动奔跑 |
| `R3` / `R4` | `waving` / `jumping` | 4 帧 @ 6 fps / 5 帧 @ 8 fps | 打招呼与任务完成跳跃 |
| `R5` | `failed` | 8 帧 @ 12 fps | 异常报错震动反馈 |
| `R6` / `R7` / `R8` | `waiting` / `running` / `review` | 各 6 帧 @ 6–8 fps | 等待输入、执行中、代码审阅 |
| `R9` / `R10` | `look-1` / `look-2` | 各 8 帧 @ 8 fps | v2 扩展：16 方向顺时针视线追踪（`0°–337.5°`，步进 `22.5°`） |

### 仓库目录结构

- `packages/engine`：OpenPets v1/v2 规格、动效矩阵、去底与像素化滤镜、多语言字典与 ZIP 打包校验
- `packages/studio`：React + Vite 皮肤工坊（输出 Web 版 `dist-web/` 与 MCP 内联单文件 `studio.html`）
- `packages/macos-overlay`：Swift 原生 macOS 悬浮伴侣（`PetPetOverlay.app`）及 `petpet-emit` / `petpet-cutout` / `petpet-clean-sprite` CLI
- `packages/windows-overlay`：C# / `.NET 8 WPF` 原生 Windows 10/11 悬浮伴侣（`PetPetOverlay.csproj`）
- `plugin/`：Antigravity 插件清单（`plugin.json`、`hooks.json`、`mcp_config.json`）、MCP 服务端、`petpet-emit.mjs` 与 `hatch-pet` 技能
- `skins/`：54 套 `CC0-1.0` 原创内置皮肤与 `registry.json`
- `site/`：中/英/日三语交互式展示站点源码与静态构建校验脚本
- `scripts/`：macOS 与 Windows 零编译一键安装、源码安装、发行打包与卸载脚本
- `tools/`：皮肤合规校验、Hook 与 Windows 桥接自动化测试脚本

### 贡献与开源许可证

欢迎提交功能改进或向 `skins/` 贡献 `CC0-1.0` 原创桌宠皮肤，提交流程与校验要求见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

- **源代码许可证**：[MIT](./LICENSE)
- **内置皮肤资产（`skins/*`）**：`CC0-1.0`（逐套声明于各自 `pet.json` 与 [`skins/registry.json`](./skins/registry.json)）
