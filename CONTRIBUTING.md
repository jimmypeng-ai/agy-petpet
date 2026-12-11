# Contributing to PetPet

欢迎提交代码改进、Studio 功能增强，或向 `skins/` 贡献 `CC0-1.0` 原创开源桌宠皮肤。

## 代码贡献本地校验

提交代码前请确认至少通过以下检查：

```bash
pnpm install
pnpm build:engine
pnpm test
pnpm typecheck
pnpm validate:skins
pnpm build
node site/build.mjs
node site/verify.mjs
```

如果改动涉及 `packages/macos-overlay`，在 macOS 上额外执行（无需 Go 环境，仅需 Xcode Command Line Tools）：

```bash
pnpm build:overlay
pnpm test:emitter
pointer_test="$(mktemp -d)/petpet-pointer-tests"
swiftc packages/macos-overlay/Sources/PetPointerRegion.swift tools/test-pet-pointer.swift -o "$pointer_test"
"$pointer_test"
rm -rf "$(dirname "$pointer_test")"
```

## 5 分钟提交一个开源皮肤 PR

1. 在 PetPet Studio 中使用 **1 张主图** 或 **1–5 张表情图** 调试好皮肤，点击 **导出 Simple 源码包**（或手动准备目录）。
2. 在 `skins/<your-pet-id>/` 下创建文件夹（`id` 仅限小写字母、数字和连字符 `-`，长度 2–48）。
3. 放入 `pet.json` 和对应的图片文件（支持 `.png` / `.webp` / `.svg` / `.jpg`，单包总大小不超过 **5 MB**）：

```json
{
  "id": "my-pet",
  "displayName": "My Pet",
  "description": "Short description of your pet.",
  "author": "your-github-handle",
  "license": "CC0-1.0",
  "format": "simple",
  "renderMode": "smooth",
  "intensity": "normal",
  "showBadges": true,
  "states": {
    "default": "default.png"
  }
}
```

4. 在 `skins/registry.json` 中登记你的皮肤条目。
5. 运行本地校验确保通过：

```bash
pnpm validate:skins
```

## 版权与开源协议要求

- 所有提交到 `skins/` 的皮肤**必须明确声明 `author` 与 `license`**（推荐 `CC0-1.0` 或 `CC-BY-4.0`）。
- 仅接受原创作品或已确认可开源再分发的素材；**禁止提交未授权商业版权 IP 角色、个人隐私照片或含水印截图**（个人私用图片请放在本机 `~/.petpet/local-skins/`，不要提交进仓库）。
