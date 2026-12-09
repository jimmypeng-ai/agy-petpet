<p align="center">
  <img src="plugin/assets/logo.png" alt="PetPet Logo" width="96" height="96" />
</p>

<h1 align="center">PetPet</h1>

<p align="center">
  <a href="https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml"><img src="https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/jimmypeng-ai/agy-petpet/releases"><img src="https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?display_name=tag" alt="Release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Code-MIT-blue.svg" alt="Code License: MIT" /></a>
  <a href="./skins/registry.json"><img src="https://img.shields.io/badge/Skins-CC0--1.0-green.svg" alt="Skins License: CC0-1.0" /></a>
</p>

面向 **Antigravity（AGY）** 的开源真 3D / 2.5D macOS 桌面宠物伴侣与 **PetPet Studio** 皮肤工坊。

> Open-source native macOS 3D & 2.5D desktop companion for Antigravity, featuring 6 SceneKit Soft-Clay/Voxel 3D pets, 54 CC0-1.0 2.5D depth-relief skins, interactive Studio workshop, and `hatch-pet` generator.

![PetPet Desktop Companion Showcase](docs/assets/hero-showcase.png)

---

## 核心特性

1. **`PetPetOverlay.app`（原生 SceneKit 真 3D + 2.5D 悬浮伴侣）**
   - **6 款原生 `SceneKit` 真 3D 精选萌宠（`原生真 3D 精选`）**：内置三点柔光 PBR 软陶与立体体素多关节模型（`3D 软陶云朵史莱姆`、`3D 体素极客柴犬`、`3D 软陶佛系水豚`、`3D 体素终端黑猫`、`3D 软陶糯米团兔`、`3D 体素翡翠幼龙`），支持独立转头、耳动、摇尾、翅膀扇动与 360° 立体翻转；同时支持将本机 `.usdz` / `.scn` / `.obj` 三维模型拖入 `~/.petpet/local-skins/` 即插即用。
   - **2.5D 景深视差与 6 类物种专属姿态**：所有 2D/单图宠物取消死板左右摇摆，升级为硬件加速 `CATransform3D` 景深透视、表面高光与按物种拆分的 6 类动作谱（趴卧呼吸、空间浮空、果冻回弹、机械键程、敏捷踏步、机灵扭头）。
   - 位于常规与全屏窗口之上（`.statusBar` 层级 + 跨 Space 跟随），集成 Codex 风格交互胶囊（`@` 文件 / `/` 指令 / macOS 语音转文字 / 铃铛结果翻页）与三标签页原生控制中心。
2. **54 套内置 `CC0-1.0` 原创高精宠物皮肤（9 大画风，共 60 款内置桌宠）**
   - 涵盖 **9 大画风**（每组 6 款）：`元素像素幻兽`、`治愈绘本插画`、`潮玩盲盒 3D`、`赛博极客搭子`、`元气甜品拟人`、`二次元奇幻宠`、`国潮东方瑞兽`、`复古街机像素`、`毛毡针织治愈`，连同 6 款原生真 3D 萌宠共 60 款开箱即切。
3. **PetPet Studio & `hatch-pet` 零门槛定制**
   - 支持 **1 张主图极速制作** 或 **1–5 张分态表情槽位**，内置 `Vision` AI 主体抠图、纯色去底、Q 版白边贴纸、特征保留像素化，主界面支持「一键换到桌面宠物」与「导出分享包 (.zip)」。（兼容 Codex 的 `OpenPets` 序列帧网格导出收纳入底部折叠高级选项。）
   - 通过 `127.0.0.1:19823`（Origin 白名单 + `X-PetPet-Studio` 请求头校验）直连桌面宠物热换装，也可在 AGY 中通过 `hatch-pet` 一句话生成或将实拍照重绘为像素宠。

---

## 零编译快速启动（推荐 macOS 用户）

> 无需安装 Go，下载 Release 通用包后即可直接安装运行（支持 Apple Silicon `arm64` 与 Intel `x86_64`）。

### 方式一：一行命令安装（仓库公开后可用）

```bash
bash <(curl -fsSL "https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh")
```

### 方式二：手动下载 Release ZIP 安装

1. 从 [GitHub Releases](https://github.com/jimmypeng-ai/agy-petpet/releases) 下载 `PetPet-v*-macos-universal.zip` 并解压。
2. 在解压目录双击运行 `install.command`（或在终端执行 `bash install.command`）。
3. 脚本会自动将 `PetPetOverlay.app` 安装到 `~/Applications/`，将 Antigravity 插件与本地 CLI 工具安装到 `~/.gemini/config/plugins/petpet`，并立即启动桌宠。

> **关于未签名开源构建的提示**：若首次手动解压双击启动时遇到 macOS 弹窗提示无法验证开发者，可在「右键 `PetPetOverlay.app` -> 打开」确认一次，或执行 `xattr -dr com.apple.quarantine ~/Applications/PetPetOverlay.app`。通过 `curl` 或 `install.command` 安装时会自动清理 quarantine 属性。

### 卸载

```bash
bash scripts/uninstall-macos.sh
# 如需连同本机私有自定义皮肤 ~/.petpet/local-skins/ 一起清理，附加 --purge-skins
```

---

## 开发者从源码构建（仅需 Node 20+、pnpm 10+ 与 Xcode CLT）

```bash
git clone https://github.com/jimmypeng-ai/agy-petpet.git
cd agy-petpet
./scripts/install-macos.sh
```

常用开发命令：

```bash
pnpm dev                     # 启动 PetPet Studio 本地热更新开发服务器
pnpm test                    # 运行 @petpet/engine 单元测试
pnpm test:emitter            # 运行 Swift版 petpet-emit 集成测试
pnpm typecheck               # 检查 engine / studio / mcp-server 类型
pnpm validate:skins          # 校验 skins/ 下全部内置皮肤与 registry.json
pnpm build:all               # 构建 JS/MCP 产物、macOS 应用与 3 个 Swift CLI
pnpm build:overlay:universal # 构建 arm64 + x86_64 通用二进制
pnpm package:release         # 生成零编译 macOS 分发 ZIP 与 SHA256SUMS.txt
```

---

## 内置 54 套 `CC0-1.0` 开源皮肤（9 大画风）

![Built-in 54 CC0-1.0 Skins Gallery](docs/assets/skins-gallery.png)

---

## Studio 制作与 `hatch-pet` 工作流

![PetPet Studio & hatch-pet Pipeline](docs/assets/studio-pipeline.png)

### 隐私与版权边界

- **本地私人皮肤（不进入 Git 仓库）**：自拍宠物重绘包、本地透明图及第三方角色皮肤统一保存在 `~/.petpet/local-skins/<id>/` 与 `~/.petpet/exports/`，仅限本机使用。
- **开源内置皮肤（`skins/`）**：`skins/` 与 `skins/registry.json` 仅收录 `CC0-1.0` 原创资产，PR 提交前需通过 `pnpm validate:skins`（规范见 [CONTRIBUTING.md](./CONTRIBUTING.md)）。

---

## 仓库结构

- `packages/engine`：OpenPets v1/v2 规格定义、动效曲线、去底与像素化滤镜、ZIP 打包与校验
- `packages/studio`：React + Vite 皮肤工坊（输出独立 Web `dist-web/` 与 MCP 单文件 `studio.html`）
- `packages/mcp-server`：Antigravity MCP App 服务端（`open_studio` / `list_skins`）
- `packages/macos-overlay`：全 Swift 原生桌面伴侣及 CLI 工具（`PetPetOverlay.app`、`petpet-emit`、`petpet-cutout`、`petpet-clean-sprite`）
- `plugin/`：Antigravity 插件清单（`plugin.json`、`hooks.json`、`mcp_config.json`）、Sidecar 桥接、`hatch-pet` Skill 与 `petpet-install-skin.mjs`
- `skins/`：54 套涵盖 9 种画风的原创 `CC0-1.0` 开源皮肤与索引 `registry.json`
- `scripts/`：零编译分发打包（`package-release.sh`）、一键安装（`quick-install.sh` / `install-macos.sh`）与卸载脚本（`uninstall-macos.sh`）
- `tools/`：皮肤校验（`validate-skins.mjs`）、Hook CLI 集成测试（`test-emit-cli.mjs`）及文档视觉图生成器（`render-docs-assets.swift`）

---

## License

- Code: [MIT](./LICENSE)
- Built-in Starter Skins (`skins/*`): `CC0-1.0` (declared per skin in `pet.json`)
